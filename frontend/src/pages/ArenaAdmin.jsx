import {useEffect,useState} from 'react';
import {io} from 'socket.io-client';
import {useParams} from 'react-router-dom';
import {ShowAdmin} from '../components';
import {API_URL,getMe} from '../utils/api';
import {useAuth} from '../context/AuthContext';
export default function ArenaAdmin(){
  const {id}=useParams(),{setSessionAdmin}=useAuth();
  const [socket,setSocket]=useState(null),[error,setError]=useState('');
  useEffect(()=>{
    const s=io(API_URL,{autoConnect:false,withCredentials:true});
    s.on('connect',()=>{setError('');s.emit('create session',{sessionId:id});});
    s.on('session created',g=>setSessionAdmin(s.id,g.creator));s.on('errorEvent',r=>setError(r.message));s.on('session closed',r=>setError(r.message));s.on('connect_error',()=>setError('Connexion impossible'));
    setSocket(s);let alive=true;getMe().then(()=>{if(alive)s.connect();}).catch(()=>setError('Authentification requise'));
    return()=>{alive=false;s.disconnect();s.removeAllListeners();setSessionAdmin('','not-admin');};
  },[id,setSessionAdmin]);
  return <>{error&&<p role="alert" className="p-3 text-red-400">{error}</p>}{socket&&<ShowAdmin socket={socket} id={id}/>}</>;
}
