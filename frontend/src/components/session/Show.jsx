import {useState,useEffect} from 'react';
import PlayersLobby from './PlayersLobby';
import QuestionsShow from './QuestionsShow';
export default function Show({socket,id}){
  const [start,setStart]=useState(false);
  useEffect(()=>{const handler=()=>setStart(true);socket.on('quiz started',handler);return()=>socket.off('quiz started',handler);},[socket]);
  return <><div className={start?'hidden':''}><PlayersLobby socket={socket}/></div><div className={start?'':'hidden'}><QuestionsShow socket={socket} id={id}/></div></>;
}
