import {useState,useEffect} from 'react';
import {useNavigate} from 'react-router-dom';
import BarChart from './BarChart';
export default function QuestionStats({socket,id}){
  const [question,setQuestion]=useState(null),[answered,setAnswered]=useState([]),[result,setResult]=useState(null);const navigate=useNavigate();
  useEffect(()=>{const q=v=>{setQuestion(v);setAnswered([]);setResult(null);},a=v=>setAnswered(old=>old.some(p=>p.id===v.id)?old:[...old,v]),r=setResult,f=()=>navigate(`/session/${id}/results`);const events={question:q,answered:a,results:r,finish:f};Object.entries(events).forEach(([e,fn])=>socket.on(e,fn));return()=>Object.entries(events).forEach(([e,fn])=>socket.off(e,fn));},[socket,id,navigate]);
  return <div className="max-w-5xl mx-auto p-4"><h2 className="text-xl text-center">{question?.question}</h2><div className="grid grid-cols-4 gap-3 my-4">{question?.options.map(o=><div key={o} className="bg-[#6541F5] p-3 text-center">{o}</div>)}</div><p>{answered.length} réponses reçues</p><div className="flex flex-wrap gap-2">{answered.map(p=><span key={p.id} className="bg-[#1A1A2F] p-2">{p.playerName}</span>)}</div>{result&&<><BarChart results={result.result}/><h3 className="text-xl">Classement</h3>{result.ranking.map((p,i)=><div key={p.id} className="flex justify-between p-2 border-b"><span>{i+1}. {p.name}</span><span>{p.score}</span></div>)}</>}</div>;
}
