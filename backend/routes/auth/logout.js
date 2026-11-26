const router = require('express').Router();
router.post('/', require('../../controllers/authController').handleLogout);
module.exports = router;
