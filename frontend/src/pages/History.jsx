import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {getHistory} from '../utils/api';
export default function History(){const [rows,setRows]=useState(null),[error,setError]=useState('');useEffect(()=>{let alive=true;getHistory().then(r=>{if(alive)setRows(r);}).catch(()=>{if(alive)setError('Historique indisponible');});return()=>{alive=false;};},[]);return <div className="max-w-2xl mx-auto p-5"><h1 className="text-3xl mb-4">Historique</h1>{error&&<p role="alert">{error}</p>}{rows?.length===0&&<p>Aucune partie terminée.</p>}{rows?.map(r=><Link className="block border-b p-3" key={r.sessionId} to={`/session/${r.sessionId}/results`}>{r.creator} — {r.createdAt?new Date(r.createdAt).toLocaleDateString('fr-FR'):r.sessionId}</Link>)}</div>;}
