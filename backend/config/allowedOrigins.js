module.exports = (process.env.ALLOWED_ORIGINS || 'http://localhost:3000,http://localhost:3001,http://127.0.0.1:3000')
  .split(',').map(value => value.trim()).filter(Boolean);
