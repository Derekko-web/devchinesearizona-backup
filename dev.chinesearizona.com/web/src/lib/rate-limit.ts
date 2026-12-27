import { createHmac, randomBytes } from 'node:crypto';

const memoryKey = randomBytes(32);
let nextPrune = 0;
const requestCounts = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  if (now >= nextPrune) {
    for (const [token, entry] of requestCounts) {
      if (entry.resetAt <= now) requestCounts.delete(token);
    }
    nextPrune = now + 60_000;
  }
  // Keep raw network addresses and account identifiers out of the counters.
  const token = createHmac('sha256', memoryKey).update(key).digest('hex');
  const current = requestCounts.get(token);

  if (!current || current.resetAt <= now) {
    requestCounts.set(token, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (current.count >= maxRequests) {
    return false;
  }

  current.count += 1;
  requestCounts.set(token, current);
  return true;
}
