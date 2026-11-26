const Question = require('../models/Question');
const Session = require('../models/Session');
const PastSession = require('../models/PastSession');
const { randomInt } = require('node:crypto');
const { Types } = require('mongoose');
const levels = ['Facile', 'Moyen', 'Difficile'];
const categoriesAllowed = ['Mathematiques', 'Histoire', 'Langues', 'Culture generale', 'Science', 'Sport', 'Art', 'Musique', 'TV & Films'];
const idValid = value => typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value);
const fail = (res, status, message) => res.status(status).json({ message });
const safe = fn => async (req, res, next) => { try { await fn(req, res); } catch (e) { next(e); } };
const integer = value => typeof value === 'number' || typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN;
function config(body) {
  const { name, type, categories, lvl } = body;
  const nbP = integer(body.nbP), nbQ = integer(body.nbQ);
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 100 || !['publique','privée'].includes(type) || !Number.isInteger(nbP) || nbP < 1 || nbP > 100 || !Number.isInteger(nbQ) || nbQ < 1 || nbQ > 100 || !Array.isArray(categories) || !categories.length || !categories.every(x => categoriesAllowed.includes(x)) || !Array.isArray(lvl) || !lvl.length || !lvl.every(x => levels.includes(x))) return null;
  return { name: name.trim(), type, nbP, nbQ, categories: [...new Set(categories)], lvl: [...new Set(lvl)].sort((a,b) => levels.indexOf(a)-levels.indexOf(b)) };
}
async function createSession(fields) {
  for (let attempt=0; attempt<10; attempt++) {
    try { return await Session.create({ ...fields, sessionCode: randomInt(100000,1000000) }); }
    catch (err) { if (err.code !== 11000 || !err.keyPattern?.sessionCode) throw err; }
  }
  throw new Error('Unable to allocate session code');
}
const visibleBank = userId => ({ $or: [{ owner: { $exists: false } }, { owner: new Types.ObjectId(userId) }] });
const getQuestions = safe(async (req,res) => {
  const cfg = config(req.body);
  if (!cfg) return fail(res,400,'Invalid quiz configuration');
  const { lvl, ...fields } = cfg;
  const groups = lvl.flatMap(difficulty => cfg.categories.map(category => ({ difficulty,category })));
  const base = Math.floor(cfg.nbQ/groups.length), rem = cfg.nbQ % groups.length;
  const questions = [];
  for (let i=0;i<groups.length;i++) {
    const count = base + (i >= groups.length-rem ? 1 : 0);
    if (!count) continue;
    const found = await Question.aggregate([{ $match: { ...visibleBank(req.userId), ...groups[i] } }, { $sample: { size: count } }]);
    if (found.length !== count) return fail(res,422,'Not enough questions for the selected categories and difficulties');
    questions.push(...found);
  }
  const session = await createSession({ ...fields, difficulty: lvl.at(-1), owner: req.userId, questions: questions.map(q=>q._id) });
  res.json({ id:session._id,questions });
});
const getQuestion = safe(async (req,res) => {
  const { difficulty,category,id,excludedIds=[] } = req.body;
  if (!levels.includes(difficulty) || !categoriesAllowed.includes(category) || !idValid(id) || !Array.isArray(excludedIds) || excludedIds.length>100 || !excludedIds.every(idValid)) return fail(res,400,'Invalid replacement request');
  const excluded = [...new Set([id,...excludedIds])].map(x=>new Types.ObjectId(x));
  const [question] = await Question.aggregate([{ $match:{ ...visibleBank(req.userId),difficulty,category,_id:{$nin:excluded} } },{ $sample:{size:1} }]);
  if (!question) return fail(res,404,'No alternative question available');
  res.json({question});
});
const setQuizQuestions = safe(async (req,res) => {
  const { data,id } = req.body;
  if (!idValid(id) || !Array.isArray(data) || data.length<1 || data.length>100 || !data.every(q=>idValid(q?._id))) return fail(res,400,'Invalid questions');
  const ids=data.map(q=>q._id);
  if (new Set(ids).size!==ids.length) return fail(res,400,'Duplicate questions');
  const session=await Session.findOne({_id:id,owner:req.userId,status:'draft'});
  if (!session) return fail(res,404,'Quiz not found');
  if (ids.length!==session.nbQ) return fail(res,400,'Incorrect question count');
  const found=await Question.countDocuments({_id:{$in:ids},...visibleBank(req.userId)});
  if (found!==ids.length) return fail(res,400,'Invalid question selection');
  const updated=await Session.updateOne({_id:id,owner:req.userId,status:'draft'},{$set:{questions:ids}});
  if (!updated.matchedCount) return fail(res,409,'Quiz already started');
  res.json({message:'Questions saved successfully'});
});
const createManual = safe(async (req,res) => {
  const { questions }=req.body;
  const cfg=config({...req.body,nbQ:Array.isArray(questions)?questions.length:0});
  if (!cfg || !Array.isArray(questions)) return fail(res,400,'Invalid quiz configuration');
  const docs=[];
  for (const q of questions) {
    if (!q || typeof q.question!=='string' || !q.question.trim() || q.question.length>500 || !Array.isArray(q.options) || q.options.length!==4 || !q.options.every(x=>typeof x==='string' && x.trim() && x.length<=200) || new Set(q.options.map(x=>x.trim())).size!==4 || typeof q.correct_answer!=='string' || !q.options.includes(q.correct_answer)) return fail(res,400,'Every question needs four distinct answers and one correct answer');
    docs.push({owner:req.userId,category:cfg.categories[0],difficulty:cfg.lvl[0],question:q.question.trim(),options:q.options.map(x=>x.trim()),correct_answer:q.correct_answer.trim()});
  }
  const saved=await Question.insertMany(docs);
  try {
    const {lvl,...fields}=cfg;
    const session=await createSession({...fields,difficulty:lvl[0],owner:req.userId,questions:saved.map(q=>q._id)});
    res.status(201).json({id:session._id,questions:saved});
  } catch(e) { await Question.deleteMany({_id:{$in:saved.map(q=>q._id)},owner:req.userId}); throw e; }
});
const getRanking = safe(async (req,res) => {
  const ranking=await PastSession.aggregate([{ $unwind:'$players' },{ $match:{'players.userId':{$type:'objectId'}} },{ $group:{_id:'$players.userId',score:{$sum:'$players.score'}} },{ $sort:{score:-1,_id:1} },{ $limit:100 },{ $lookup:{from:'users',localField:'_id',foreignField:'_id',as:'user'} },{ $unwind:'$user' },{ $project:{_id:0,username:'$user.username',score:1} }]);
  res.json(ranking);
});
module.exports={getQuestions,getQuestion,setQuizQuestions,createManual,getRanking};
