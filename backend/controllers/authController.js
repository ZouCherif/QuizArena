const User = require('../models/User');
const VerificationCode = require('../models/verificationCode');
const bcrypt = require('bcrypt');
const nodemailer = require('nodemailer');
const { OAuth2Client } = require('google-auth-library');
const { randomInt, createHmac } = require('node:crypto');
const { hash, randomToken, publicUser, cookieOptions, issueSession, issueAccess, clearCookies, authenticate } = require('../services/auth');
const emailOf = value => typeof value === 'string' ? value.trim().toLowerCase() : '';
const validEmail = email => email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const validPassword = value => typeof value === 'string' && value.length >= 8 && Buffer.byteLength(value) <= 72;
const validName = value => typeof value === 'string' && value.trim().length >= 2 && value.trim().length <= 40;
const digestCode = (email, code) => createHmac('sha256', process.env.ACCESS_TOKEN_SECRET).update(`${email}:${code}`).digest('hex');
const fail = (res, status, message) => res.status(status).json({ message });
const safe = handler => async (req, res, next) => { try { await handler(req, res); } catch (err) { if (err.code === 11000) return fail(res, 409, 'Account already exists'); next(err); } };
async function mail(email, subject, text) {
  if (!process.env.SEND_EMAIL || !process.env.EMAIL_PWD) throw new Error('Email configuration missing');
  const transport = nodemailer.createTransport({ service: 'Gmail', auth: { user: process.env.SEND_EMAIL, pass: process.env.EMAIL_PWD } });
  await transport.sendMail({ from: process.env.SEND_EMAIL, to: email, subject, text });
}
const getVerificationCode = safe(async (req, res) => {
  const email = emailOf(req.body.email);
  if (!validEmail(email)) return fail(res, 400, 'Invalid email');
  const code = String(randomInt(10000, 100000));
  try{
    await VerificationCode.findOneAndUpdate({email,$or:[{lastSentAt:{$lt:new Date(Date.now()-60000)}},{lastSentAt:{$exists:false}}]},{$set:{code:digestCode(email,code),attempts:0,expiresAt:new Date(Date.now()+600000),lastSentAt:new Date()},$unset:{proof:1}},{upsert:true});
  }catch(err){if(err.code===11000)return fail(res,429,'Wait before requesting another code');throw err;}
  await mail(email, 'QuizArena verification code', `Verification code: ${code}. Valid for 10 minutes.`);
  res.json({ message: 'Verification code sent' });
});
const verifyCode = safe(async (req, res) => {
  const email = emailOf(req.body.email), code = req.body.code;
  if (!validEmail(email) || typeof code !== 'string' || !/^\d{5}$/.test(code)) return fail(res, 400, 'Invalid verification code');
  const filter = { email, expiresAt: { $gt: new Date() }, attempts: { $lt: 5 }, code: { $exists: true } };
  const proof = randomToken();
  const verified = await VerificationCode.findOneAndUpdate({ ...filter, code: digestCode(email, code) }, { $unset: { code: 1 }, $set: { proof: hash(proof), expiresAt: new Date(Date.now() + 600000) } });
  if (!verified) {
    await VerificationCode.updateOne(filter, { $inc: { attempts: 1 } });
    return fail(res, 400, 'Invalid or expired verification code');
  }
  res.json({ verificationToken: proof });
});
const register = safe(async (req, res) => {
  const { username, password, country, verificationToken } = req.body;
  const email = emailOf(req.body.email);
  if (!validEmail(email) || !validName(username) || !validPassword(password) || !validName(country) || typeof verificationToken !== 'string' || !/^[a-f0-9]{64}$/.test(verificationToken)) return fail(res, 400, 'Invalid registration data');
  if (await User.exists({ $or: [{ email }, { username: username.trim() }] })) return fail(res, 409, 'Account already exists');
  const verified = await VerificationCode.findOneAndDelete({ email, proof: hash(verificationToken), expiresAt: { $gt: new Date() } });
  if (!verified) return fail(res, 400, 'Email verification required');
  const user = await User.create({ email, username: username.trim(), password: await bcrypt.hash(password, 12), country: country.trim() });
  await issueSession(res, user);
  res.status(201).json({ user: publicUser(user) });
});
const login = safe(async (req, res) => {
  const email = emailOf(req.body.email), password = req.body.password;
  if (!validEmail(email) || !validPassword(password)) return fail(res, 401, 'Invalid credentials');
  const user = await User.findOne({ email }).select('+password +tokenVersion');
  if (!user?.password || !(await bcrypt.compare(password, user.password))) return fail(res, 401, 'Invalid credentials');
  await issueSession(res, user);
  res.json({ user: publicUser(user) });
});
const handleGoogleAuth = safe(async (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) return fail(res, 503, 'Google sign-in is not configured');
  if (typeof req.body.code !== 'string' || req.body.code.length > 4096) return fail(res, 400, 'Invalid authorization code');
  const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET, 'postmessage');
  let payload;
  try {
    const { tokens } = await client.getToken(req.body.code);
    const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: process.env.GOOGLE_CLIENT_ID });
    payload = ticket.getPayload();
  } catch { return fail(res, 401, 'Google authentication failed'); }
  const email = emailOf(payload?.email);
  if (!payload?.email_verified || !validEmail(email) || !payload.sub) return fail(res, 401, 'Unverified Google account');
  let user = await User.findOne({ googleSub: payload.sub }).select('+tokenVersion');
  if (!user) {
    if (await User.exists({ email })) return fail(res, 409, 'Use your existing sign-in method');
    const username = `${String(payload.name || 'Player').slice(0, 25)}-${randomToken().slice(0, 10)}`;
    user = await User.create({ email, username, googleSub: payload.sub });
  }
  await issueSession(res, user);
  res.json({ user: publicUser(user) });
});
const handleRefreshToken = safe(async (req, res) => {
  const token = req.cookies?.refresh_token;
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return fail(res, 401, 'Authentication required');
  const replacement = randomToken();
  const user = await User.findOneAndUpdate({ refreshToken: hash(token), refreshExpires: { $gt: new Date() } }, { $set: { refreshToken: hash(replacement), refreshExpires: new Date(Date.now() + 86400000) } }, { new: true }).select('+tokenVersion');
  if (!user) return fail(res, 401, 'Authentication required');
  issueAccess(res, user);
  res.cookie('refresh_token', replacement, { ...cookieOptions(), maxAge: 86400000 });
  res.json({ user: publicUser(user) });
});
const handleLogout = safe(async (req, res) => {
  const token = req.cookies?.refresh_token;
  const user=await authenticate(req.cookies?.access_token);
  const filter=user?{_id:user._id,tokenVersion:user.tokenVersion||0}:typeof token==='string'?{refreshToken:hash(token)}:null;
  if(filter)await User.updateOne(filter,{$unset:{refreshToken:1,refreshExpires:1},$inc:{tokenVersion:1}});
  clearCookies(res);
  res.sendStatus(204);
});
const forgotPassword = safe(async (req, res) => {
  const email = emailOf(req.body.email);
  if (!validEmail(email)) return fail(res, 400, 'Invalid email');
  const user = await User.findOne({ email }).select('+password');
  if (user?.password) {
    const token = randomToken();
    await User.updateOne({ _id: user._id }, { $set: { resetPasswordToken: hash(token), resetPasswordExpires: new Date(Date.now() + 3600000) } });
    const url = `${(process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/$/, '')}/resetPassword/${token}`;
    try { await mail(email, 'QuizArena password reset', `Reset your password: ${url}`); } catch { console.error('Unable to send reset email'); }
  }
  res.json({ message: 'If an account exists, a reset link will be sent.' });
});
const resetPassword = safe(async (req, res) => {
  const { token } = req.params, { password } = req.body;
  if (!/^[a-f0-9]{64}$/.test(token) || !validPassword(password)) return fail(res, 400, 'Invalid reset request');
  const user = await User.findOneAndUpdate({ resetPasswordToken: hash(token), resetPasswordExpires: { $gt: new Date() } }, { $set: { password: await bcrypt.hash(password, 12) }, $unset: { resetPasswordToken: 1, resetPasswordExpires: 1, refreshToken: 1, refreshExpires: 1 }, $inc: { tokenVersion: 1 } });
  if (!user) return fail(res, 400, 'Invalid or expired reset token');
  clearCookies(res);
  res.json({ message: 'Password reset successful' });
});
module.exports = { register, login, handleGoogleAuth, forgotPassword, resetPassword, getVerificationCode, verifyCode, handleRefreshToken, handleLogout };
