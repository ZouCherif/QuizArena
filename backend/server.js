require('dotenv').config();
const express=require('express');
const http=require('node:http');
const {Server}=require('socket.io');
const cors=require('cors');
const cookieParser=require('cookie-parser');
const mongoose=require('mongoose');
const allowedOrigins=require('./config/allowedOrigins');
const verifyJWT=require('./middlewares/verifyJWT');
const {authenticate}=require('./services/auth');
const rateLimit=require('./middlewares/rateLimit');
const {logger}=require('./middlewares/logger');
const Session=require('./models/Session');
const User=require('./models/User');
const app=express();
app.disable('x-powered-by');
app.use(logger);
app.use(cors({origin:(origin,cb)=>cb(null,!origin||allowedOrigins.includes(origin)),credentials:true}));
app.use((req,res,next)=>{
  res.set({'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-store'});
  if(!['GET','HEAD','OPTIONS'].includes(req.method)){
    if(req.headers.origin&&!allowedOrigins.includes(req.headers.origin))return res.sendStatus(403);
    if(req.headers['sec-fetch-site']==='cross-site')return res.sendStatus(403);
    if(!req.is('application/json'))return res.status(415).json({message:'JSON required'});
  }
  next();
});
app.use(express.json({limit:'128kb'}));
app.use(cookieParser());
app.use(rateLimit({max:300,windowMs:60000}));
app.use('/register',rateLimit({max:30,windowMs:600000}),require('./routes/auth/register'));
app.use('/login',rateLimit({max:40,windowMs:600000}),require('./routes/auth/login'));
app.use('/logout',require('./routes/auth/logout'));
app.use('/questions',verifyJWT,require('./routes/questions/questions'));
app.use('/join',verifyJWT,require('./routes/sessions/sessions'));
app.use('/history',verifyJWT,require('./routes/sessions/sessions'));
app.use('/ranking',require('./routes/ranking/rank'));
app.use((req,res)=>res.status(404).json({message:'Not found'}));
app.use(require('./middlewares/errorHandler'));
const server=http.createServer(app);
const io=new Server(server,{cors:{origin:allowedOrigins,credentials:true},maxHttpBufferSize:16384,allowRequest:(req,cb)=>cb(null,(!req.headers.origin && req.headers['sec-fetch-site']!=='cross-site') || allowedOrigins.includes(req.headers.origin))});
// Use the same cookie parser as Express to avoid accepting client-supplied identity.
io.engine.use(cookieParser());
io.use(async(socket,next)=>{
  try{
    const user=await authenticate(socket.request.cookies?.access_token);
    if(!user)return next(new Error('Authentication required'));
    socket.data.userId=String(user._id);socket.data.username=user.username;socket.data.tokenVersion=user.tokenVersion||0;next();
  }catch{next(new Error('Authentication required'));}
});
io.on('connection', socket => {
  const stillAuthorized=async()=>{
    const user=await User.findById(socket.data.userId).select('+tokenVersion');
    return !!user && (user.tokenVersion||0)===socket.data.tokenVersion;
  };
  let packets=0, windowStart=Date.now();
  socket.use(async(packet,next)=>{
    if(Date.now()-windowStart>=1000){windowStart=Date.now();packets=0;}
    if(++packets>30){socket.disconnect(true);return next(new Error('Rate limit exceeded'));}
    try{if(await stillAuthorized())return next();}catch{};
    socket.disconnect(true);
    next(new Error('Authentication required'));
  });
  const interval=setInterval(async()=>{try{if(await stillAuthorized())return;}catch{};socket.disconnect(true);},15000);
  socket.once('disconnect',()=>clearInterval(interval));
});
require('./services/game')(io);
async function start(){
  if(!process.env.DATABASE_URI||!process.env.ACCESS_TOKEN_SECRET||process.env.ACCESS_TOKEN_SECRET.length<32||process.env.ACCESS_TOKEN_SECRET.startsWith('replace-with'))throw new Error('DATABASE_URI and a strong ACCESS_TOKEN_SECRET are required');
  await mongoose.connect(process.env.DATABASE_URI);
  // This deployment supports a single game-server process. Old live rooms are not recoverable after restart.
  await Session.updateMany({status:'live'},{$set:{status:'abandoned'}});
  server.listen(process.env.PORT||3500,()=>console.log('QuizArena listening'));
}
if(require.main===module)start().catch(e=>{console.error('Startup failed:',e.name);process.exit(1);});
module.exports={app,server,io};
