import {useState,useEffect} from 'react';
import Lobby from './Lobby';
import Statistics from './Statistics';
export default function ShowAdmin({socket,id}){
  const [start,setStart]=useState(false);
  useEffect(()=>{const handler=()=>setStart(true);socket.on('quiz started',handler);return()=>socket.off('quiz started',handler);},[socket]);
  return <><div className={start?'hidden':''}><Lobby socket={socket} id={id}/></div><div className={start?'':'hidden'}><Statistics socket={socket} id={id}/></div></>;
}
