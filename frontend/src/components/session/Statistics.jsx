import {useState,useEffect} from 'react';
import QuestionStats from './QuestionStats';
import NextQuestionButton from './NextQuestionButton';
export default function Statistics({socket,id}){
  const [deadline,setDeadline]=useState(0),[remaining,setRemaining]=useState(20),[closed,setClosed]=useState(true);
  useEffect(()=>{const q=v=>{setDeadline(v.deadline);setClosed(false);},stop=()=>setClosed(true);socket.on('question',q);socket.on('stop',stop);return()=>{socket.off('question',q);socket.off('stop',stop);};},[socket]);
  useEffect(()=>{if(closed||!deadline)return;const tick=()=>setRemaining(Math.max(0,Math.ceil((deadline-Date.now())/1000)));tick();const t=setInterval(tick,200);return()=>clearInterval(t);},[closed,deadline]);
  return <div><nav className="flex justify-around py-4 bg-[#1A1A2F]"> <p className="text-4xl">{closed?'—':remaining+' s'}</p><NextQuestionButton socket={socket} id={id}/></nav><QuestionStats socket={socket} id={id}/></div>;
}
