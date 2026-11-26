import {IoMdClose} from 'react-icons/io';
import {useState} from 'react';
import {Email,VerificationCode,UsernamePwd} from './register';
export default function RegisterPopup({onClose}){
  const [email,setEmail]=useState(''),[view,setView]=useState(1),[verificationToken,setVerificationToken]=useState('');
  const next=()=>setView(v=>v+1),previous=()=>setView(v=>v-1);
  return <div className="fixed inset-0 z-20 flex items-center justify-center"><div className="bg-[#1A1A2F] rounded-lg p-5 w-full max-w-md"><IoMdClose size={30} onClick={onClose} className="cursor-pointer"/><h1 className="text-center text-3xl mb-5">Inscription</h1>{view===1&&<Email setEmail={setEmail} next={next} onClose={onClose}/>} {view===2&&<VerificationCode email={email} previous={previous} next={token=>{setVerificationToken(token);next();}}/>}{view===3&&<UsernamePwd email={email} verificationToken={verificationToken} onClose={onClose}/>}</div></div>;
}
