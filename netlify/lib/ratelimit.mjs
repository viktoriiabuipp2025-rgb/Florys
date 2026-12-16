// Проста обмежувалка частоти запитів за IP (у пам'яті екземпляра функції).
// Це захист від найпростішого спаму, а не гарантія: екземплярів може бути кілька.
const hits = new Map();
export function tooMany(ip, key, max, windowMs = 60_000, now = Date.now()) {
  if (!ip) return false;
  const k = key + ':' + ip;
  const arr = (hits.get(k) || []).filter((t) => now - t < windowMs);
  arr.push(now);
  hits.set(k, arr);
  if (hits.size > 5000) for (const [kk, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(kk);
  return arr.length > max;
}
