const Session=require('../models/Session');
const PastSession=require('../models/PastSession');
const { ROUND_MS,publicQuestion,evaluate,summarize }=require('./gameRules');
const validId=id=>typeof id==='string'&&/^[a-f0-9]{24}$/i.test(id);
const LOBBY_TTL=30*60*1000, SESSION_TTL=2*60*60*1000;
function attachGame(io){
  const games=new Map(), pending=new Set();
  const emitError=(socket,message)=>socket.emit('errorEvent',{message});
  const publicPlayers=g=>g.players.map(p=>({id:p.id,name:p.name}));
  const lobby=g=>({creator:g.creator,id:g.id,nbP:g.nbP,sessionCode:g.sessionCode,players:publicPlayers(g)});
  function updateLobby(g,event='player joined'){io.to(g.id).emit(event,{players:publicPlayers(g),nbP:g.nbP});}
  function cancel(g,message){
    if(g.phase==='finishing'){g.expiry=setTimeout(()=>cancel(g,message),30000);return;}
    clearTimeout(g.timer);clearTimeout(g.expiry);clearTimeout(g.disconnectTimer);
    games.delete(g.id);io.to(g.id).emit('session closed',{message});
    io.in(g.id).socketsLeave(g.id);
    void Session.updateOne({_id:g.id,status:'live'},{$set:{status:'abandoned'}}).catch(()=>console.error('Session cleanup failed'));
  }
  function closeRound(g){
    if(g.phase!=='question')return;
    g.phase='results';clearTimeout(g.timer);
    for(const p of g.players){
      if(!p.answers[g.index])p.answers[g.index]={answer:'',timeTaken:ROUND_MS,correct:false};
    }
    io.to(g.id).emit('stop');
    for(const p of g.players){if(p.connected)io.to(p.id).emit('result',{correct:p.answers[g.index].correct});}
    io.to(g.creator).emit('results',summarize(g.players,g.questions[g.index],g.index));
  }
  async function finish(g){
    if(g.phase==='finishing')return;
    g.phase='finishing';clearTimeout(g.timer);
    try{
      const players=g.players.map(p=>({userId:p.userId,name:p.name,score:p.score,answers:p.answers})).sort((a,b)=>b.score-a.score);
      await PastSession.updateOne({sessionId:g.id},{$setOnInsert:{sessionId:g.id,owner:g.owner,creator:g.username,players,questions:g.questions}},{upsert:true,runValidators:true});
      await Session.updateOne({_id:g.id},{$set:{status:'finished'}});
      clearTimeout(g.expiry);clearTimeout(g.disconnectTimer);games.delete(g.id);
      io.to(g.id).emit('finish');io.in(g.id).socketsLeave(g.id);
    }catch{g.phase='results';io.to(g.creator).emit('errorEvent',{message:'Could not save results. Retry the next button.'});}
  }
  function next(g){
    if(g.index+1>=g.questions.length){void finish(g);return;}
    g.index++;g.phase='question';g.startedAt=Date.now();g.deadline=g.startedAt+ROUND_MS;
    io.to(g.id).emit('question',publicQuestion(g.questions[g.index],g.index,g.deadline));
    g.timer=setTimeout(()=>closeRound(g),ROUND_MS);
  }
  function host(socket,g){return g&&g.owner===socket.data.userId&&g.creator===socket.id;}
  function replay(socket,g,p){
    if(g.phase==='lobby')return;
    socket.emit('quiz started');
    if(g.index>=0){
      setTimeout(()=>{
        if(!socket.connected||games.get(g.id)!==g)return;
        socket.emit('question',publicQuestion(g.questions[g.index],g.index,g.deadline));
        if(g.phase==='results'||g.phase==='finishing'){
          socket.emit('stop');
          if(p)socket.emit('result',{correct:!!p.answers[g.index]?.correct});
          if(host(socket,g))socket.emit('results',summarize(g.players,g.questions[g.index],g.index));
        }else if(p?.answers[g.index])socket.emit('answer accepted',{index:g.index});
      },100);
    }
  }
  io.on('connection',socket=>{
    let lastWindow=Date.now(),count=0;
    function on(event,fn){socket.on(event,async payload=>{
      if(Date.now()-lastWindow>=1000){lastWindow=Date.now();count=0;}
      if(++count>30){socket.disconnect(true);return;}
      if(!payload||typeof payload!=='object'||Array.isArray(payload)||!validId(payload.sessionId)){emitError(socket,'Invalid session');return;}
      try{await fn(payload,games.get(payload.sessionId));}catch{emitError(socket,'Request failed');}
    });}
    on('create session',async({sessionId},existing)=>{
      if(socket.data.sessionId&&socket.data.sessionId!==sessionId)return emitError(socket,'Already in a session');
      if(existing){
        if(existing.owner!==socket.data.userId||existing.creatorConnected)return emitError(socket,'Session already active');
        clearTimeout(existing.disconnectTimer);existing.creator=socket.id;existing.creatorConnected=true;socket.data.sessionId=sessionId;
        await socket.join(sessionId);socket.emit('session created',lobby(existing));updateLobby(existing);replay(socket,existing);return;
      }
      if(games.size>=1000||pending.has(sessionId))return emitError(socket,'Session unavailable');
      pending.add(sessionId);
      try{
        const doc=await Session.findOne({_id:sessionId,owner:socket.data.userId,status:'draft'}).populate('questions').lean();
        if(!doc||doc.questions.length!==doc.nbQ||!doc.questions.every(q=>q&&Array.isArray(q.options)&&q.options.length===4&&new Set(q.options).size===4&&q.options.includes(q.correct_answer)))return emitError(socket,'Quiz not ready');
        if(!socket.connected)return;
        const updated=await Session.updateOne({_id:sessionId,owner:socket.data.userId,status:'draft'},{$set:{status:'live'}});
        if(!updated.matchedCount)return emitError(socket,'Session unavailable');
        if(!socket.connected){await Session.updateOne({_id:sessionId,status:'live'},{$set:{status:'abandoned'}});return;}
        const g={id:sessionId,owner:socket.data.userId,username:socket.data.username,creator:socket.id,creatorConnected:true,nbP:doc.nbP,sessionCode:doc.sessionCode,questions:doc.questions,players:[],index:-1,phase:'lobby'};
        games.set(sessionId,g);g.expiry=setTimeout(()=>cancel(g,'Lobby expired'),LOBBY_TTL);socket.data.sessionId=sessionId;
        await socket.join(sessionId);socket.emit('session created',lobby(g));
      }finally{pending.delete(sessionId);}
    });
    on('join session',async({sessionId,playerName,sessionCode},g)=>{
      if(!g||String(g.sessionCode)!==String(sessionCode)||socket.data.userId===g.owner)return socket.emit('invalid session','Invalid session or code');
      if(socket.data.sessionId&&socket.data.sessionId!==sessionId)return emitError(socket,'Already in a session');
      let p=g.players.find(x=>x.userId===socket.data.userId);
      if(p){if(p.connected&&p.id!==socket.id)return emitError(socket,'Already connected');p.id=socket.id;p.connected=true;}
      else{
        if(g.phase!=='lobby'||g.players.length>=g.nbP)return socket.emit('invalid session','Session started or full');
        if(typeof playerName!=='string'||!playerName.trim()||playerName.trim().length>40)return emitError(socket,'Invalid player name');
        p={id:socket.id,userId:socket.data.userId,name:playerName.trim(),connected:true,score:0,answers:[]};g.players.push(p);
      }
      socket.data.sessionId=sessionId;await socket.join(sessionId);socket.emit('session joined',lobby(g));updateLobby(g);replay(socket,g,p);
    });
    on('start quiz',(_,g)=>{
      if(!host(socket,g)||g.phase!=='lobby'||!g.players.length)return emitError(socket,'Cannot start quiz');
      clearTimeout(g.expiry);g.expiry=setTimeout(()=>cancel(g,'Session expired'),SESSION_TTL);g.phase='starting';io.to(g.id).emit('quiz started');
      g.timer=setTimeout(()=>{if(games.get(g.id)===g)next(g);},150);
    });
    on('next question',(_,g)=>{if(!host(socket,g)||g.phase!=='results')return emitError(socket,'Cannot advance');next(g);});
    on('submit answer',({answer,questionIndex},g)=>{
      if(!g||g.phase!=='question'||g.index!==questionIndex)return emitError(socket,'Round closed');
      const p=g.players.find(x=>x.id===socket.id&&x.userId===socket.data.userId&&x.connected);
      if(!p||p.answers[g.index])return;
      const elapsed=Date.now()-g.startedAt;
      if(elapsed>=ROUND_MS){closeRound(g);return;}
      if(typeof answer!=='string'||!g.questions[g.index].options.includes(answer))return emitError(socket,'Invalid answer');
      const {score,...entry}=evaluate(g.questions[g.index],answer,elapsed);p.answers[g.index]=entry;p.score+=score;
      socket.emit('answer accepted',{index:g.index});io.to(g.creator).emit('answered',{id:p.id,playerName:p.name});
      if(g.players.every(x=>x.answers[g.index]||!x.connected))closeRound(g);
    });
    socket.on('disconnect',()=>{
      const g=games.get(socket.data.sessionId);if(!g)return;
      if(host(socket,g)){g.creatorConnected=false;g.disconnectTimer=setTimeout(()=>cancel(g,'Host disconnected'),60000);return;}
      const p=g.players.find(x=>x.id===socket.id);if(!p)return;
      if(g.phase==='lobby'){g.players=g.players.filter(x=>x!==p);updateLobby(g,'player left');}
      else{p.connected=false;if(g.phase==='question'&&g.players.every(x=>x.answers[g.index]||!x.connected))closeRound(g);}
    });
  });
}
module.exports=attachGame;
