import {useEffect,useState} from 'react';
import {io} from 'socket.io-client';
import {useParams,useLocation,useNavigate} from 'react-router-dom';
import {Show} from '../components';
import {API_URL,getMe} from '../utils/api';
export default function Arena(){
  const {id}=useParams(),{state}=useLocation(),navigate=useNavigate();
  const [socket,setSocket]=useState(null),[error,setError]=useState('');
  const playerName=state?.playerName,sessionCode=state?.sessionCode;
  useEffect(()=>{
    if(!playerName||!sessionCode){navigate(`/session/${id}/join`,{replace:true});return;}
    const s=io(API_URL,{autoConnect:false,withCredentials:true});
    const join=()=>{setError('');s.emit('join session',{sessionId:id,playerName,sessionCode});};
    s.on('connect',join);s.on('invalid session',setError);s.on('errorEvent',r=>setError(r.message));s.on('session closed',r=>{setError(r.message);});s.on('connect_error',()=>setError('Connexion au serveur impossible. Reconnectez-vous si nécessaire.'));
    setSocket(s);let alive=true;getMe().then(()=>{if(alive)s.connect();}).catch(()=>setError('Authentification requise'));
    return()=>{alive=false;s.disconnect();s.removeAllListeners();};
  },[id,playerName,sessionCode,navigate]);
  return <>{error&&<p className="p-3 text-red-400" role="alert">{error}</p>}{socket&&<Show socket={socket} id={id}/>}</>;
}
