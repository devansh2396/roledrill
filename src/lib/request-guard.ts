export interface LimiterResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

export function extractClientIp(request: Request): string {
  const xff = request.headers.get('x-forwarded-for');
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown';
}

export function isInternalTraffic(request: Request, bodyFlags?: { studioTest?: boolean }): boolean {
  if (bodyFlags?.studioTest === true) return true;
  if (request.headers.get('x-roledrill-internal') === '1') return true;
  return false;
}

export function createSlidingWindowLimiter(options: { maxRequests: number; windowMs: number }) {
  const { maxRequests, windowMs } = options;
  const buckets = new Map<string, number[]>();

  function pruneStale(now: number) {
    if (buckets.size <= 500) return;
    const cutoff = now - windowMs;
    for (const [k, timestamps] of buckets.entries()) {
      const fresh = timestamps.filter((ts) => ts > cutoff);
      if (fresh.length === 0) buckets.delete(k);
      else buckets.set(k, fresh);
    }
  }

  return {
    check(key: string, now = Date.now()): LimiterResult {
      const safeKey = key || 'unknown';
      const cutoff = now - windowMs;
      const existing = buckets.get(safeKey) || [];
      const active = existing.filter((ts) => ts > cutoff);

      if (active.length >= maxRequests) {
        buckets.set(safeKey, active);
        const oldest = active[0] ?? now;
        const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
        return { allowed: false, remaining: 0, retryAfterSec };
      }

      active.push(now);
      buckets.set(safeKey, active);
      pruneStale(now);
      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - active.length),
        retryAfterSec: 0,
      };
    },
    reset() {
      buckets.clear();
    },
  };
}

export async function verifyTurnstileToken(token?: string | null, remoteIp?: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) {
    // Unconfigured in local/staging preview -> allow cleanly without blocking dev smoke checks
    return true;
  }
  if (!token || !token.trim()) {
    return false;
  }
  try {
    const body = new URLSearchParams({
      secret,
      response: token.trim(),
      ...(remoteIp && remoteIp !== 'unknown' ? { remoteip: remoteIp } : {}),
    });
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body,
    });
    if (!res.ok) return false;
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}
