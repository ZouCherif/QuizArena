const router=require('express').Router();
const quiz=require('../../controllers/quizController');
router.post('/',quiz.getQuestions);
router.post('/single',quiz.getQuestion);
router.post('/save',quiz.setQuizQuestions);
router.post('/manual',quiz.createManual);
module.exports=router;
