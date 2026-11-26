const mongoose = require('mongoose');
const Answer = new mongoose.Schema({ answer: String, timeTaken: Number, correct: Boolean }, { _id: false });
const Player = new mongoose.Schema({ userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, name: String, score: Number, answers: [Answer] }, { _id: false });
const Question = new mongoose.Schema({ _id: mongoose.Schema.Types.ObjectId, category: String, difficulty: String, question: String, options: [String], correct_answer: String });
module.exports = mongoose.model('PastSession', new mongoose.Schema({
  sessionId: { type: String, unique: true, required: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  creator: String, players: [Player], questions: [Question]
}, { timestamps: true }));
