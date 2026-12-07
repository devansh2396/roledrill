import crypto from 'node:crypto';

export type PassPlan = 'sprint_30d' | 'cohort_25';

export interface SprintPassPayload {
  plan: PassPlan;
  email: string;
  txId: string;
  iat: number;
  exp: number;
}

export interface VerifySprintPassResult {
  valid: boolean;
  plan?: PassPlan;
  email?: string;
  transactionId?: string;
  exp?: number;
}

function getSigningSecret(): string {
  return (
    process.env.PADDLE_WEBHOOK_SECRET?.trim() ||
    process.env.TURNSTILE_SECRET_KEY?.trim() ||
    'roledrill-local-dev-pass-secret'
  );
}

/**
 * Create a stateless HMAC-SHA256 signed 30-day Sprint Pass token (rdp_<b64url>.<hexSig>).
 */
export function signSprintPassToken(params: {
  plan: PassPlan;
  email: string;
  transactionId: string;
  ttlDays?: number;
  nowMs?: number;
}): string {
  const nowSec = Math.floor((params.nowMs ?? Date.now()) / 1000);
  const ttlSec = Math.max(1, Math.round((params.ttlDays ?? 30) * 86400));
  const payload: SprintPassPayload = {
    plan: params.plan,
    email: String(params.email || '').trim().toLowerCase().slice(0, 160),
    txId: String(params.transactionId || '').trim().slice(0, 80),
    iat: nowSec,
    exp: nowSec + ttlSec,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sigHex = crypto.createHmac('sha256', getSigningSecret()).update(encoded, 'utf8').digest('hex');
  return `rdp_${encoded}.${sigHex}`;
}

/**
 * Verify a stateless RoleDrill Sprint Pass token in constant time.
 */
export function verifySprintPassToken(token?: string | null, nowMs = Date.now()): VerifySprintPassResult {
  const raw = typeof token === 'string' ? token.trim() : '';
  if (!raw.startsWith('rdp_')) return { valid: false };
  const body = raw.slice(4);
  const dotIdx = body.indexOf('.');
  if (dotIdx <= 0 || dotIdx >= body.length - 1) return { valid: false };

  const encoded = body.slice(0, dotIdx);
  const sigHex = body.slice(dotIdx + 1);
  if (!/^[a-f0-9]{64}$/i.test(sigHex)) return { valid: false };

  const expectedHex = crypto.createHmac('sha256', getSigningSecret()).update(encoded, 'utf8').digest('hex');
  const providedBuf = Buffer.from(sigHex, 'hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return { valid: false };
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SprintPassPayload;
    const nowSec = Math.floor(nowMs / 1000);
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < nowSec) {
      return { valid: false };
    }
    if (parsed.plan !== 'sprint_30d' && parsed.plan !== 'cohort_25') {
      return { valid: false };
    }
    return {
      valid: true,
      plan: parsed.plan,
      email: parsed.email,
      transactionId: parsed.txId,
      exp: parsed.exp,
    };
  } catch {
    return { valid: false };
  }
}
