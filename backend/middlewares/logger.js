const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
async function logEvents(message, file) {
  try {
    const dir = path.join(__dirname, '..', 'logs');
    await fs.mkdir(dir, { recursive: true });
    await fs.appendFile(path.join(dir, file), `${new Date().toISOString()}\t${randomUUID()}\t${String(message).replace(/[\r\n]/g, ' ')}\n`);
  } catch { console.error('Unable to write application log'); }
}
function logger(req, res, next) {
  res.on('finish', () => { void logEvents(`${req.method} ${res.statusCode}`, 'reqLog.log'); });
  next();
}
module.exports = { logger, logEvents };
