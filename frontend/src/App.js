import {BrowserRouter as Router,Routes,Route} from 'react-router-dom';
import {Home,CreateQuiz,AddQuestions,QuestionsDisplay,ArenaAdmin,Arena,Join,Ranking,Results} from './pages';
import RequireAuth from './components/RequireAuth';
import {GoogleOAuthProvider} from '@react-oauth/google';
import {SharedLayout} from './components';
import ResetPassword from './pages/ResetPassword';
import ForgotPassword from './pages/ForgotPassword';
import History from './pages/History';
function Layout(){const clientId=process.env.REACT_APP_GOOGLE_CLIENT_ID;return clientId?<GoogleOAuthProvider clientId={clientId}><SharedLayout/></GoogleOAuthProvider>:<SharedLayout/>;}
export default function App(){return <Router><Routes><Route element={<Layout/>}><Route path="/" element={<Home/>}/><Route path="/ranking" element={<Ranking/>}/><Route path="/forgotPassword" element={<ForgotPassword/>}/><Route path="/resetPassword/:token" element={<ResetPassword/>}/></Route><Route element={<RequireAuth/>}><Route path="/createQuiz" element={<CreateQuiz/>}/><Route path="/addQuestions" element={<AddQuestions/>}/><Route path="/history" element={<History/>}/><Route path="session/:id/questions" element={<QuestionsDisplay/>}/><Route path="session/:id/arenaAdmin" element={<ArenaAdmin/>}/><Route path="session/:id/arena" element={<Arena/>}/><Route path="session/:id/join" element={<Join/>}/><Route path="session/:id/results" element={<Results/>}/></Route></Routes></Router>;}
