const test=require('node:test');
const assert=require('node:assert/strict');
const {scoreAnswer,publicQuestion,evaluate,summarize}=require('../services/gameRules');
const question={question:'Example?',options:['A','B','C','D'],correct_answer:'A',owner:'private',_id:'internal'};
test('scoring is bounded and late/incorrect answers get zero',()=>{
  assert.equal(scoreAnswer(true,0),100);assert.equal(scoreAnswer(true,5000),75);assert.equal(scoreAnswer(true,10000),50);assert.equal(scoreAnswer(true,20000),0);assert.equal(scoreAnswer(true,25000),0);assert.equal(scoreAnswer(false,1),0);assert.equal(scoreAnswer(true,-100),0);assert.equal(scoreAnswer(true,NaN),0);
});
test('public question omits solution and internal identifiers',()=>{
  assert.deepEqual(publicQuestion(question,2,123),{question:'Example?',options:['A','B','C','D'],index:2,deadline:123});
});
test('unknown answer, late submission and invalid time cannot earn points',()=>{
  assert.deepEqual(evaluate(question,'A',5000),{answer:'A',timeTaken:5000,correct:true,score:75});
  assert.equal(evaluate(question,'B',1).score,0);assert.equal(evaluate(question,'A',20000).correct,false);assert.equal(evaluate(question,'A',-1).score,0);assert.equal(evaluate(question,{},10).score,0);assert.equal(evaluate(question,'E',10).answer,'');
});
test('statistics handle missing answers and empty rooms without throwing',()=>{
  const p=[{id:'p1',name:'One',score:20,answers:[{answer:'A'}]},{id:'p2',name:'Two',score:50,answers:[]}];
  const stats=summarize(p,question,0);assert.equal(stats.result[0].percentage,50);assert.equal(stats.ranking[0].name,'Two');assert.equal(summarize([],question,0).result[0].percentage,0);
});
