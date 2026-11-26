const mongoose = require('mongoose');
module.exports = mongoose.model('Question', new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  category: { type: String, required: true, maxlength: 60 },
  difficulty: { type: String, enum: ['Facile', 'Moyen', 'Difficile'], required: true },
  question: { type: String, required: true, maxlength: 500 },
  options: { type: [String], required: true, validate: v => v.length === 4 && new Set(v).size === 4 && v.every(x => x.trim().length && x.length <= 200) },
  correct_answer: { type: String, required: true, validate: function(v) { return this.options.includes(v); } }
}));
