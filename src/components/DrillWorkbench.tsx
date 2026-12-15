'use client';

import Link from 'next/link';
import Script from 'next/script';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Check, Download, Keyboard, Mail, Mic, Play, RotateCcw, Share2, ShieldCheck, Square, Volume2 } from 'lucide-react';
import { captureEvent } from '@/lib/posthog';
import { BEHAVIORAL_RUBRICS, buildDeterministicEvaluation, getRubricById, type BehavioralRubric } from '@/lib/rubrics';
import { SITE_CONFIG } from '@/lib/site';
import { analyzeInterviewTranscript, type TranscriptAnalysis } from '@/lib/telemetry';

interface EvaluationResponse {
  score: number;
  verdict: TranscriptAnalysis['verdict'];
  telemetry: TranscriptAnalysis;
  critiqueBullets: string[];
  followUpProbe: string;
  rewrittenAnswer: string;
  evaluatorMode: 'gemini' | 'deterministic_fallback';
  probeAudioDataUrl: string | null;
}

interface SpeechRecLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }>> & { [idx: number]: { isFinal?: boolean } } }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecLike;
    webkitSpeechRecognition?: new () => SpeechRecLike;
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          action: string;
          theme?: 'dark' | 'light' | 'auto';
          callback: (token: string) => void;
          'expired-callback'?: () => void;
          'error-callback'?: () => void;
        },
      ) => string;
      reset: (widgetId: string) => void;
      remove?: (widgetId: string) => void;
    };
    Paddle?: {
      Initialize?: (opts: {
        token: string;
        eventCallback?: (evt: {
          name?: string;
          data?: { transaction_id?: string; customer?: { email?: string } };
        }) => void;
      }) => void;
      Checkout?: {
        open: (opts: {
          items: Array<{ priceId: string; quantity: number }>;
          customData?: Record<string, string>;
        }) => void;
      };
    };
  }
}

const VERDICT_LABEL: Record<TranscriptAnalysis['verdict'], string> = {
  STRONG_NO_HIRE: 'STRONG NO HIRE',
  LEAN_NO_HIRE: 'LEAN NO HIRE',
  LEAN_HIRE: 'LEAN HIRE',
  STRONG_HIRE: 'STRONG HIRE',
};

export default function DrillWorkbench({ initialRubricId }: { initialRubricId?: string }) {
  const [rubricId, setRubricId] = useState<BehavioralRubric['id']>(getRubricById(initialRubricId).id);
  const rubric = useMemo(() => getRubricById(rubricId), [rubricId]);

  const [transcript, setTranscript] = useState(rubric.weakSample.transcript);
  const [durationSeconds, setDurationSeconds] = useState(rubric.weakSample.durationSeconds);
  const [pauseGapsMs, setPauseGapsMs] = useState<number[]>(rubric.weakSample.pauseGapsMs);
  const [turn, setTurn] = useState<1 | 2>(1);
  const [audioPlaybackEnabled, setAudioPlaybackEnabled] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [captureRouteLabel, setCaptureRouteLabel] = useState('Detecting browser mic route...');
  const [statusMessage, setStatusMessage] = useState('Ready: speak live or run a 1-click Bar-Raiser simulation.');
  const [evaluating, setEvaluating] = useState(false);
  const [evalResult, setEvalResult] = useState<EvaluationResponse | null>(null);
  const [paywallPrompt, setPaywallPrompt] = useState<string | null>(null);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [passToken, setPassToken] = useState('');
  const [passPlan, setPassPlan] = useState<string | null>(null);
  const [passExpiresAt, setPassExpiresAt] = useState<string | null>(null);
  const [freeDrillsUsed, setFreeDrillsUsed] = useState(0);
  const [showPassInput, setShowPassInput] = useState(false);
  const [manualPassCode, setManualPassCode] = useState('');
  const [passNotice, setPassNotice] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const [affiliateRef, setAffiliateRef] = useState<string | null>(null);
  const [leadEmail, setLeadEmail] = useState('');
  const [leadSaving, setLeadSaving] = useState(false);
  const [leadNotice, setLeadNotice] = useState<{ ok: boolean; msg: string } | null>(null);
  const [honeypot, setHoneypot] = useState('');

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const passTokenRef = useRef('');
  passTokenRef.current = passToken;
  const paddleInitializedRef = useRef(false);

  const turnstileRef = useRef<HTMLDivElement | null>(null);
  const turnstileWidgetIdRef = useRef<string | null>(null);
  const turnstileTokenRef = useRef('');
  turnstileTokenRef.current = turnstileToken;

  const recRef = useRef<SpeechRecLike | null>(null);
  const fatalSpeechErrorRef = useRef(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number>(0);
  const isRecordingRef = useRef(false);
  const startedAtRef = useRef<number>(0);
  const silenceStartRef = useRef<number | null>(null);
  const pausesRef = useRef<number[]>([]);

  useEffect(() => {
    try {
      const savedUsed = Number(localStorage.getItem('roledrill_free_drills_used') || '0');
      if (Number.isFinite(savedUsed) && savedUsed > 0) setFreeDrillsUsed(savedUsed);

      const urlParams = new URLSearchParams(window.location.search);
      const rawRef = (urlParams.get('ref') || urlParams.get('via') || '').trim().toLowerCase();
      if (/^[a-z0-9_-]{1,40}$/.test(rawRef)) {
        localStorage.setItem('roledrill_affiliate_ref', rawRef);
        localStorage.setItem('roledrill_affiliate_ref_exp', String(Date.now() + 30 * 86400_000));
        setAffiliateRef(rawRef);
      } else {
        const storedRef = (localStorage.getItem('roledrill_affiliate_ref') || '').trim().toLowerCase();
        const storedExp = Number(localStorage.getItem('roledrill_affiliate_ref_exp') || '0');
        if (/^[a-z0-9_-]{1,40}$/.test(storedRef) && storedExp > Date.now()) {
          setAffiliateRef(storedRef);
        } else if (storedRef || storedExp) {
          localStorage.removeItem('roledrill_affiliate_ref');
          localStorage.removeItem('roledrill_affiliate_ref_exp');
        }
      }
      const savedPass = localStorage.getItem('roledrill_pass_token') || '';
      if (savedPass.startsWith('rdp_')) {
        void fetch('/api/pass/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ passToken: savedPass }),
        })
          .then(async (r) => {
            if (!r.ok) {
              localStorage.removeItem('roledrill_pass_token');
              return;
            }
            const d = (await r.json()) as { ok?: boolean; plan?: string; expiresAt?: string };
            if (d.ok) {
              setPassToken(savedPass);
              setPassPlan(d.plan || 'sprint_30d');
              setPassExpiresAt(d.expiresAt || null);
            }
          })
          .catch(() => {});
      }
    } catch {
      // ignore storage errors
    }

    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const isIosOrWebView = /iPhone|iPad|iPod|FBAN|FBAV|Instagram|TikTok|BytedanceWebview|Musical_ly/i.test(ua);
    const hasSpeechRec = typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
    if (isIosOrWebView) {
      setCaptureRouteLabel('iOS / In-App WebView Mode: MediaRecorder capture (avoids WebKit audio conflict)');
    } else if (hasSpeechRec) {
      setCaptureRouteLabel('Desktop/Android Mode: Native Web Speech ($0/min) + Web Audio RMS Silence + MediaRecorder');
    } else {
      setCaptureRouteLabel('MediaRecorder / Transcript Fallback Ready');
    }
  }, []);

  const liveTelemetry = useMemo(
    () => analyzeInterviewTranscript({ transcript, durationSeconds, pauseGapsMs }),
    [transcript, durationSeconds, pauseGapsMs],
  );

  const displayScore = evalResult?.score ?? liveTelemetry.baselineScore;
  const displayVerdict = evalResult?.verdict ?? liveTelemetry.verdict;
  const isHire = displayScore >= 73;

  const roastCardParams = useMemo(() => {
    const flags = evalResult?.critiqueBullets ?? liveTelemetry.deterministicFlags;
    const qp = new URLSearchParams({
      format: 'vertical',
      score: String(displayScore),
      verdict: displayVerdict,
      role: rubric.shortLabel,
      flag1: String(flags[0] || 'Ownership & impact telemetry logged'),
      flag2: String(flags[1] || `Pace ${liveTelemetry.wpm} WPM • ${liveTelemetry.fillerRatePerMin}/min fillers`),
      rewrite: evalResult?.rewrittenAnswer || rubric.strongRewriteTemplate,
    });
    return `/api/roast-card?${qp.toString()}`;
  }, [displayScore, displayVerdict, rubric, evalResult, liveTelemetry]);

  function renderTurnstileWidget() {
    if (!SITE_CONFIG.turnstileSiteKey) return;
    if (!turnstileRef.current || turnstileWidgetIdRef.current !== null || !window.turnstile) return;
    turnstileWidgetIdRef.current = window.turnstile.render(turnstileRef.current, {
      sitekey: SITE_CONFIG.turnstileSiteKey,
      action: 'roledrill_eval',
      theme: 'dark',
      callback: (tok) => setTurnstileToken(tok),
      'expired-callback': () => setTurnstileToken(''),
      'error-callback': () => setTurnstileToken(''),
    });
  }

  useEffect(() => {
    renderTurnstileWidget();
    return () => {
      if (turnstileWidgetIdRef.current !== null && window.turnstile?.remove) {
        window.turnstile.remove(turnstileWidgetIdRef.current);
        turnstileWidgetIdRef.current = null;
      }
    };
  }, []);

  async function runEvaluate(
    nextTranscript: string,
    nextDuration: number,
    nextPauses: number[],
    nextTurn: 1 | 2,
    verifiedTicket?: string,
  ) {
    if (!nextTranscript.trim()) return;
    const activePass = passTokenRef.current;
    const isSampleText =
      nextTranscript.trim() === rubric.weakSample.transcript.trim() ||
      nextTranscript.trim() === rubric.strongSample.transcript.trim();

    if (isSampleText && !activePass) {
      const telemetry = analyzeInterviewTranscript({
        transcript: nextTranscript,
        durationSeconds: nextDuration,
        pauseGapsMs: nextPauses,
      });
      const sampleEval = buildDeterministicEvaluation(rubric, telemetry, nextTurn);
      setPaywallPrompt(null);
      setEvalResult({
        score: telemetry.baselineScore,
        verdict: telemetry.verdict,
        telemetry,
        critiqueBullets: sampleEval.critiqueBullets,
        followUpProbe: sampleEval.followUpProbe,
        rewrittenAnswer: sampleEval.rewrittenAnswer,
        evaluatorMode: 'deterministic_fallback',
        probeAudioDataUrl: null,
      });
      captureEvent('roledrill_sample_previewed', {
        rubricId: rubric.id,
        score: telemetry.baselineScore,
        verdict: telemetry.verdict,
      });
      void fetch('/api/telemetry/sample', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'sample',
          rubricId: rubric.id,
          score: telemetry.baselineScore,
          verdict: telemetry.verdict,
        }),
      }).catch(() => {});
      setStatusMessage(
        'Instant demo scored (your 1/1 free personal round is still untouched). Tap "Start Live Mic Drill" or "Type / Paste My Story" above to score YOUR real story.',
      );
      return;
    }

    if (!activePass && rubric.tier === 'sprint') {
      const msg = `The ${rubric.shortLabel} rubric requires the $39 30-Day Sprint Pass (120 mins across all 8 L5/L6/Staff/EM rounds, zero auto-renewal).`;
      setPaywallPrompt(msg);
      setStatusMessage(msg);
      return;
    }
    if (!activePass && freeDrillsUsed >= 1 && !verifiedTicket) {
      const msg =
        'Your 1/1 free adaptive Gemini Bar-Raiser round is complete. Unlock the $39 30-Day Sprint Pass for 120 mins across all 8 rubrics.';
      setPaywallPrompt(msg);
      setStatusMessage(msg);
      return;
    }
    const activeToken = turnstileTokenRef.current;
    if (SITE_CONFIG.turnstileSiteKey && !activeToken && !verifiedTicket) {
      const telemetry = analyzeInterviewTranscript({
        transcript: nextTranscript,
        durationSeconds: nextDuration,
        pauseGapsMs: nextPauses,
      });
      const instantEval = buildDeterministicEvaluation(rubric, telemetry, nextTurn);
      setPaywallPrompt(null);
      setEvalResult({
        score: telemetry.baselineScore,
        verdict: telemetry.verdict,
        telemetry,
        critiqueBullets: instantEval.critiqueBullets,
        followUpProbe: instantEval.followUpProbe,
        rewrittenAnswer: instantEval.rewrittenAnswer,
        evaluatorMode: 'deterministic_fallback',
        probeAudioDataUrl: null,
      });
      captureEvent('roledrill_deterministic_instant', {
        rubricId: rubric.id,
        turn: nextTurn,
        score: telemetry.baselineScore,
        verdict: telemetry.verdict,
      });
      void fetch('/api/telemetry/sample', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'deterministic_instant',
          rubricId: rubric.id,
          score: telemetry.baselineScore,
          verdict: telemetry.verdict,
        }),
      }).catch(() => {});
      setStatusMessage(
        'Instant Bar-Raiser score ready below (your 1/1 free Gemini voice probe is still available once Cloudflare Turnstile finishes verifying).',
      );
      return;
    }
    setEvaluating(true);
    try {
      const res = await fetch('/api/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transcript: nextTranscript,
          durationSeconds: nextDuration,
          pauseGapsMs: nextPauses,
          rubricId: rubric.id,
          turn: nextTurn,
          previousProbe: nextTurn >= 2 ? evalResult?.followUpProbe : undefined,
          turnstileToken: activeToken || undefined,
          verifiedTicket,
          passToken: activePass || undefined,
          includeTts: audioPlaybackEnabled,
        }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setStatusMessage(err.error || 'Evaluation check failed.');
        return;
      }
      const data = (await res.json()) as EvaluationResponse;
      setEvalResult(data);
      setPaywallPrompt(null);
      if (!activePass) {
        const nextCount = freeDrillsUsed + 1;
        setFreeDrillsUsed(nextCount);
        try {
          localStorage.setItem('roledrill_free_drills_used', String(nextCount));
        } catch {
          // ignore
        }
      }
      captureEvent('roledrill_drill_scored', {
        rubricId: rubric.id,
        turn: nextTurn,
        score: data.score,
        verdict: data.verdict,
        evaluatorMode: data.evaluatorMode,
        wordCount: data.telemetry.wordCount,
        fillerRatePerMin: data.telemetry.fillerRatePerMin,
      });
      setStatusMessage(
        data.evaluatorMode === 'gemini'
          ? 'Bar-Raiser Gemini 2.5 Flash evaluation complete.'
          : 'Deterministic Bar-Raiser telemetry evaluation complete.',
      );

      if (audioPlaybackEnabled) {
        if (data.probeAudioDataUrl) {
          const audio = new Audio(data.probeAudioDataUrl);
          audio.play().catch(() => {});
        } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(data.followUpProbe);
          utter.rate = 1.05;
          window.speechSynthesis.speak(utter);
        }
      }
    } catch {
      setStatusMessage('Network error during evaluation.');
    } finally {
      setEvaluating(false);
      if (!verifiedTicket && turnstileWidgetIdRef.current !== null && window.turnstile) {
        window.turnstile.reset(turnstileWidgetIdRef.current);
        setTurnstileToken('');
      }
    }
  }

  function handleSelectRubric(nextId: BehavioralRubric['id']) {
    const next = getRubricById(nextId);
    setRubricId(nextId);
    setTurn(1);
    setEvalResult(null);
    setPaywallPrompt(null);
    setTranscript(next.weakSample.transcript);
    setDurationSeconds(next.weakSample.durationSeconds);
    setPauseGapsMs(next.weakSample.pauseGapsMs);
    if (next.tier === 'free' || Boolean(passTokenRef.current)) {
      setStatusMessage(
        `Previewing ${next.shortLabel} telemetry (free round preserved). Tap "Start Live Mic Drill" or "Type / Paste My Story" below to score your own answer.`,
      );
    } else {
      setStatusMessage(
        `Previewing ${next.shortLabel} telemetry (PRO rubric — $39 Sprint Pass unlocks adaptive Bar-Raiser drills).`,
      );
    }
  }

  function tickSilenceMonitor() {
    const analyser = analyserRef.current;
    if (!isRecordingRef.current || !analyser) return;
    const buf = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(buf);
    let sumSq = 0;
    for (let i = 0; i < buf.length; i++) sumSq += buf[i] * buf[i];
    const rms = Math.sqrt(sumSq / buf.length);
    const now = performance.now();
    if (rms < 0.015) {
      if (silenceStartRef.current === null) silenceStartRef.current = now;
    } else if (silenceStartRef.current !== null) {
      const gap = Math.round(now - silenceStartRef.current);
      if (gap >= 500) {
        pausesRef.current = [...pausesRef.current, gap];
        setPauseGapsMs(pausesRef.current);
      }
      silenceStartRef.current = null;
    }
    rafRef.current = requestAnimationFrame(tickSilenceMonitor);
  }

  async function startRecording(nextTurn: 1 | 2) {
    setTurn(nextTurn);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      setStatusMessage(
        `Microphone access unavailable (${err instanceof Error ? err.message : 'denied'}). Use Simulate or edit text directly.`,
      );
      return;
    }

    streamRef.current = stream;
    isRecordingRef.current = true;
    fatalSpeechErrorRef.current = false;
    setIsRecording(true);
    startedAtRef.current = Date.now();
    silenceStartRef.current = null;
    pausesRef.current = [];
    chunksRef.current = [];
    setPauseGapsMs([]);
    setTranscript('');

    const ua = navigator.userAgent;
    const isIosOrWebView = /iPhone|iPad|iPod|FBAN|FBAV|Instagram|TikTok|BytedanceWebview|Musical_ly/i.test(ua);
    captureEvent('roledrill_recording_started', {
      rubricId: rubric.id,
      turn: nextTurn,
      isIosOrWebView,
    });

    const AudioContextCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextCtor) {
      const ctx = new AudioContextCtor();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);
      analyserRef.current = analyser;
      tickSilenceMonitor();
    }

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (typeof MediaRecorder !== 'undefined') {
      const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const elapsedSec = Math.max(5, Math.round((Date.now() - startedAtRef.current) / 1000));
        setDurationSeconds(elapsedSec);
        if (isIosOrWebView || fatalSpeechErrorRef.current) {
          setStatusMessage('Transcribing mobile audio recording...');
          const fd = new FormData();
          fd.append('audio', blob, 'drill.webm');
          if (turnstileTokenRef.current) fd.append('turnstileToken', turnstileTokenRef.current);
          try {
            const trRes = await fetch('/api/transcribe', { method: 'POST', body: fd });
            const trData = (await trRes.json()) as {
              ok?: boolean;
              transcript?: string;
              verifiedTicket?: string;
              error?: string;
            };
            if (trRes.ok && trData.transcript) {
              captureEvent('roledrill_stt_succeeded', {
                rubricId: rubric.id,
                turn: nextTurn,
                isIosOrWebView,
                chars: trData.transcript.length,
              });
              setTranscript(trData.transcript);
              await runEvaluate(trData.transcript, elapsedSec, pausesRef.current, nextTurn, trData.verifiedTicket);
            } else {
              captureEvent('roledrill_stt_failed', {
                rubricId: rubric.id,
                turn: nextTurn,
                isIosOrWebView,
                status: trRes.status,
                reason: trData.error || 'empty_transcript',
              });
              setStatusMessage(trData.error || 'Mobile transcription unconfigured; paste text to score.');
            }
          } catch {
            captureEvent('roledrill_stt_failed', {
              rubricId: rubric.id,
              turn: nextTurn,
              isIosOrWebView,
              status: 0,
              reason: 'network_error',
            });
            setStatusMessage('Failed uploading audio; paste text directly to score.');
          } finally {
            if (turnstileWidgetIdRef.current !== null && window.turnstile) {
              window.turnstile.reset(turnstileWidgetIdRef.current);
              setTurnstileToken('');
            }
          }
        }
      };
      recorder.start(500);
    }

    // Route iOS & WKWebView ONLY through MediaRecorder; run Web Speech on Desktop/Android only
    if (SpeechRec && !isIosOrWebView) {
      const rec = new SpeechRec();
      recRef.current = rec;
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-US';
      let finalized = '';

      rec.onresult = (e) => {
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const piece = e.results[i][0].transcript;
          if (e.results[i].isFinal) finalized += piece + ' ';
          else interim += piece;
        }
        const combined = (finalized + interim).trim();
        setTranscript(combined);
        setDurationSeconds(Math.max(5, Math.round((Date.now() - startedAtRef.current) / 1000)));
      };

      rec.onerror = (ev) => {
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed' || ev.error === 'audio-capture') {
          fatalSpeechErrorRef.current = true;
          setStatusMessage(`SpeechRecognition halted (${ev.error}); continuing with MediaRecorder.`);
        }
      };

      rec.onend = () => {
        if (isRecordingRef.current && !fatalSpeechErrorRef.current) {
          try {
            rec.start();
          } catch {
            // Safe ignore on stop transition
          }
        }
      };
      rec.start();
    }

    setStatusMessage(
      isIosOrWebView
        ? 'Recording audio via MediaRecorder + RMS silence tracker...'
        : 'Listening live + measuring RMS acoustic pauses...',
    );
  }

  function stopRecording() {
    isRecordingRef.current = false;
    setIsRecording(false);
    cancelAnimationFrame(rafRef.current);
    if (silenceStartRef.current !== null) {
      const tail = Math.round(performance.now() - silenceStartRef.current);
      if (tail >= 500) {
        pausesRef.current = [...pausesRef.current, tail];
        setPauseGapsMs(pausesRef.current);
      }
      silenceStartRef.current = null;
    }
    try {
      recRef.current?.stop();
    } catch {
      // ignore
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    audioCtxRef.current?.close().catch(() => {});

    const elapsed = Math.max(5, Math.round((Date.now() - startedAtRef.current) / 1000));
    setDurationSeconds(elapsed);
    if (transcript.trim()) {
      void runEvaluate(transcript, elapsed, pausesRef.current, turn);
    }
  }

  async function handleVerifyPassCode() {
    const clean = manualPassCode.trim();
    if (!clean) return;
    setPassNotice('Verifying Sprint Pass code...');
    try {
      const res = await fetch('/api/pass/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passToken: clean }),
      });
      const data = (await res.json()) as { ok?: boolean; plan?: string; expiresAt?: string; error?: string };
      if (!res.ok || !data.ok) {
        setPassNotice(data.error || 'Invalid or expired pass code.');
        return;
      }
      setPassToken(clean);
      setPaywallPrompt(null);
      setPassPlan(data.plan || 'sprint_30d');
      setPassExpiresAt(data.expiresAt || null);
      try {
        localStorage.setItem('roledrill_pass_token', clean);
      } catch {
        // ignore
      }
      setPassNotice('Sprint Pass unlocked! All 8 rubrics and adaptive voice drills are active.');
      captureEvent('roledrill_pass_unlocked', { plan: data.plan || 'sprint_30d', source: 'code_restore' });
    } catch {
      setPassNotice('Failed verifying pass code.');
    }
  }

  function handleCheckout(priceId: string, label: string) {
    const paddleReady = Boolean(SITE_CONFIG.paddle.clientToken && priceId && window.Paddle?.Initialize && window.Paddle?.Checkout);
    captureEvent('roledrill_checkout_clicked', {
      label,
      priceIdConfigured: Boolean(priceId),
      paddleReady,
      affiliateRef: affiliateRef || undefined,
    });
    if (paddleReady && window.Paddle?.Initialize && window.Paddle?.Checkout) {
      if (!paddleInitializedRef.current) {
        window.Paddle.Initialize({
          token: SITE_CONFIG.paddle.clientToken,
          eventCallback: (evt) => {
            if (evt?.name === 'checkout.completed' && evt?.data?.transaction_id) {
              const txId = evt.data.transaction_id;
              setCheckoutNotice('Payment received! Issuing your 30-day Sprint Pass...');
              void fetch('/api/pass/claim', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ transactionId: txId, email: evt.data?.customer?.email }),
              })
                .then(async (r) => {
                  const claim = (await r.json()) as {
                    ok?: boolean;
                    passToken?: string;
                    plan?: string;
                    expiresAt?: string;
                    error?: string;
                  };
                  if (r.ok && claim.ok && claim.passToken) {
                    setPassToken(claim.passToken);
                    setPaywallPrompt(null);
                    setPassPlan(claim.plan || 'sprint_30d');
                    setPassExpiresAt(claim.expiresAt || null);
                    try {
                      localStorage.setItem('roledrill_pass_token', claim.passToken);
                    } catch {
                      // ignore
                    }
                    setCheckoutNotice(
                      `Sprint Pass active! Save your Recovery Code in case you switch devices: ${claim.passToken}`,
                    );
                    captureEvent('roledrill_pass_unlocked', {
                      plan: claim.plan || 'sprint_30d',
                      source: 'paddle_checkout',
                      affiliateRef: affiliateRef || undefined,
                    });
                  } else {
                    setCheckoutNotice(
                      claim.error || `Payment completed (${txId}). Email ${SITE_CONFIG.supportEmail} if unlock delayed.`,
                    );
                  }
                })
                .catch(() => {
                  setCheckoutNotice(`Payment completed (${txId}). Email ${SITE_CONFIG.supportEmail} for pass recovery.`);
                });
            } else if (evt?.name === 'checkout.error') {
              setCheckoutNotice(
                `Could not open Paddle checkout overlay (check pop-up/ad blockers). Email ${SITE_CONFIG.supportEmail} for an instant direct Paddle payment link.`,
              );
            }
          },
        });
        paddleInitializedRef.current = true;
      }
      window.Paddle.Checkout.open({
        items: [{ priceId, quantity: 1 }],
        customData: {
          plan: label,
          ...(affiliateRef ? { affiliateRef } : {}),
        },
      });
      return;
    }
    setCheckoutNotice(
      `Paddle checkout for ${label} is finalizing setup. Email ${SITE_CONFIG.supportEmail} for an immediate direct Paddle invoice link.`,
    );
  }

  async function handleLeadSubmit(e: FormEvent) {
    e.preventDefault();
    setLeadSaving(true);
    setLeadNotice(null);
    try {
      const res = await fetch('/api/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: leadEmail,
          rubricId: rubric.id,
          score: displayScore,
          verdict: displayVerdict,
          rewrittenAnswer: evalResult?.rewrittenAnswer || rubric.strongRewriteTemplate,
          affiliateRef: affiliateRef || undefined,
          source: 'verdict_card',
          companyWebsite: honeypot,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok || !json.ok) {
        setLeadNotice({ ok: false, msg: json.error || 'Please enter a valid email address.' });
      } else {
        setLeadNotice({
          ok: true,
          msg:
            json.message ||
            `Saved! We will send your 89/100 rewrite + 6-question prep checklist from ${SITE_CONFIG.supportEmail}.`,
        });
        captureEvent('roledrill_lead_submitted', {
          rubricId: rubric.id,
          score: displayScore,
          affiliateRef: affiliateRef || undefined,
        });
        setLeadEmail('');
      }
    } catch {
      setLeadNotice({ ok: false, msg: `Network error saving request. Email ${SITE_CONFIG.supportEmail}.` });
    } finally {
      setLeadSaving(false);
    }
  }

  async function handleShareScore() {
    const shareText = `RoleDrill Bar-Raiser Verdict: ${displayScore}/100 (${VERDICT_LABEL[displayVerdict]}) on ${rubric.shortLabel} — test your behavioral answer free: https://roledrill.vespori.com/mock/${rubric.id}`;
    const shareUrl = `https://roledrill.vespori.com/mock/${rubric.id}`;
    captureEvent('roledrill_roast_card_shared', {
      rubricId: rubric.id,
      score: displayScore,
      verdict: displayVerdict,
    });
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: `RoleDrill Verdict: ${displayScore}/100 (${VERDICT_LABEL[displayVerdict]})`,
          text: shareText,
          url: shareUrl,
        });
        setShareCopied(true);
        setTimeout(() => setShareCopied(false), 2500);
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
        setShareCopied(true);
        setTimeout(() => setShareCopied(false), 2500);
      }
    } catch {
      // User dismissed share sheet cleanly
    }
  }

  return (
    <div className="space-y-10">
      {SITE_CONFIG.turnstileSiteKey ? (
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
          strategy="afterInteractive"
          onReady={renderTurnstileWidget}
        />
      ) : null}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0f172a]/90 p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 rounded-full bg-cyan-500/10 border border-cyan-500/30 px-3 py-1 text-xs font-medium text-cyan-300">
              <ShieldCheck className="w-3.5 h-3.5" />
              {captureRouteLabel}
            </span>
            <button
              type="button"
              onClick={() => setAudioPlaybackEnabled((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                audioPlaybackEnabled
                  ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-700 bg-slate-900 text-slate-400'
              }`}
            >
              <Volume2 className="w-3.5 h-3.5" />
              {audioPlaybackEnabled ? 'Voice Probe ON' : 'Voice Probe Muted'}
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {BEHAVIORAL_RUBRICS.map((item) => {
              const locked = item.tier === 'sprint' && !passToken;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectRubric(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    item.id === rubric.id
                      ? 'bg-cyan-400 text-slate-950'
                      : 'bg-slate-900 text-slate-300 border border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <span>{item.shortLabel}</span>
                  {locked ? (
                    <span
                      className={`rounded px-1 py-0.5 text-[9px] font-bold uppercase ${
                        item.id === rubric.id ? 'bg-slate-950/20 text-slate-950' : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      PRO
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
              {rubric.companyContext} • Turn {turn}
            </div>
            <p className="mt-1.5 text-sm sm:text-base font-medium text-slate-100 leading-relaxed">
              {turn === 2 && evalResult?.followUpProbe ? evalResult.followUpProbe : rubric.promptQuestion}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {!isRecording ? (
              <button
                type="button"
                onClick={() => void startRecording(turn)}
                className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold px-4 py-2.5 text-sm transition"
              >
                <Mic className="w-4 h-4" />
                {turn === 2 ? 'Answer Interruption (Live Mic)' : 'Start Live Mic Drill'}
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex items-center gap-2 rounded-xl bg-red-500 hover:bg-red-400 text-white font-semibold px-4 py-2.5 text-sm transition"
              >
                <Square className="w-4 h-4" />
                Stop & Score Answer
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setTurn(1);
                setEvalResult(null);
                setTranscript('');
                setDurationSeconds(45);
                setPauseGapsMs([]);
                setStatusMessage('Silent mobile mode ready: paste or type 4–6 sentences from your real story below, then tap "Score My Answer".');
                textareaRef.current?.focus();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/50 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-200 font-semibold px-3.5 py-2.5 text-xs sm:text-sm transition"
            >
              <Keyboard className="w-3.5 h-3.5" />
              Type / Paste My Story
            </button>

            <button
              type="button"
              onClick={() => {
                setTurn(1);
                setEvalResult(null);
                setTranscript(rubric.weakSample.transcript);
                setDurationSeconds(rubric.weakSample.durationSeconds);
                setPauseGapsMs(rubric.weakSample.pauseGapsMs);
                setStatusMessage(
                  'Weak 44/100 sample loaded (free round preserved). Speak live or paste YOUR real story below to run the adaptive Bar-Raiser.',
                );
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-medium px-3.5 py-2.5 text-xs sm:text-sm transition"
            >
              <Play className="w-3.5 h-3.5" />
              Simulate Weak Answer
            </button>

            <button
              type="button"
              onClick={() => {
                setTurn(1);
                setEvalResult(null);
                setTranscript(rubric.strongSample.transcript);
                setDurationSeconds(rubric.strongSample.durationSeconds);
                setPauseGapsMs(rubric.strongSample.pauseGapsMs);
                setStatusMessage(
                  'Strong 89/100 sample loaded (free round preserved). Speak live or paste YOUR real story below to compare against this bar.',
                );
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 font-medium px-3.5 py-2.5 text-xs sm:text-sm transition"
            >
              <Play className="w-3.5 h-3.5" />
              Simulate Strong 89/100
            </button>
          </div>

          <p className="text-xs text-slate-400">{statusMessage}</p>

          <textarea
            ref={textareaRef}
            value={transcript}
            onChange={(e) => {
              const nextVal = e.target.value;
              setTranscript(nextVal);
              if (!isRecordingRef.current) {
                const wc = nextVal.trim().split(/\s+/).filter(Boolean).length;
                if (wc > 0) setDurationSeconds(Math.max(15, Math.round(wc / 2.2)));
              }
            }}
            rows={5}
            aria-label="Interview answer transcript"
            className="w-full rounded-xl border border-slate-800 bg-slate-950 p-3.5 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
            placeholder="Speak into mic or paste an interview answer to evaluate..."
          />

          {paywallPrompt && !passToken ? (
            <div className="rounded-xl border border-cyan-400/50 bg-cyan-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-medium text-cyan-100 leading-relaxed">{paywallPrompt}</p>
                <p className="text-[11px] text-cyan-300/80">
                  120 mins &bull; Zero auto-renewal &bull; 14-day 100% refund via Paddle
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCheckout(SITE_CONFIG.paddle.sprintPriceId, '$39 30-Day Sprint Pass')}
                className="shrink-0 rounded-xl bg-cyan-400 hover:bg-cyan-300 px-4 py-2 text-xs font-bold text-slate-950 transition"
              >
                Unlock All 8 Rubrics — $39
              </button>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={evaluating || !transcript.trim()}
                onClick={() => void runEvaluate(transcript, durationSeconds, pauseGapsMs, turn)}
                className="rounded-xl bg-slate-100 hover:bg-white disabled:opacity-40 text-slate-950 font-semibold px-4 py-2 text-xs sm:text-sm transition"
              >
                {evaluating ? 'Scoring Answer...' : passToken ? 'Score My Answer' : 'Score My Answer (Free)'}
              </button>
              {SITE_CONFIG.turnstileSiteKey &&
              !turnstileToken &&
              transcript.trim() !== rubric.weakSample.transcript.trim() &&
              transcript.trim() !== rubric.strongSample.transcript.trim() ? (
                <span className="text-[11px] text-amber-300">Verifying browser security check below...</span>
              ) : null}
            </div>
            <div className="text-xs text-slate-400 font-mono">
              Duration: {durationSeconds}s • Words: {liveTelemetry.wordCount}
            </div>
          </div>

          {SITE_CONFIG.turnstileSiteKey ? <div ref={turnstileRef} className="min-h-[65px]" /> : null}

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <MetricTile label="Pace (WPM)" value={String(liveTelemetry.wpm)} sub={liveTelemetry.pacingBand} />
            <MetricTile label="Fillers / min" value={liveTelemetry.fillerRatePerMin.toFixed(1)} sub={`${liveTelemetry.fillerCount} total`} />
            <MetricTile
              label='"I" vs "We"'
              value={`${liveTelemetry.iCount} / ${liveTelemetry.weCount}`}
              sub={`${Math.round(liveTelemetry.ownershipRatio * 100)}% I-ownership`}
            />
            <MetricTile label="Metrics Cited" value={String(liveTelemetry.quantifiedMetricsCount)} sub="$, %, ms, scale" />
            <MetricTile label="Backstory %" value={`${Math.round(liveTelemetry.backstoryPct * 100)}%`} sub="Target <= 30%" />
            <MetricTile label="Max RMS Pause" value={`${(liveTelemetry.longestPauseMs / 1000).toFixed(1)}s`} sub="Web Audio RMS" />
          </div>
        </div>

        {/* Shareable 9:16 Bar-Raiser Verdict Card */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-3xl border border-slate-700 bg-gradient-to-b from-[#0b1120] via-[#090d16] to-[#160a10] p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold tracking-widest uppercase text-cyan-400">
                RoleDrill Bar-Raiser Verdict
              </span>
              <span className="text-xs text-slate-400">{rubric.shortLabel}</span>
            </div>

            <div
              className={`rounded-2xl border p-4 flex items-center justify-between ${
                isHire
                  ? 'border-emerald-500/40 bg-emerald-500/10'
                  : 'border-red-500/40 bg-red-500/10'
              }`}
            >
              <span className={`text-lg font-extrabold ${isHire ? 'text-emerald-300' : 'text-red-300'}`}>
                {VERDICT_LABEL[displayVerdict]}
              </span>
              <span className="text-3xl font-extrabold font-mono text-white">{displayScore}/100</span>
            </div>

            <div className="space-y-2.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Bar-Raiser Critique
              </div>
              {(evalResult?.critiqueBullets ?? liveTelemetry.deterministicFlags).slice(0, 4).map((item, idx) => (
                <div
                  key={idx}
                  className={`rounded-lg border-l-4 bg-slate-900/90 px-3 py-2 text-xs leading-relaxed ${
                    isHire ? 'border-emerald-400 text-emerald-100' : 'border-red-500 text-slate-200'
                  }`}
                >
                  {item}
                </div>
              ))}
              {(evalResult?.critiqueBullets?.length ?? 0) === 0 && liveTelemetry.deterministicFlags.length === 0 && (
                <div className="rounded-lg border-l-4 border-emerald-400 bg-slate-900/90 px-3 py-2 text-xs text-emerald-100">
                  Zero telemetry red flags detected: strong ownership, concrete scale metrics, clean cadence.
                </div>
              )}
            </div>

            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                Interrupting Bar-Raiser Follow-Up
              </div>
              <p className="text-xs text-amber-100 leading-relaxed">
                {evalResult?.followUpProbe ||
                  'Run Score or Simulate above to trigger an un-sycophantic follow-up interruption probe.'}
              </p>
              <button
                type="button"
                onClick={() => void startRecording(2)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400/20 border border-amber-400/40 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-400/30"
              >
                <RotateCcw className="w-3 h-3" />
                Answer Interruption (Turn 2)
              </button>
            </div>

            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                89/100 Bar-Raiser Rewrite
              </div>
              <p className="text-xs text-emerald-50 leading-relaxed">
                {evalResult?.rewrittenAnswer || rubric.strongRewriteTemplate}
              </p>
            </div>

            {!passToken && evalResult ? (
              <div className="rounded-xl border border-cyan-400/45 bg-cyan-500/10 p-3.5 flex flex-col gap-2.5">
                <p className="text-xs text-cyan-100 leading-relaxed">
                  Want 120 mins across all 8 L5/L6/Staff/EM rubrics with live voice interruptions?
                </p>
                <button
                  type="button"
                  onClick={() => handleCheckout(SITE_CONFIG.paddle.sprintPriceId, '$39 30-Day Sprint Pass')}
                  className="w-full rounded-lg bg-cyan-400 hover:bg-cyan-300 py-2 text-xs font-bold text-slate-950 transition"
                >
                  Unlock 30-Day Sprint Pass — $39
                </button>
              </div>
            ) : null}

            <form
              onSubmit={(e) => void handleLeadSubmit(e)}
              className="rounded-xl border border-slate-700/90 bg-slate-950/75 p-3.5 space-y-2"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-300">
                <Mail className="w-3.5 h-3.5 text-cyan-400" />
                Free 89/100 Rewrite + L6/Staff/EM Prep Checklist
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Not interviewing today? Email me this 89/100 rewrite + 6-question L6/Staff/EM prep checklist.
              </p>
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                className="hidden"
                aria-hidden="true"
              />
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="email"
                  required
                  value={leadEmail}
                  onChange={(e) => setLeadEmail(e.target.value)}
                  placeholder="you@company.com"
                  aria-label="Email for rewrite and L6/Staff/EM prep checklist"
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={leadSaving}
                  className="shrink-0 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition disabled:opacity-60"
                >
                  {leadSaving ? 'Saving...' : 'Send Free Checklist'}
                </button>
              </div>
              {leadNotice ? (
                <p className={`text-[11px] ${leadNotice.ok ? 'text-emerald-300' : 'text-red-300'}`}>{leadNotice.msg}</p>
              ) : null}
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={roastCardParams}
                  download={`roledrill-${rubric.id}-${displayScore}.png`}
                  onClick={() =>
                    captureEvent('roledrill_roast_card_downloaded', {
                      rubricId: rubric.id,
                      score: displayScore,
                      verdict: displayVerdict,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-semibold text-cyan-300 transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download 9:16 Roast Card
                </a>
                <button
                  type="button"
                  onClick={() => void handleShareScore()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:border-cyan-400/60 px-3 py-1.5 text-xs font-semibold text-slate-200 transition"
                >
                  {shareCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5 text-cyan-300" />}
                  {shareCopied ? 'Copied Verdict!' : 'Share Score'}
                </button>
                <a
                  href={`https://x.com/intent/tweet?text=${encodeURIComponent(`RoleDrill Bar-Raiser Verdict: ${displayScore}/100 (${VERDICT_LABEL[displayVerdict]}) on ${rubric.shortLabel} — practice behavioral rounds free:`)}&url=${encodeURIComponent(`https://roledrill.vespori.com/mock/${rubric.id}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => captureEvent('roledrill_shared_x', { rubricId: rubric.id, score: displayScore })}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:border-cyan-400/60 px-3 py-1.5 text-xs font-semibold text-slate-200 transition"
                >
                  Post on X
                </a>
                <a
                  href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(`https://roledrill.vespori.com/mock/${rubric.id}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => captureEvent('roledrill_shared_linkedin', { rubricId: rubric.id, score: displayScore })}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:border-cyan-400/60 px-3 py-1.5 text-xs font-semibold text-slate-200 transition"
                >
                  Share on LinkedIn
                </a>
              </div>
              <span className="text-[11px] text-slate-500">ShipCraft Labs</span>
            </div>
          </div>
        </div>
      </div>

      {/* Honest Anti-Trap Pricing Section */}
      <section id="pricing" className="rounded-2xl border border-slate-800 bg-[#0f172a]/70 p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white">Simple Anti-Trap Pricing (Zero Surprise Renewals)</h2>
            <p className="text-sm text-slate-400 mt-1">
              1 hr with an ex-FAANG mock coach costs $250–$400. RoleDrill gives you 30 days of unlimited Bar-Raiser rubric practice for $39 one-time — no auto-renewal, zero surprise charges.
            </p>
          </div>
          <span className="text-xs font-mono text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-full px-3 py-1 self-start">
            14-Day Money-Back Guarantee • Paddle MoR
          </span>
        </div>

        {checkoutNotice ? (
          <div className="rounded-xl border border-cyan-500/40 bg-cyan-500/10 p-3.5 text-xs text-cyan-200 flex flex-wrap items-center justify-between gap-2">
            <span>{checkoutNotice}</span>
            <a
              href={`mailto:${SITE_CONFIG.supportEmail}?subject=RoleDrill%20Sprint%20Pass%20Invoice`}
              className="rounded-lg bg-cyan-400 px-3 py-1 font-bold text-slate-950 hover:bg-cyan-300 transition"
            >
              Request Instant Paddle Link
            </a>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
          {passToken ? (
            <div className="text-xs text-emerald-300 font-medium">
              Active Pass ({passPlan === 'cohort_25' ? '25-Seat Cohort' : '30-Day Sprint Pass'})
              {passExpiresAt ? ` • Valid until ${passExpiresAt.slice(0, 10)}` : ''}
            </div>
          ) : (
            <div className="text-xs text-slate-300">
              Free allowance: <span className="font-mono font-bold text-white">{Math.max(0, 1 - freeDrillsUsed)}/1</span> adaptive Gemini diagnostic remaining ({8 - 3} PRO rubrics locked)
            </div>
          )}
          <button
            type="button"
            onClick={() => setShowPassInput((v) => !v)}
            className="text-xs font-semibold text-cyan-300 hover:underline"
          >
            {showPassInput ? 'Hide Pass Code Restore' : 'Have a Sprint Pass Code?'}
          </button>
        </div>

        {showPassInput ? (
          <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-2">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={manualPassCode}
                onChange={(e) => setManualPassCode(e.target.value)}
                placeholder="Paste your rdp_... Sprint Pass code"
                className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-mono text-white focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleVerifyPassCode()}
                className="rounded-lg bg-cyan-400 hover:bg-cyan-300 px-4 py-2 text-xs font-bold text-slate-950 transition"
              >
                Unlock Pass
              </button>
            </div>
            {passNotice ? <p className="text-xs text-cyan-200">{passNotice}</p> : null}
          </div>
        ) : null}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-5 flex flex-col justify-between">
            <div>
              <div className="text-xs font-semibold uppercase text-slate-400">Free Diagnostic</div>
              <div className="text-3xl font-extrabold text-white mt-2">$0</div>
              <ul className="mt-4 space-y-2 text-xs text-slate-300">
                <li>• Instant live audio Bar-Raiser roast</li>
                <li>• Deterministic WPM, fillers, metrics &amp; RMS pauses</li>
                <li>• Shareable 9:16 Roast Card PNG export</li>
              </ul>
            </div>
            <div className="mt-5 text-xs text-slate-400">No credit card or account required above.</div>
          </div>

          <div className="rounded-xl border-2 border-cyan-400 bg-slate-950 p-5 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold uppercase text-cyan-300">30-Day Interview Sprint Pass</div>
                <span className="rounded-full bg-amber-500/15 border border-amber-400/30 px-2.5 py-0.5 text-[10px] font-semibold text-amber-200">
                  Compare: $250–$400 for 1 hr human FAANG mock coach
                </span>
              </div>
              <div className="text-3xl font-extrabold text-white mt-2">
                $39 <span className="text-xs font-normal text-slate-400">one-time (no auto-renewal)</span>
              </div>
              <ul className="mt-4 space-y-2 text-xs text-slate-200">
                <li>• 120 minutes of adaptive Gemini Bar-Raiser drills (8 × 15-min rounds)</li>
                <li>• Dynamic mid-answer interruption follow-ups + TTS voice</li>
                <li>• Full L5/L6 Engineering, Staff &amp; PM rubric bank</li>
              </ul>
            </div>
            <div className="mt-5 space-y-2">
              <button
                type="button"
                onClick={() => handleCheckout(SITE_CONFIG.paddle.sprintPriceId, '$39 30-Day Sprint Pass')}
                className="w-full rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold py-2.5 text-sm transition"
              >
                Get 30-Day Sprint Pass — $39
              </button>
              <div className="text-center text-[11px] text-slate-400">
                <Link href="/refund" className="text-emerald-300 hover:underline">
                  14-Day 100% Unconditional Refund Guarantee
                </Link>{' '}
                • Instant Pass Unlock via Paddle
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-5 flex flex-col justify-between">
            <div>
              <div className="text-xs font-semibold uppercase text-slate-400">Coach &amp; Bootcamp Cohort</div>
              <div className="text-3xl font-extrabold text-white mt-2">
                $199<span className="text-xs font-normal text-slate-400">/mo (&lt;$8/seat/mo for 25 candidates)</span>
              </div>
              <ul className="mt-4 space-y-2 text-xs text-slate-300">
                <li>• 25 candidate seats (3,000 drill mins/mo)</li>
                <li>• Track &quot;STRONG NO HIRE → HIRE&quot; ownership progression</li>
                <li>• Built for independent career coaches &amp; coding bootcamps</li>
              </ul>
            </div>
            <button
              type="button"
              onClick={() => handleCheckout(SITE_CONFIG.paddle.cohortPriceId, '$199/mo 25-Seat Cohort Pack')}
              className="mt-5 w-full rounded-xl border border-slate-700 hover:border-cyan-400 text-slate-100 font-semibold py-2.5 text-sm transition"
            >
              Start 25-Seat Cohort — $199/mo
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

function MetricTile({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{label}</div>
      <div className="mt-1 text-lg font-bold font-mono text-white">{value}</div>
      <div className="text-[11px] text-slate-500">{sub}</div>
    </div>
  );
}
