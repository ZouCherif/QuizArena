const mongoose = require('mongoose');
module.exports = mongoose.model('Session', new mongoose.Schema({
  sessionCode: { type: Number, unique: true, required: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, maxlength: 100 },
  type: { type: String, enum: ['publique', 'privée'], required: true },
  difficulty: { type: String, enum: ['Facile', 'Moyen', 'Difficile'], required: true },
  categories: { type: [String], required: true },
  nbP: { type: Number, required: true, min: 1, max: 100 },
  nbQ: { type: Number, required: true, min: 1, max: 100 },
  questions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Question' }],
  status: { type: String, enum: ['draft', 'live', 'finished', 'abandoned'], default: 'draft' },
  createdAt: { type: Date, default: Date.now }
}));
