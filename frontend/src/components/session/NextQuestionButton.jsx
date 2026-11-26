import {useEffect,useState} from 'react';
export default function NextQuestionButton({socket,id}){
  const [enabled,setEnabled]=useState(false);
  useEffect(()=>{const q=()=>setEnabled(false),r=()=>setEnabled(true),err=()=>setEnabled(true);socket.on('question',q);socket.on('results',r);socket.on('errorEvent',err);return()=>{socket.off('question',q);socket.off('results',r);socket.off('errorEvent',err);};},[socket]);
  return <button disabled={!enabled} className="bg-[#6541F5] disabled:opacity-50 rounded p-3" onClick={()=>{setEnabled(false);socket.emit('next question',{sessionId:id});}}>Suivant</button>;
}
