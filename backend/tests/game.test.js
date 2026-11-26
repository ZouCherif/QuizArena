const test=require('node:test');const assert=require('node:assert/strict');const Module=require('node:module');
const id='111111111111111111111111',owner='222222222222222222222222',pId='333333333333333333333333',otherId='444444444444444444444444';
const question={question:'Example?',options:['A','B','C','D'],correct_answer:'A'};
function makeHarness(){
  const writes=[],emitted=[],sockets=[];
  const session={_id:id,owner,sessionCode:123456,nbP:1,nbQ:1,questions:[question]};
  const fakeSession={findOne(filter){return {populate(){return this;},async lean(){return filter.owner===owner?session:null;}};},async updateOne(filter,update){writes.push({filter,update});return {matchedCount:1};}};
  const fakePast={async updateOne(filter,update){writes.push({filter,update});return {matchedCount:1};}};
  const original=Module._load;
  Module._load=function(name,...args){if(name==='../models/Session')return fakeSession;if(name==='../models/PastSession')return fakePast;return original.call(this,name,...args);};
  let attach;try{delete require.cache[require.resolve('../services/game')];attach=require('../services/game');}finally{Module._load=original;}
  let connection;
  const io={on(event,handler){if(event==='connection')connection=handler;},to(target){return {emit(event,data){emitted.push({target,event,data});}};},in(){return {socketsLeave(){}};}};
  attach(io);
  function socket(socketId,userId){const handlers=new Map(),s={id:socketId,data:{userId,username:socketId},connected:true,on(e,f){handlers.set(e,f);},emit(event,data){emitted.push({target:socketId,event,data});},async join(){},disconnect(){this.connected=false;handlers.get('disconnect')?.();},async trigger(e,data){return handlers.get(e)?.(data);}};sockets.push(s);connection(s);return s;}
  return {writes,emitted,socket,sockets};
}
test('host ownership, join code, capacity, round identity, duplicate submissions and persistence',async t=>{
  t.mock.timers.enable({apis:['setTimeout','Date'],now:100000});
  const {socket,writes,emitted}=makeHarness();
  const host=socket('host',owner),player=socket('player',pId),outsider=socket('other',otherId);
  const last=(target,event)=>emitted.filter(e=>e.target===target&&e.event===event).at(-1);
  await outsider.trigger('create session',{sessionId:id});assert.equal(last('other','errorEvent').data.message,'Quiz not ready');
  await host.trigger('create session',{sessionId:id});assert.ok(last('host','session created'));
  await player.trigger('join session',{sessionId:id,sessionCode:'000000',playerName:'P'});assert.ok(last('player','invalid session'));
  await player.trigger('join session',{sessionId:id,sessionCode:'123456',playerName:'P'});assert.ok(last('player','session joined'));
  await outsider.trigger('join session',{sessionId:id,sessionCode:'123456',playerName:'O'});assert.match(last('other','invalid session').data,/full/);
  await player.trigger('start quiz',{sessionId:id});assert.equal(last('player','errorEvent').data.message,'Cannot start quiz');
  await host.trigger('start quiz',{sessionId:id});t.mock.timers.tick(150);
  assert.ok(last(id,'question'));assert.equal(last(id,'question').data.correct_answer,undefined);
  await outsider.trigger('next question',{sessionId:id});assert.equal(last('other','errorEvent').data.message,'Cannot advance');
  await player.trigger('submit answer',{sessionId:id,questionIndex:9,answer:'A'});assert.equal(last('player','errorEvent').data.message,'Round closed');
  await outsider.trigger('submit answer',{sessionId:id,questionIndex:0,answer:'A'});assert.equal(last('other','answer accepted'),undefined);
  t.mock.timers.tick(5000);
  await player.trigger('submit answer',{sessionId:id,questionIndex:0,answer:'A'});assert.equal(last('host','results').data.ranking[0].score,75);
  await player.trigger('submit answer',{sessionId:id,questionIndex:0,answer:'A'});assert.equal(last('host','results').data.ranking[0].score,75);
  assert.equal(emitted.filter(e=>e.event==='results').length,1);
  await host.trigger('next question',{sessionId:id});await new Promise(resolve=>setImmediate(resolve));
  const persisted=writes.filter(w=>w.update.$setOnInsert);
  assert.equal(persisted.length,1);assert.equal(persisted[0].update.$setOnInsert.players[0].score,75);assert.ok(last(id,'finish'));
});
test('unanswered round closes on server deadline; late submission cannot change score',async t=>{
  t.mock.timers.enable({apis:['setTimeout','Date'],now:200000});
  const {socket,emitted}=makeHarness();const h=socket('host',owner),p=socket('player',pId);
  await h.trigger('create session',{sessionId:id});await p.trigger('join session',{sessionId:id,sessionCode:123456,playerName:'P'});
  await h.trigger('start quiz',{sessionId:id});t.mock.timers.tick(150);t.mock.timers.tick(20000);
  const result=emitted.filter(e=>e.event==='results').at(-1).data;assert.equal(result.ranking[0].score,0);assert.equal(result.result[0].percentage,0);
  await p.trigger('submit answer',{sessionId:id,questionIndex:0,answer:'A'});assert.equal(emitted.filter(e=>e.event==='answer accepted').length,0);
  await h.trigger('next question',{sessionId:id});await new Promise(resolve=>setImmediate(resolve));assert.ok(emitted.some(e=>e.event==='finish'));
});
