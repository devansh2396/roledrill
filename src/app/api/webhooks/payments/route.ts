import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { savePrivateRecord } from '@/lib/blob-store';

export const runtime = 'nodejs';

function extractSignatures(headerValue: string | null): string[] {
  if (!headerValue) return [];
  const trimmed = headerValue.trim();
  const h1Matches = [...trimmed.matchAll(/(?:^|[;,\s])h1=([a-f0-9]{64})/gi)].map((m) => m[1].toLowerCase());
  if (h1Matches.length > 0) return h1Matches;
  if (/^[a-f0-9]{64}$/i.test(trimmed)) return [trimmed.toLowerCase()];
  return [];
}

function verifyPaddleHmac(rawBody: string, headerValue: string | null, secret: string): boolean {
  if (!headerValue) return false;
  const tsMatch = headerValue.match(/(?:^|[;,\s])ts=(\d+)/);
  if (!tsMatch) return false;
  const tsSeconds = Number(tsMatch[1]);
  if (!Number.isFinite(tsSeconds) || Math.abs(Math.floor(Date.now() / 1000) - tsSeconds) > 300) {
    return false;
  }
  const signedPayload = `${tsMatch[1]}:${rawBody}`;
  const expectedBuf = Buffer.from(
    crypto.createHmac('sha256', secret).update(signedPayload, 'utf8').digest('hex'),
    'hex',
  );
  return extractSignatures(headerValue).some((hex) => {
    const providedBuf = Buffer.from(hex, 'hex');
    return providedBuf.length === expectedBuf.length && crypto.timingSafeEqual(providedBuf, expectedBuf);
  });
}

export async function POST(request: Request) {
  const secret = process.env.PADDLE_WEBHOOK_SECRET?.trim();
  if (!secret) {
    return NextResponse.json(
      { ok: false, error: 'Payment webhook secret is not configured.' },
      { status: 503 },
    );
  }

  const rawBody = await request.text();
  const sigHeader = request.headers.get('paddle-signature');
  if (!verifyPaddleHmac(rawBody, sigHeader, secret)) {
    return NextResponse.json({ ok: false, error: 'Invalid Paddle webhook signature.' }, { status: 401 });
  }

  try {
    const parsed = JSON.parse(rawBody) as {
      event_id?: string;
      event_type?: string;
      occurred_at?: string;
      data?: { id?: string; customer_id?: string; status?: string; custom_data?: Record<string, unknown> };
    };
    const affiliateRef =
      typeof parsed.data?.custom_data?.affiliateRef === 'string' ? parsed.data.custom_data.affiliateRef : null;
    console.info('[roledrill-paddle-webhook]', {
      event_id: parsed.event_id ?? null,
      event_type: parsed.event_type ?? null,
      status: parsed.data?.status ?? null,
      affiliate_ref: affiliateRef,
    });
    try {
      await savePrivateRecord(
        'roledrill-payments',
        {
          eventId: parsed.event_id ?? null,
          eventType: parsed.event_type ?? null,
          transactionId: parsed.data?.id ?? null,
          customerId: parsed.data?.customer_id ?? null,
          status: parsed.data?.status ?? null,
          affiliateRef,
          occurredAt: parsed.occurred_at ?? null,
        },
        parsed.event_id || parsed.data?.id || undefined,
      );
    } catch {
      // Telemetry failures never fail verified Paddle webhooks
    }
  } catch {
    // Verified signature still returns 200 to prevent unnecessary retries
  }

  return NextResponse.json({ ok: true });
}
