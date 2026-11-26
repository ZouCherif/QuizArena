import {createContext,useState,useContext,useEffect,useCallback} from 'react';
import {login,logout,createUser,googleLogin,getMe} from '../utils/api';
const AuthContext=createContext();
export const useAuth=()=>useContext(AuthContext);
export function AuthProvider({children}){
  const [user,setUser]=useState(null),[loading,setLoading]=useState(true),[admin,setAdmin]=useState(false);
  useEffect(()=>{let alive=true;getMe().then(r=>{if(alive)setUser(r.user);}).catch(()=>{}).finally(()=>{if(alive)setLoading(false);});return()=>{alive=false;};},[]);
  const registerUser=async data=>setUser((await createUser(data)).user);
  const loginUser=async data=>setUser((await login(data)).user);
  const loginGoogle=async code=>setUser((await googleLogin(code)).user);
  const logoutUser=async()=>{await logout();setUser(null);setAdmin(false);};
  const setSessionAdmin=useCallback((socketId,id)=>setAdmin(socketId===id),[]);
  return <AuthContext.Provider value={{user,registerUser,loginUser,loginGoogle,logoutUser,setSessionAdmin,admin}}>{!loading&&children}</AuthContext.Provider>;
}
