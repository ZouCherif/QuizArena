import {useState} from 'react';
import {useNavigate,useParams,useLocation} from 'react-router-dom';
import {useAuth} from '../context/AuthContext';
export default function Join(){
  const {id}=useParams(),navigate=useNavigate(),location=useLocation(),{user}=useAuth();
  const [name,setName]=useState(user?.username||''),[code,setCode]=useState(location.state?.sessionCode||'');
  return <form className="mx-auto max-w-md p-6 bg-[#1A1A2F] rounded-lg mt-12" onSubmit={e=>{e.preventDefault();navigate(`/session/${id}/arena`,{state:{playerName:name.trim(),sessionCode:String(code)}});}}><h1 className="text-3xl mb-4">Rejoindre un quiz</h1><label>Nom du joueur<input className="block w-full text-black p-2 mb-4" value={name} onChange={e=>setName(e.target.value)} maxLength={40} required/></label><label>Code de session<input className="block w-full text-black p-2 mb-4" value={code} onChange={e=>setCode(e.target.value)} pattern="[0-9]{6}" maxLength={6} required/></label><button type="submit" className="bg-[#6541F5] rounded p-2">Rejoindre</button></form>;
}
