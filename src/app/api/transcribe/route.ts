import { NextResponse } from 'next/server';
import {
  createSlidingWindowLimiter,
  extractClientIp,
  issueVerifiedSessionTicket,
  verifyTurnstileToken,
} from '@/lib/request-guard';

export const runtime = 'nodejs';

const MAX_AUDIO_BYTES = 5 * 1024 * 1024;
const transcribeLimiter = createSlidingWindowLimiter({ maxRequests: 15, windowMs: 10 * 60 * 1000 });
const ALLOWED_MIME_PREFIXES = ['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/wav', 'audio/mpeg', 'audio/x-m4a'];

export async function POST(request: Request) {
  const clientIp = extractClientIp(request);
  const limit = transcribeLimiter.check(clientIp);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: 'Too many transcription requests. Wait briefly and retry.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ ok: false, error: 'Expected multipart/form-data payload.' }, { status: 400 });
  }

  const turnstileToken = formData.get('turnstileToken');
  const turnstileValid = await verifyTurnstileToken(
    typeof turnstileToken === 'string' ? turnstileToken : null,
    clientIp,
    'roledrill_eval',
  );
  if (!turnstileValid) {
    return NextResponse.json({ ok: false, error: 'Human verification failed.' }, { status: 403 });
  }

  const audio = formData.get('audio');
  if (!(audio instanceof File)) {
    return NextResponse.json({ ok: false, error: 'Missing audio file.' }, { status: 400 });
  }
  if (audio.size === 0 || audio.size > MAX_AUDIO_BYTES) {
    return NextResponse.json(
      { ok: false, error: 'Audio upload must be between 1 byte and 5 MB.' },
      { status: 400 },
    );
  }

  const mimeBase = (audio.type || 'audio/webm').split(';')[0].trim().toLowerCase();
  if (!ALLOWED_MIME_PREFIXES.some((prefix) => mimeBase.startsWith(prefix))) {
    return NextResponse.json({ ok: false, error: `Unsupported audio MIME type: ${mimeBase}` }, { status: 400 });
  }

  const deepgramKey = process.env.DEEPGRAM_API_KEY?.trim();
  if (!deepgramKey) {
    return NextResponse.json(
      {
        ok: false,
        code: 'DEEPGRAM_UNCONFIGURED',
        error: 'Server audio transcription is not configured in this preview; use Desktop Chrome speech or paste transcript.',
      },
      { status: 503 },
    );
  }

  try {
    const audioBuf = Buffer.from(await audio.arrayBuffer());
    const dgRes = await fetch(
      'https://api.deepgram.com/v1/listen?model=nova-2&smart_format=true&filler_words=true',
      {
        method: 'POST',
        headers: {
          Authorization: `Token ${deepgramKey}`,
          'Content-Type': audio.type || mimeBase,
        },
        body: audioBuf,
      },
    );

    if (!dgRes.ok) {
      const errBody = await dgRes.text().catch(() => '');
      return NextResponse.json(
        { ok: false, error: `Transcription upstream error (${dgRes.status})`, detail: errBody.slice(0, 200) },
        { status: 502 },
      );
    }

    const dgJson = (await dgRes.json()) as {
      metadata?: { duration?: number };
      results?: { channels?: Array<{ alternatives?: Array<{ transcript?: string; confidence?: number }> }> };
    };
    const alt = dgJson.results?.channels?.[0]?.alternatives?.[0];
    return NextResponse.json({
      ok: true,
      transcript: alt?.transcript?.trim() || '',
      confidence: alt?.confidence ?? null,
      durationSeconds: dgJson.metadata?.duration ?? null,
      verifiedTicket: issueVerifiedSessionTicket(clientIp),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Transcription request failed.' },
      { status: 502 },
    );
  }
}
