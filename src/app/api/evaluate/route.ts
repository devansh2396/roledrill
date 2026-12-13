import { NextResponse } from 'next/server';
import { savePrivateRecord } from '@/lib/blob-store';
import { verifySprintPassToken } from '@/lib/pass-token';
import {
  createSlidingWindowLimiter,
  extractClientIp,
  isInternalTraffic,
  verifySessionTicket,
  verifyTurnstileToken,
} from '@/lib/request-guard';
import { buildDeterministicEvaluation, getRubricById } from '@/lib/rubrics';
import { analyzeInterviewTranscript } from '@/lib/telemetry';

export const runtime = 'nodejs';

const evaluateLimiter = createSlidingWindowLimiter({ maxRequests: 30, windowMs: 10 * 60 * 1000 });

interface EvaluatePayload {
  transcript?: string;
  durationSeconds?: number;
  pauseGapsMs?: number[];
  rubricId?: string;
  turn?: number;
  previousProbe?: string;
  turnstileToken?: string;
  verifiedTicket?: string;
  passToken?: string;
  includeTts?: boolean;
  studioTest?: boolean;
}

interface GeminiEvalOutput {
  critiqueBullets?: string[];
  followUpProbe?: string;
  rewrittenAnswer?: string;
  calibratedScoreDelta?: number;
}

async function callGeminiEvaluation(params: {
  apiKey: string;
  roleTitle: string;
  promptQuestion: string;
  checklist: string[];
  transcript: string;
  deterministicSummary: string;
  turn: number;
  previousProbe?: string;
}): Promise<GeminiEvalOutput | null> {
  const sysPrompt =
    'You are an un-sycophantic Amazon L6 / Staff Engineering Behavioral Bar-Raiser. Return strict JSON only matching {"critiqueBullets": string[], "followUpProbe": string, "rewrittenAnswer": string, "calibratedScoreDelta": number}. critiqueBullets must cite exact gaps (max 4 bullets, crisp). followUpProbe must be a sharp interrupting question <= 28 words. rewrittenAnswer must rewrite their story into an 89/100 L6 executive answer preserving plausible constraints. calibratedScoreDelta is integer -8 to +8.';

  const userPrompt = [
    `Role Rubric: ${params.roleTitle}`,
    `Question: ${params.promptQuestion}`,
    `Checklist: ${params.checklist.join(' | ')}`,
    `Turn: ${params.turn}${params.previousProbe ? ` (Previous probe: ${params.previousProbe})` : ''}`,
    `Deterministic Telemetry: ${params.deterministicSummary}`,
    `Candidate Transcript: ${params.transcript.slice(0, 4500)}`,
  ].join('\n');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': params.apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: sysPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            maxOutputTokens: 700,
            temperature: 0.3,
          },
        }),
      },
    );
    if (!res.ok) {
      console.warn('[roledrill-gemini-eval-status]', res.status);
      return null;
    }
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;
    return JSON.parse(rawText) as GeminiEvalOutput;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function callGeminiProbeTts(apiKey: string, text: string): Promise<string | null> {
  const clipped = text.trim().slice(0, 260);
  if (!clipped) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: clipped }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Orus' } },
            },
          },
        }),
      },
    );
    if (!res.ok) {
      console.warn('[roledrill-gemini-tts-status]', res.status);
      return null;
    }
    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ inlineData?: { mimeType?: string; data?: string } }> };
      }>;
    };
    const inline = data.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    if (!inline?.data) return null;
    return `data:${inline.mimeType || 'audio/wav'};base64,${inline.data}`;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function POST(request: Request) {
  const clientIp = extractClientIp(request);
  const limit = evaluateLimiter.check(clientIp);
  if (!limit.allowed) {
    return NextResponse.json(
      { ok: false, error: 'Rate limit exceeded for free diagnostic.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } },
    );
  }

  let body: EvaluatePayload;
  try {
    body = (await request.json()) as EvaluatePayload;
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const ticketOk = verifySessionTicket(body.verifiedTicket, clientIp);
  const turnstileOk = ticketOk || (await verifyTurnstileToken(body.turnstileToken, clientIp, 'roledrill_eval'));
  if (!turnstileOk) {
    return NextResponse.json({ ok: false, error: 'Turnstile verification failed.' }, { status: 403 });
  }

  const transcript = String(body.transcript || '').trim();
  if (!transcript) {
    return NextResponse.json({ ok: false, error: 'Transcript cannot be empty.' }, { status: 400 });
  }

  const durationSeconds = Math.max(1, Math.min(900, Number(body.durationSeconds) || 30));
  const pauseGapsMs = Array.isArray(body.pauseGapsMs)
    ? body.pauseGapsMs.slice(0, 100).map((n) => Math.max(0, Number(n) || 0))
    : [];
  const turn = Math.max(1, Math.min(4, Number(body.turn) || 1));
  const rubric = getRubricById(body.rubricId);
  const rawPassToken = body.passToken || request.headers.get('x-roledrill-pass');
  const passCheck = verifySprintPassToken(rawPassToken);
  if (rubric.tier === 'sprint' && !passCheck.valid) {
    return NextResponse.json(
      {
        ok: false,
        code: 'PASS_REQUIRED',
        error: 'Unlock the 30-Day Sprint Pass ($39 one-time) to run adaptive Bar-Raiser drills on this rubric.',
      },
      { status: 402 },
    );
  }
  const internalTraffic = isInternalTraffic(request, { studioTest: body.studioTest });

  const telemetry = analyzeInterviewTranscript({
    transcript,
    durationSeconds,
    pauseGapsMs,
  });

  const fallback = buildDeterministicEvaluation(rubric, telemetry, turn);
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  let critiqueBullets = fallback.critiqueBullets;
  let followUpProbe = fallback.followUpProbe;
  let rewrittenAnswer = fallback.rewrittenAnswer;
  let finalScore = telemetry.baselineScore;
  let evaluatorMode: 'gemini' | 'deterministic_fallback' = 'deterministic_fallback';
  let probeAudioDataUrl: string | null = null;

  if (geminiKey) {
    const ai = await callGeminiEvaluation({
      apiKey: geminiKey,
      roleTitle: rubric.roleTitle,
      promptQuestion: rubric.promptQuestion,
      checklist: rubric.barRaiserChecklist,
      transcript,
      deterministicSummary: `score=${telemetry.baselineScore}, wpm=${telemetry.wpm}, fillers/min=${telemetry.fillerRatePerMin}, I=${telemetry.iCount}, we=${telemetry.weCount}, metrics=${telemetry.quantifiedMetricsCount}, backstory=${Math.round(telemetry.backstoryPct * 100)}%, flags=${telemetry.deterministicFlags.join(',') || 'none'}`,
      turn,
      previousProbe: body.previousProbe,
    });
    if (ai) {
      evaluatorMode = 'gemini';
      if (Array.isArray(ai.critiqueBullets) && ai.critiqueBullets.length > 0) {
        critiqueBullets = ai.critiqueBullets.slice(0, 4).map((b) => String(b));
      }
      if (typeof ai.followUpProbe === 'string' && ai.followUpProbe.trim()) {
        followUpProbe = ai.followUpProbe.trim();
      }
      if (typeof ai.rewrittenAnswer === 'string' && ai.rewrittenAnswer.trim()) {
        rewrittenAnswer = ai.rewrittenAnswer.trim();
      }
      const delta = Math.max(-8, Math.min(8, Math.round(Number(ai.calibratedScoreDelta) || 0)));
      finalScore = Math.max(0, Math.min(100, telemetry.baselineScore + delta));
    }

    if (body.includeTts) {
      probeAudioDataUrl = await callGeminiProbeTts(geminiKey, followUpProbe);
    }
  }

  let verdict = telemetry.verdict;
  if (finalScore < 55) verdict = 'STRONG_NO_HIRE';
  else if (finalScore < 73) verdict = 'LEAN_NO_HIRE';
  else if (finalScore < 85) verdict = 'LEAN_HIRE';
  else verdict = 'STRONG_HIRE';

  try {
    const prefix = internalTraffic ? 'roledrill-drills/internal' : 'roledrill-drills/external';
    await savePrivateRecord(prefix, {
      rubricId: rubric.id,
      turn,
      score: finalScore,
      verdict,
      evaluatorMode,
      passActive: passCheck.valid,
      wordCount: telemetry.wordCount,
      internal: internalTraffic,
    });
  } catch {
    // Telemetry persistence must never interrupt drill evaluation responses
  }

  return NextResponse.json({
    ok: true,
    internalTraffic,
    passActive: passCheck.valid,
    evaluatorMode,
    rubricId: rubric.id,
    rubricLabel: rubric.shortLabel,
    turn,
    score: finalScore,
    verdict,
    telemetry,
    critiqueBullets,
    followUpProbe,
    rewrittenAnswer,
    probeAudioDataUrl,
  });
}
