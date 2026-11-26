const Session=require('../models/Session');
const PastSession=require('../models/PastSession');
const validId=value=>typeof value==='string'&&/^[a-f0-9]{24}$/i.test(value);
const safe=fn=>async(req,res,next)=>{try{await fn(req,res);}catch(e){next(e);}};
const joinSession=safe(async(req,res)=>{
  if (!/^\d{6}$/.test(req.params.sessionCode)) return res.status(400).json({message:'Invalid session code'});
  const session=await Session.findOne({sessionCode:Number(req.params.sessionCode),status:'live'}).select('_id');
  if(!session) return res.status(404).json({message:'Session not found'});
  res.json({sessionId:session._id});
});
const getSessionCode=safe(async(req,res)=>{
  if(!validId(req.params.id)) return res.sendStatus(400);
  const session=await Session.findOne({_id:req.params.id,owner:req.userId}).select('sessionCode -_id');
  if(!session) return res.sendStatus(404);
  res.json(session);
});
const getSession=safe(async(req,res)=>{
  if(!validId(req.params.id)) return res.sendStatus(400);
  const result=await PastSession.findOne({sessionId:req.params.id,$or:[{owner:req.userId},{'players.userId':req.userId}]}).select('creator players.name players.score players.answers.correct questions.question questions.options questions.category questions.difficulty');
  if(!result) return res.sendStatus(404);
  res.json(result);
});
const listHistory=safe(async(req,res)=>{
  const results=await PastSession.find({$or:[{owner:req.userId},{'players.userId':req.userId}]}).sort({createdAt:-1}).limit(100).select('sessionId creator createdAt -_id');
  res.json(results);
});
module.exports={joinSession,getSessionCode,getSession,listHistory};
