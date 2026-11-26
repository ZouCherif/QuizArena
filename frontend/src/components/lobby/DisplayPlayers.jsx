import {useState,useEffect} from 'react';
export default function DisplayPlayers({socket}){
  const [players,setPlayers]=useState([]),[nbP,setNbP]=useState(0);
  useEffect(()=>{const update=g=>{setPlayers(g.players||[]);if(g.nbP)setNbP(g.nbP);};const events=['session created','session joined','player joined','player left'];events.forEach(e=>socket.on(e,update));return()=>events.forEach(e=>socket.off(e,update));},[socket]);
  return <div><p>Joueurs en ligne : {players.length}/{nbP||'—'}</p><hr className="mb-4"/><div className="grid grid-cols-2 sm:grid-cols-5 gap-4">{players.map(p=><div key={p.id} className="bg-[#1A1A2F] rounded-lg p-4">{p.name}</div>)}</div></div>;
}
