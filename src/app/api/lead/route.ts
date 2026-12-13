import { NextResponse } from 'next/server';
import { savePrivateRecord } from '@/lib/blob-store';
import { createSlidingWindowLimiter, extractClientIp, isInternalTraffic } from '@/lib/request-guard';
import { SITE_CONFIG } from '@/lib/site';

export const runtime = 'nodejs';

const leadIpLimiter = createSlidingWindowLimiter({ maxRequests: 10, windowMs: 60_000 });

export async function POST(request: Request) {
  try {
    const raw = await request.text();
    if (raw.length > 8192) {
      return NextResponse.json({ ok: false, error: 'Request payload exceeds 8 KB cap.' }, { status: 413 });
    }

    const body = JSON.parse(raw) as {
      email?: string;
      rubricId?: string;
      score?: number;
      verdict?: string;
      rewrittenAnswer?: string;
      affiliateRef?: string;
      source?: string;
      companyWebsite?: string;
      internal?: boolean;
    };

    if (body.companyWebsite && String(body.companyWebsite).trim().length > 0) {
      return NextResponse.json({ ok: true, persisted: false, message: 'Request received cleanly.' });
    }

    const email = String(body.email || '').trim().toLowerCase();
    const isInternal = isInternalTraffic(request, { studioTest: Boolean(body.internal) });

    if (!isInternal) {
      const rateCheck = leadIpLimiter.check(extractClientIp(request));
      if (!rateCheck.allowed) {
        return NextResponse.json(
          { ok: false, error: 'Rate limit exceeded. Please wait a moment before trying again.', retryAfterSec: rateCheck.retryAfterSec },
          { status: 429, headers: { 'Retry-After': String(rateCheck.retryAfterSec) } },
        );
      }
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return NextResponse.json({ ok: false, error: 'Please enter a valid email address.' }, { status: 400 });
    }

    const rubricId = String(body.rubricId || '').trim().slice(0, 80);
    const verdict = String(body.verdict || '').trim().slice(0, 40);
    const score = typeof body.score === 'number' && Number.isFinite(body.score) ? Math.max(0, Math.min(100, Math.round(body.score))) : null;
    const rewrittenAnswer = String(body.rewrittenAnswer || '').trim().slice(0, 1200);
    const affiliateRef = String(body.affiliateRef || '').trim().toLowerCase().slice(0, 40) || null;
    const source = String(body.source || 'verdict_card').trim().slice(0, 40);

    const record = {
      id: `rd_lead_${Date.now()}`,
      email,
      rubricId,
      score,
      verdict,
      rewrittenAnswer,
      affiliateRef,
      source,
      internal: isInternal,
      createdAt: new Date().toISOString(),
    };

    const prefix = isInternal ? 'roledrill-leads/internal' : 'roledrill-leads/external';
    const saved = await savePrivateRecord(prefix, record, record.id);

    return NextResponse.json({
      ok: true,
      persisted: saved.stored,
      message: `Saved! We will send your 89/100 rewrite + 6-question L6/Staff/EM prep checklist from ${SITE_CONFIG.supportEmail}.`,
    });
  } catch {
    return NextResponse.json({ ok: false, error: 'Could not process request.' }, { status: 400 });
  }
}
