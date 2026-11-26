const jwt = require('jsonwebtoken');
const { randomBytes, createHash } = require('node:crypto');
const User = require('../models/User');
const hash = value => createHash('sha256').update(value).digest('hex');
const randomToken = () => randomBytes(32).toString('hex');
const publicUser = user => ({ id: String(user._id), username: user.username });
const cookieOptions = () => ({ httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/' });
function issueAccess(res, user) {
  const access = jwt.sign({ sub: String(user._id), version: user.tokenVersion || 0 }, process.env.ACCESS_TOKEN_SECRET, { expiresIn: '30m', algorithm: 'HS256' });
  res.cookie('access_token', access, { ...cookieOptions(), maxAge: 1800000 });
}
async function issueSession(res, user) {
  const refresh = randomToken();
  const updated=await User.findByIdAndUpdate(user._id,{$set:{refreshToken:hash(refresh),refreshExpires:new Date(Date.now()+86400000)},$inc:{tokenVersion:1}},{new:true}).select('+tokenVersion');
  if(!updated)throw new Error('Account unavailable');
  issueAccess(res, updated);
  res.cookie('refresh_token', refresh, { ...cookieOptions(), maxAge: 86400000 });
}
async function authenticate(token) {
  if (!token) return null;
  let decoded;
  try { decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET, { algorithms: ['HS256'] }); } catch { return null; }
  if (!/^[a-f0-9]{24}$/i.test(decoded.sub || '')) return null;
  const user = await User.findById(decoded.sub).select('username +tokenVersion');
  return user && (user.tokenVersion || 0) === decoded.version ? user : null;
}
function clearCookies(res) {
  for (const name of ['access_token', 'refresh_token', 'infoToken']) res.clearCookie(name, cookieOptions());
}
module.exports = { hash, randomToken, publicUser, cookieOptions, issueSession, issueAccess, authenticate, clearCookies };
