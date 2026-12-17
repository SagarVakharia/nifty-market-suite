const buckets = new Map<string, number[]>();

export function checkRateLimit(ip: string, rpm: number): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const windowMs = 60_000;
  const history = (buckets.get(ip) ?? []).filter(ts => now - ts < windowMs);
  if (history.length >= rpm) {
    const oldest = history[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    return { allowed: false, retryAfterSec };
  }
  history.push(now);
  buckets.set(ip, history);
  return { allowed: true, retryAfterSec: 0 };
}
