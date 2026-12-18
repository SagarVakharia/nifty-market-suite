const buckets = new Map<string, number[]>();
const MAX_BUCKETS = 2000;

function pruneBuckets(now: number, windowMs: number) {
  for (const [key, timestamps] of buckets.entries()) {
    const active = timestamps.filter((ts) => now - ts < windowMs);
    if (active.length === 0) {
      buckets.delete(key);
    } else {
      buckets.set(key, active);
    }
  }
}

export function checkRateLimit(ip: string, rpm: number): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const windowMs = 60_000;
  const safeRpm = Number.isFinite(rpm) && rpm >= 1 ? Math.floor(rpm) : 1;

  if (buckets.size >= MAX_BUCKETS) {
    pruneBuckets(now, windowMs);
    if (buckets.size >= MAX_BUCKETS) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey !== undefined) buckets.delete(oldestKey);
    }
  }

  const history = (buckets.get(ip) ?? []).filter((ts) => now - ts < windowMs);
  if (history.length >= safeRpm) {
    const oldest = history[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    return { allowed: false, retryAfterSec };
  }
  history.push(now);
  buckets.set(ip, history);
  return { allowed: true, retryAfterSec: 0 };
}
