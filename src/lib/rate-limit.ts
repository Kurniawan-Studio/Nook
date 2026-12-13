/**
 * A small in-memory rate limiter.
 *
 * Every AI call costs money and every write costs a database row, so a learner
 * (or a script wearing a learner's account) should not be able to fire them
 * without bound. The counter lives in the server process: it stops bursts on a
 * warm instance and costs nothing when there is nothing to stop. It is a
 * speed bump, not a wall — a learner working normally never meets it.
 */

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

/** Beyond this many tracked callers the oldest entries are dropped. */
const MAX_BUCKETS = 5_000;

function prune(now: number) {
  if (buckets.size <= MAX_BUCKETS) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
  // Still full of live entries: drop the oldest half.
  if (buckets.size > MAX_BUCKETS) {
    const keys = [...buckets.keys()].slice(0, Math.floor(buckets.size / 2));
    for (const key of keys) buckets.delete(key);
  }
}

export type RateLimitResult = {
  ok: boolean;
  /** Seconds until the next call is allowed. 0 when the call went through. */
  retryAfter: number;
};

/**
 * Allows `limit` calls per `windowMs` for `key`.
 *
 * @example rateLimit(`ai:${user.id}`, 12, 60_000)
 */
export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    prune(now);
    return { ok: true, retryAfter: 0 };
  }

  if (bucket.count >= limit) {
    return { ok: false, retryAfter: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) };
  }

  bucket.count += 1;
  return { ok: true, retryAfter: 0 };
}

/** The message a learner sees when a limit is hit. */
export function slowDownMessage(retryAfter: number) {
  const seconds = Math.min(retryAfter, 60);
  return seconds <= 1
    ? "One moment — that was quick. Try again in a second."
    : `One moment — you have been moving fast. Try again in ${seconds} seconds.`;
}

/**
 * Counts a failed attempt against `key`.
 *
 * Used for sign-in: a wrong PIN adds one, and after `limit` wrong PINs the
 * window closes. The same path runs for a name that does not exist, so an
 * attacker cannot tell the two apart by the answer they get back.
 */
export function recordFailure(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  let bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
    prune(now);
  }

  bucket.count += 1;
  if (bucket.count >= limit) {
    return { ok: false, retryAfter: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) };
  }
  return { ok: true, retryAfter: 0 };
}

/** Reads a limit without spending anything from it. */
export function checkLimit(key: string, limit: number): RateLimitResult {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) return { ok: true, retryAfter: 0 };
  if (bucket.count < limit) return { ok: true, retryAfter: 0 };
  return { ok: false, retryAfter: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) };
}

/** Forgets what was recorded for `key`, e.g. after a successful sign-in. */
export function clearFailures(key: string) {
  buckets.delete(key);
}
