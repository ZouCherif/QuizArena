module.exports = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  console.error(err.name || 'Error', req.method);
  const status = Number.isInteger(err.status) && err.status >= 400 && err.status < 600 ? err.status : 500;
  res.status(status).json({ message: status < 500 ? 'Invalid request' : 'Internal server error' });
};
