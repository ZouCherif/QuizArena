import {useState} from 'react';
import {verifyCode} from '../../utils/api';
export default function VerificationCode({next,previous,email}){
  const [code,setCode]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function submit(e){e.preventDefault();setBusy(true);setError('');try{const r=await verifyCode({code,email});next(r.verificationToken);}catch(e){setError(e.response?.data?.message||'Impossible de vérifier le code');}finally{setBusy(false);}}
  return <form onSubmit={submit}><label>Code de vérification<input className="w-full text-black p-2" value={code} onChange={e=>setCode(e.target.value)} inputMode="numeric" pattern="[0-9]{5}" maxLength={5} required/></label>{error&&<p role="alert">{error}</p>}<button type="button" onClick={previous}>Retour</button><button type="submit" disabled={busy} className="bg-[#6541F5] p-2 ml-3">Valider</button></form>;
}
