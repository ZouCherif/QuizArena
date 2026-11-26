import {useNavigate,useLocation} from 'react-router-dom';
import {DisplayPlayers} from '..';
export default function PlayersLobby({socket}){
  const navigate=useNavigate(),{state}=useLocation();
  return <div className="max-w-[1200px] mx-auto p-4"><button onClick={()=>navigate('/')} className="bg-gray-600 p-2 rounded">Quitter</button><p className="text-center my-5">Code de session : {state?.sessionCode}</p><DisplayPlayers socket={socket}/></div>;
}
