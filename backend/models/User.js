const mongoose = require('mongoose');
const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, select: false },
  country: String,
  googleSub: { type: String, unique: true, sparse: true, select: false },
  score: { type: Number, default: 0 },
  refreshToken: { type: String, select: false },
  refreshExpires: { type: Date, select: false },
  resetPasswordToken: { type: String, select: false },
  resetPasswordExpires: { type: Date, select: false },
  tokenVersion: { type: Number, default: 0, select: false }
}, { timestamps: true });
module.exports = mongoose.model('User', userSchema);
