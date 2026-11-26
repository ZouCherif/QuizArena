import {useState,useEffect} from 'react';
import {useNavigate} from 'react-router-dom';
export default function QuestionsShow({socket,id}){
  const [question,setQuestion]=useState(null),[remaining,setRemaining]=useState(20),[status,setStatus]=useState('waiting');const navigate=useNavigate();
  useEffect(()=>{
    const onQuestion=q=>{setQuestion(q);setStatus('open');},stop=()=>setStatus(s=>s==='correct'||s==='incorrect'?s:'closed'),result=r=>setStatus(r.correct?'correct':'incorrect'),accepted=()=>setStatus('submitted'),finish=()=>navigate(`/session/${id}/results`);
    const listeners={'question':onQuestion,'stop':stop,'result':result,'answer accepted':accepted,'finish':finish};Object.entries(listeners).forEach(([e,f])=>socket.on(e,f));return()=>Object.entries(listeners).forEach(([e,f])=>socket.off(e,f));
  },[socket,id,navigate]);
  useEffect(()=>{if(!question)return;const tick=()=>setRemaining(Math.max(0,Math.ceil((question.deadline-Date.now())/1000)));tick();const timer=setInterval(tick,200);return()=>clearInterval(timer);},[question]);
  if(!question)return <p className="text-center">En attente de la question…</p>;
  const submit=answer=>{if(status!=='open'||remaining===0)return;setStatus('submitted');socket.emit('submit answer',{sessionId:id,questionIndex:question.index,answer});};
  return <div className="max-w-3xl mx-auto p-4"><h2 className="text-center text-xl mb-5">{question.question}</h2><p className="text-center">{remaining} s</p><div className="h-3 bg-gray-600 rounded"><div className="bg-[#6541F5] h-3 rounded" style={{width:`${remaining/20*100}%`}}/></div><div className="grid grid-cols-2 gap-4 mt-5">{question.options.map(option=><button key={option} disabled={status!=='open'||remaining===0} onClick={()=>submit(option)} className="bg-[#6541F5] p-5 rounded disabled:opacity-50">{option}</button>)}</div>{status!=='open'&&<p className="text-center mt-6 text-2xl">{{waiting:'En attente',submitted:'Réponse enregistrée',closed:'Temps écoulé',correct:'Correct !',incorrect:'Incorrect'}[status]}</p>}</div>;
}
