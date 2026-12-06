import crypto from 'node:crypto';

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

export function issueVerifiedSessionTicket(remoteIp: string): string | null {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) return null;
  const exp = Math.floor(Date.now() / 1000) + 180;
  const payload = `${exp}:${remoteIp || 'unknown'}`;
  const sig = crypto.createHmac('sha256', secret).update(payload, 'utf8').digest('hex');
  return `${exp}.${sig}`;
}

export function verifySessionTicket(ticket: string | null | undefined, remoteIp: string): boolean {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret || !ticket) return false;
  const parts = ticket.split('.');
  if (parts.length !== 2) return false;
  const exp = Number(parts[0]);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) return false;
  const payload = `${exp}:${remoteIp || 'unknown'}`;
  const expectedHex = crypto.createHmac('sha256', secret).update(payload, 'utf8').digest('hex');
  const providedBuf = Buffer.from(parts[1], 'hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  return providedBuf.length === expectedBuf.length && crypto.timingSafeEqual(providedBuf, expectedBuf);
}

export async function verifyTurnstileToken(
  token?: string | null,
  remoteIp?: string,
  expectedAction?: string,
): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) {
    // Unconfigured in local dev -> allow cleanly without blocking unit/smoke checks
    return true;
  }
  const cleanToken = typeof token === 'string' ? token.trim() : '';
  if (!cleanToken || cleanToken.length > 2048) {
    return false;
  }
  const expectedHostnames = (process.env.TURNSTILE_HOSTNAMES ?? '')
    .split(',')
    .map((h) => h.trim())
    .filter(Boolean);

  try {
    const body = new URLSearchParams({
      secret,
      response: cleanToken,
      ...(remoteIp && remoteIp !== 'unknown' ? { remoteip: remoteIp } : {}),
    });
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      signal: AbortSignal.timeout(10_000),
      body,
    });
    if (!res.ok) return false;
    const data = (await res.json()) as {
      success?: boolean;
      action?: string;
      hostname?: string;
    };
    if (data.success !== true) return false;
    if (expectedAction && data.action && data.action !== expectedAction) return false;
    if (expectedHostnames.length > 0 && (!data.hostname || !expectedHostnames.includes(data.hostname))) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
