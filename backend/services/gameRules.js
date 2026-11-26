const ROUND_MS=20000;
function scoreAnswer(correct,elapsed){
  if(!correct||!Number.isFinite(elapsed)||elapsed<0||elapsed>=ROUND_MS)return 0;
  return Math.round(100*(1-elapsed/ROUND_MS));
}
function publicQuestion(question,index,deadline){return {question:question.question,options:[...question.options],index,deadline};}
function evaluate(question,answer,elapsed){
  const valid=typeof answer==='string'&&question.options.includes(answer)&&Number.isFinite(elapsed)&&elapsed>=0&&elapsed<ROUND_MS;
  const correct=valid&&answer===question.correct_answer;
  return {answer:valid?answer:'',timeTaken:valid?elapsed:ROUND_MS,correct,score:scoreAnswer(correct,elapsed)};
}
function summarize(players,question,index){
  const result=question.options.map(option=>({option,percentage:players.length?players.filter(p=>p.answers[index]?.answer===option).length*100/players.length:0}));
  const ranking=players.map(p=>({name:p.name,score:p.score,id:p.id})).sort((a,b)=>b.score-a.score);
  return {result,ranking};
}
module.exports={ROUND_MS,scoreAnswer,publicQuestion,evaluate,summarize};
