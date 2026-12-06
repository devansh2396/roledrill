import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: 'roledrill',
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    deepgramConfigured: Boolean(process.env.DEEPGRAM_API_KEY?.trim()),
    turnstileConfigured: Boolean(
      process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() && process.env.TURNSTILE_SECRET_KEY?.trim(),
    ),
    paddleConfigured: Boolean(
      process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN?.trim() && process.env.PADDLE_WEBHOOK_SECRET?.trim(),
    ),
    timestamp: new Date().toISOString(),
  });
}
