import { NextResponse } from 'next/server';
import { savePrivateRecord } from '@/lib/blob-store';

export const runtime = 'nodejs';

const ALLOWED_KINDS = new Set(['sample', 'deterministic_instant']);

export async function POST(req: Request) {
  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON body' }, { status: 400 });
  }

  const kind = String(body.kind || '').trim();
  const rubricId = String(body.rubricId || '').trim().slice(0, 80);
  const verdict = String(body.verdict || '').trim().slice(0, 40);
  const score = Number(body.score);
  const isInternal = Boolean(body.internal);

  if (!ALLOWED_KINDS.has(kind) || !rubricId) {
    return NextResponse.json({ ok: false, error: 'Missing valid kind or rubricId' }, { status: 400 });
  }

  const prefix = isInternal ? 'roledrill-samples/internal' : 'roledrill-samples/external';
  await savePrivateRecord(prefix, {
    kind,
    rubricId,
    score: Number.isFinite(score) ? Math.max(0, Math.min(100, Math.round(score))) : null,
    verdict: verdict || null,
    internal: isInternal,
  });

  return NextResponse.json({ ok: true });
}
