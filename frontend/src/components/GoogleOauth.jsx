import {useState} from 'react';
import {useGoogleLogin} from '@react-oauth/google';
import {FcGoogle} from 'react-icons/fc';
import {useAuth} from '../context/AuthContext';
function EnabledGoogle({onSuccess}){
  const {loginGoogle}=useAuth();const [error,setError]=useState('');
  const login=useGoogleLogin({flow:'auth-code',onSuccess:async({code})=>{try{await loginGoogle(code);onSuccess?.();}catch(e){setError(e.response?.data?.message||'Connexion Google impossible');}},onError:()=>setError('Connexion Google impossible')});
  return <div><button type="button" onClick={()=>login()} className="flex gap-2 mx-auto border p-2 rounded"><FcGoogle/>Connexion Google</button>{error&&<p role="alert">{error}</p>}</div>;
}
export default function GoogleOauth(props){return process.env.REACT_APP_GOOGLE_CLIENT_ID?<EnabledGoogle {...props}/>:null;}
