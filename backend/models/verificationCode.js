const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  code: String,
  attempts: { type: Number, default: 0 },
  proof: String,
  lastSentAt: Date,
  expiresAt: { type: Date, required: true, index: { expires: 0 } }
});
module.exports = mongoose.model('verificationCode', schema);
