import { NextResponse } from 'next/server';
import { type PassPlan, signSprintPassToken } from '@/lib/pass-token';

export const runtime = 'nodejs';

interface PaddleTransactionResponse {
  data?: {
    id?: string;
    status?: string;
    customer?: { email?: string | null } | null;
    items?: Array<{
      price?: { id?: string | null } | null;
      price_id?: string | null;
    }>;
  };
}

export async function POST(request: Request) {
  const paddleApiKey = process.env.PADDLE_API_KEY?.trim();
  if (!paddleApiKey) {
    return NextResponse.json(
      { ok: false, error: 'Paddle verification key is not configured on this deployment.' },
      { status: 503 },
    );
  }

  let body: { transactionId?: string; email?: string };
  try {
    body = (await request.json()) as { transactionId?: string; email?: string };
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const txId = String(body.transactionId || '').trim();
  if (!/^txn_[a-z0-9]{10,64}$/i.test(txId)) {
    return NextResponse.json({ ok: false, error: 'Invalid Paddle transaction ID.' }, { status: 400 });
  }

  const sprintPriceId = process.env.NEXT_PUBLIC_PADDLE_SPRINT_PRICE_ID?.trim() || '';
  const cohortPriceId = process.env.NEXT_PUBLIC_PADDLE_COHORT_PRICE_ID?.trim() || '';

  try {
    const baseUrl = paddleApiKey.startsWith('pdl_sdbx_')
      ? 'https://sandbox-api.paddle.com'
      : 'https://api.paddle.com';
    const res = await fetch(`${baseUrl}/transactions/${encodeURIComponent(txId)}?include=customer`, {
      headers: {
        Authorization: `Bearer ${paddleApiKey}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      return NextResponse.json(
        { ok: false, error: `Paddle transaction verification returned HTTP ${res.status}.` },
        { status: 403 },
      );
    }

    const payload = (await res.json()) as PaddleTransactionResponse;
    const tx = payload.data;
    const status = String(tx?.status || '').toLowerCase();
    if (!['completed', 'paid', 'billed'].includes(status)) {
      return NextResponse.json(
        { ok: false, error: `Transaction ${txId} status is "${status || 'unknown'}", not settled.` },
        { status: 403 },
      );
    }

    const priceIds = (tx?.items || [])
      .map((item) => item?.price?.id || item?.price_id || '')
      .filter(Boolean);

    let matchedPlan: PassPlan | null = null;
    if (cohortPriceId && priceIds.includes(cohortPriceId)) matchedPlan = 'cohort_25';
    else if (sprintPriceId && priceIds.includes(sprintPriceId)) matchedPlan = 'sprint_30d';

    if (!matchedPlan) {
      return NextResponse.json(
        { ok: false, error: 'Transaction does not belong to an active RoleDrill Sprint Pass or Cohort price.' },
        { status: 403 },
      );
    }

    const email = String(tx?.customer?.email || body.email || 'buyer@roledrill.app').trim().toLowerCase();
    const passToken = signSprintPassToken({
      plan: matchedPlan,
      email,
      transactionId: txId,
      ttlDays: 30,
    });
    const expiresAt = new Date(Date.now() + 30 * 86400 * 1000).toISOString();

    return NextResponse.json({
      ok: true,
      passToken,
      plan: matchedPlan,
      expiresAt,
    });
  } catch {
    return NextResponse.json({ ok: false, error: 'Failed verifying Paddle transaction.' }, { status: 502 });
  }
}
