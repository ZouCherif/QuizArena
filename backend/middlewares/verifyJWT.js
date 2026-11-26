const { authenticate } = require('../services/auth');
module.exports = async (req, res, next) => {
  try {
    const user = await authenticate(req.cookies?.access_token);
    if (!user) return res.status(401).json({ message: 'Authentication required' });
    req.userId = String(user._id);
    req.username = user.username;
    next();
  } catch (err) { next(err); }
};
