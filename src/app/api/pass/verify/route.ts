import { NextResponse } from 'next/server';
import { verifySprintPassToken } from '@/lib/pass-token';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  let body: { passToken?: string };
  try {
    body = (await request.json()) as { passToken?: string };
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const check = verifySprintPassToken(body.passToken);
  if (!check.valid || !check.exp) {
    return NextResponse.json({ ok: false, error: 'Invalid or expired Sprint Pass code.' }, { status: 401 });
  }

  return NextResponse.json({
    ok: true,
    plan: check.plan,
    expiresAt: new Date(check.exp * 1000).toISOString(),
  });
}
