const router=require('express').Router();
const sessions=require('../../controllers/sessionsController');
router.get('/',sessions.listHistory);
router.get('/getCode/:id',sessions.getSessionCode);
router.get('/session/:id',sessions.getSession);
router.get('/:sessionCode',sessions.joinSession);
module.exports=router;
