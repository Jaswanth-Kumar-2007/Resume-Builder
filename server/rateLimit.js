// Best-effort in-memory sliding-window limiter (per serverless instance).
export function createRateLimiter({ windowMs, max, maxKeys = 5000 }) {
  const hits = new Map();
  return function limited(key) {
    const now = Date.now();
    const recent = (hits.get(key) || []).filter((time) => now - time < windowMs);
    if (recent.length >= max) { hits.set(key, recent); return true; }
    recent.push(now);
    if (!hits.has(key) && hits.size >= maxKeys) hits.delete(hits.keys().next().value);
    hits.set(key, recent);
    return false;
  };
}

export function clientIp(req) {
  return String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
}
