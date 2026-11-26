// Single-process limiter. Deploy a shared limiter at the edge for multiple replicas.
function rateLimit({ max, windowMs }) {
  const buckets = new Map();
  let lastCleanup=0;
  return (req, res, next) => {
    const now = Date.now();
    if(now-lastCleanup>=60000){
      for (const [key, bucket] of buckets) if (bucket.until <= now) buckets.delete(key);
      lastCleanup=now;
    }
    const key = req.ip;
    if (!buckets.has(key) && buckets.size >= 10000) return res.sendStatus(503);
    const previous=buckets.get(key);
    const bucket = previous && previous.until>now ? previous : { count: 0, until: now + windowMs };
    bucket.count++;
    buckets.set(key, bucket);
    if (bucket.count > max) {
      res.set('Retry-After', String(Math.ceil((bucket.until - now) / 1000)));
      return res.status(429).json({ message: 'Too many requests. Try again later.' });
    }
    next();
  };
}
module.exports = rateLimit;
