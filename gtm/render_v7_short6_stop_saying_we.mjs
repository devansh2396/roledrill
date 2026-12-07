#!/usr/bin/env node
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const ROOT = '/Users/dev/Antigravity/Incubator/ventures/roledrill/gtm';
const MEDIA_DIR = path.join(ROOT, 'media');
const SCENES_DIR = path.join(MEDIA_DIR, 'short6_scenes');
const TMP_DIR = '/Users/dev/.gemini/antigravity/brain/f5870ddb-9a0e-4397-b56f-690d7f6e0934/scratch/roledrill-v7-short6';
const LIVE_SHOT_PATH = '/Users/dev/.gemini/antigravity/brain/f5870ddb-9a0e-4397-b56f-690d7f6e0934/scratch/roledrill-v7-commercial/live_roledrill_mobile.png';
const OUT_MP4 = path.join(MEDIA_DIR, 'roledrill_short_06_v7_commercial_preview.mp4');
const CHROME_BIN = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const DEEPGRAM_ENV_PATH = path.join(os.homedir(), '.config', 'incubator-studio', 'roledrill_deepgram.env');

const FPS = 30;
const WIDTH = 1080;
const HEIGHT = 1920;

const TURNS = [
  {
    id: 't1_hook',
    speaker: 'Host',
    models: ['aura-2-luna-en', 'aura-2-athena-en', 'aura-asteria-en'],
    tempo: 1.15,
    gapAfter: 0.05,
    text: "Stop saying 'we' in senior interviews. It's silently failing you.",
  },
  {
    id: 't2_cand',
    speaker: 'Candidate',
    models: ['aura-2-orion-en', 'aura-2-apollo-en', 'aura-orion-en'],
    tempo: 1.14,
    gapAfter: 0.0,
    text: 'We redesigned billing, we aligned teams, and we cut errors.',
  },
  {
    id: 't3_buzz',
    speaker: 'Host',
    models: ['aura-2-luna-en', 'aura-2-athena-en', 'aura-asteria-en'],
    tempo: 1.16,
    gapAfter: 0.08,
    text: 'Stop! Credit the team once, then own your decision!',
  },
  {
    id: 't4_fix',
    speaker: 'Host',
    models: ['aura-2-luna-en', 'aura-2-athena-en', 'aura-asteria-en'],
    tempo: 1.13,
    gapAfter: 0.08,
    text: 'Say: My team owned rollout. I wrote the cache and saved $180,000. Instant hire.',
  },
  {
    id: 't5_cta',
    speaker: 'Host',
    models: ['aura-2-luna-en', 'aura-2-athena-en', 'aura-asteria-en'],
    tempo: 1.15,
    gapAfter: 0.0,
    text: 'Check your I-to-we ratio free. Link in channel bio.',
  },
];

const BANNED_JARGON = ['p99', 'latency', 'replica', 'cutover', 'telemetry', 'bloat', 'deterministic', 'rubric'];

function preflightScriptGuard(turns) {
  const fullText = turns.map((t) => t.text).join(' ');
  const lower = fullText.toLowerCase();
  for (const term of BANNED_JARGON) {
    if (new RegExp(`\\b${term}\\b`, 'i').test(lower)) {
      throw new Error(`Script pre-flight rejected banned jargon: "${term}"`);
    }
  }
  const wordCount = fullText.trim().split(/\s+/).filter(Boolean).length;
  if (wordCount > 65) {
    throw new Error(`Script pre-flight wordCount=${wordCount} exceeds max 65 words.`);
  }
  return { ok: true, wordCount };
}

async function loadEnvKey(envPath, keyName) {
  if (process.env[keyName]?.trim()) return process.env[keyName].trim();
  const raw = await fs.readFile(envPath, 'utf8');
  const m = raw.match(new RegExp(`^\\s*${keyName}\\s*=\\s*(.+)$`, 'm'));
  if (!m) throw new Error(`Missing ${keyName} in ${envPath}`);
  return m[1].trim().replace(/^['"]|['"]$/g, '');
}

async function synthesizeTurnDeepgram(deepgramKey, turn, rawWavPath) {
  let lastErr = null;
  for (const model of turn.models) {
    const url = `https://api.deepgram.com/v1/speak?model=${encodeURIComponent(model)}&encoding=linear16&sample_rate=24000&container=wav`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Token ${deepgramKey}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(30000),
      body: JSON.stringify({ text: turn.text }),
    });
    if (res.ok) {
      const ab = await res.arrayBuffer();
      await fs.writeFile(rawWavPath, Buffer.from(ab));
      return { id: turn.id, speaker: turn.speaker, model, status: res.status, bytes: ab.byteLength };
    }
    const errBody = (await res.text().catch(() => '')).slice(0, 400);
    lastErr = new Error(`Deepgram Aura TTS (${model}) failed HTTP ${res.status}: ${errBody}`);
    if (res.status === 401 || res.status === 402 || res.status === 403) {
      throw lastErr;
    }
  }
  throw lastErr || new Error(`No Deepgram model succeeded for ${turn.id}`);
}

async function getAudioDuration(wavPath) {
  const { stdout } = await execFileAsync('ffprobe', [
    '-v',
    'quiet',
    '-print_format',
    'json',
    '-show_format',
    wavPath,
  ]);
  const info = JSON.parse(stdout);
  return Number(info?.format?.duration || 0);
}

async function generateMultiSpeakerTts(deepgramKey, voiceRawWav) {
  const turnLogs = [];
  const processedPaths = [];
  const turnStarts = {};
  let cursor = 0;

  for (const turn of TURNS) {
    const rawTurnWav = path.join(TMP_DIR, `${turn.id}_raw.wav`);
    const procTurnWav = path.join(TMP_DIR, `${turn.id}_proc.wav`);

    const meta = await synthesizeTurnDeepgram(deepgramKey, turn, rawTurnWav);

    const filterParts = [
      'silenceremove=start_periods=1:start_threshold=-42dB:detection=peak',
      'areverse',
      'silenceremove=start_periods=1:start_threshold=-42dB:detection=peak',
      'areverse',
      `atempo=${turn.tempo}`,
    ];
    if (turn.gapAfter > 0) {
      filterParts.push(`apad=pad_dur=${turn.gapAfter}`);
    }

    await execFileAsync('ffmpeg', [
      '-y',
      '-i',
      rawTurnWav,
      '-af',
      filterParts.join(','),
      '-ar',
      '48000',
      '-ac',
      '2',
      procTurnWav,
    ]);

    const dur = await getAudioDuration(procTurnWav);
    turnStarts[turn.id] = Number(cursor.toFixed(3));
    cursor += dur;
    processedPaths.push(procTurnWav);
    turnLogs.push({ ...meta, durationSec: Number(dur.toFixed(3)), startSec: turnStarts[turn.id] });
  }

  const concatListPath = path.join(TMP_DIR, 'concat_list.txt');
  const concatBody = processedPaths.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n') + '\n';
  await fs.writeFile(concatListPath, concatBody, 'utf8');

  await execFileAsync('ffmpeg', [
    '-y',
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    concatListPath,
    '-ar',
    '48000',
    '-ac',
    '2',
    voiceRawWav,
  ]);

  return { provider: 'deepgram-aura', turns: turnLogs, turnStarts, totalVoiceDur: Number(cursor.toFixed(3)) };
}

async function transcribeWithWordTimestamps(deepgramKey, wavPath) {
  const buf = await fs.readFile(wavPath);
  const res = await fetch(
    'https://api.deepgram.com/v1/listen?model=nova-2&punctuate=true&smart_format=true',
    {
      method: 'POST',
      headers: {
        Authorization: `Token ${deepgramKey}`,
        'Content-Type': 'audio/wav',
      },
      signal: AbortSignal.timeout(30000),
      body: buf,
    },
  );
  if (!res.ok) {
    const errBody = (await res.text().catch(() => '')).slice(0, 400);
    throw new Error(`Deepgram Nova-2 failed HTTP ${res.status}: ${errBody}`);
  }
  const dg = await res.json();
  const alt = dg?.results?.channels?.[0]?.alternatives?.[0];
  const words = alt?.words || [];
  if (!Array.isArray(words) || words.length < 15) {
    throw new Error(`Unexpectedly sparse Deepgram word timestamps (${words.length})`);
  }
  return {
    status: res.status,
    transcript: alt?.transcript || '',
    duration: Number(dg?.metadata?.duration || 0),
    words: words.map((w) => ({
      word: String(w.word || '').toLowerCase(),
      display: String(w.punctuated_word || w.word || ''),
      start: Number(w.start || 0),
      end: Number(w.end || 0),
    })),
  };
}

function repairAsrWords(words, turnStarts) {
  const out = [];
  for (let i = 0; i < words.length; i += 1) {
    const w = { ...words[i] };
    const next = words[i + 1];
    const next2 = words[i + 2];
    const prev = out[out.length - 1];

    if (w.word === 'l' && (next?.word === 'six' || next?.word === 'six.')) {
      out.push({
        word: 'l6',
        display: next.word.endsWith('.') ? 'L6.' : 'L6',
        start: w.start,
        end: next.end,
      });
      i += 1;
      continue;
    }

    if (
      (w.word === 'and' || w.word === 'in') &&
      next?.word === 'stick' &&
      (next2?.word === 'higher' || next2?.word === 'higher.' || next2?.word === 'hire' || next2?.word === 'hire.') &&
      w.start >= turnStarts.t4_fix &&
      w.start < turnStarts.t5_cta
    ) {
      out.push({ word: 'instant', display: 'Instant', start: w.start, end: next.end });
      out.push({ word: 'hire', display: 'hire.', start: next.end, end: next2.end });
      i += 2;
      continue;
    }

    if (w.word === 'guest' && prev?.word === 'lazy' && w.start < turnStarts.t2_cand) {
      w.word = 'guess';
      w.display = 'guess';
    }
    if (w.word === 'wink' && prev?.word === 'free' && w.start >= turnStarts.t5_cta) {
      w.word = 'link';
      w.display = 'link';
    }
    if (w.word === 'in' && (next?.word === 'stit' || next?.word === 'stant') && w.start >= turnStarts.t4_fix && w.start < turnStarts.t5_cta) {
      out.push({ word: 'instant', display: 'Instant', start: w.start, end: next.end });
      i += 1;
      continue;
    }
    if (w.word === 'trace' && prev?.word === 'i' && w.start >= turnStarts.t4_fix && w.start < turnStarts.t5_cta) {
      w.word = 'traced';
      w.display = 'traced';
    }
    if (
      (w.word === 'higher' || w.word === 'higher.') &&
      prev?.word === 'instant' &&
      w.start >= turnStarts.t4_fix &&
      w.start < turnStarts.t5_cta
    ) {
      w.word = 'hire';
      w.display = 'hire.';
    }
    if (
      (w.word === 'chat' || w.word === 'chad') &&
      (next?.word === 'gpt' || next?.word === 'cpt' || next?.word === 'gbt')
    ) {
      out.push({ word: 'chatgpt', display: 'ChatGPT', start: w.start, end: next.end });
      i += 1;
      continue;
    }
    if (w.word === 'chatgpt' || w.word === 'chatgpt.') {
      w.display = w.word.endsWith('.') ? 'ChatGPT.' : 'ChatGPT';
    }
    if (/^180/.test(w.display) && !w.display.includes('$') && w.start >= turnStarts.t4_fix && w.start < turnStarts.t5_cta) {
      w.display = '$180,000.';
    }
    if (
      w.word === 'i' &&
      next?.word === 'to' &&
      (next2?.word === 'we' || next2?.word === 'way') &&
      w.start >= turnStarts.t5_cta
    ) {
      out.push({ word: 'i-to-we', display: 'I-to-we', start: w.start, end: next2.end });
      i += 2;
      continue;
    }
    if ((w.word === 'by' || w.word === 'you') && prev?.word === 'channel' && w.start >= turnStarts.t5_cta) {
      w.word = 'bio';
      w.display = 'bio.';
    }
    if (w.word === 'amazon' && w.display === 'amazon') {
      w.display = 'Amazon';
    }
    if (w.word === 'l6' || w.word === 'l6.') {
      w.display = 'L6';
    }
    if (w.word === 'they' && prev?.word === 'where') {
      w.display = "they'd";
    }
    if (w.word === 'and' && (next?.word === 'pinned' || next?.word === 'pin')) {
      w.display = 'in';
    }
    if (w.word === 'pin' && prev?.word === 'and' && w.start >= turnStarts.t5_cta) {
      w.word = 'pinned';
      w.display = 'pinned';
    }
    out.push(w);
  }
  return out;
}

function findCueTimestamps(words, audioDur, turnStarts) {
  const cleanWord = (w) => String(w || '').toLowerCase().replace(/[^a-z0-9%]/g, '');

  const tCand = turnStarts.t2_cand;
  const tBuzz = turnStarts.t3_buzz;
  const tFix = turnStarts.t4_fix;
  const tCta = turnStarts.t5_cta;

  const wHire = words.find(
    (w) => w.start >= tFix + 1.0 && (cleanWord(w.word) === 'instant' || cleanWord(w.word) === 'hire'),
  );
  const tHire = wHire ? wHire.start : Math.max(tFix + 1.2, tCta - 1.1);

  const flagWords = new Set(['we']);
  const weEvents = words
    .filter((w) => flagWords.has(cleanWord(w.word)) && w.start >= tCand - 0.1 && w.start < tBuzz + 0.05)
    .map((w) => Number(w.start.toFixed(3)));

  const tShot3 = Number(Math.min(tCand + 1.35, tBuzz - 0.9).toFixed(3));
  const tShot5 = Number(Math.min(tBuzz + 1.85, tFix - 0.65).toFixed(3));

  return {
    tCand: Number(tCand.toFixed(3)),
    tShot3,
    tBuzz: Number(tBuzz.toFixed(3)),
    tShot5,
    tFix: Number(tFix.toFixed(3)),
    tHire: Number(tHire.toFixed(3)),
    tCta: Number(tCta.toFixed(3)),
    weEvents,
    voiceEnd: Number(audioDur.toFixed(3)),
  };
}

const DSP_AUDIO_PY = `
import math, random, struct, sys, wave

SR = 48000

def write_wav(path, left, right):
    with wave.open(path, 'wb') as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        frames = bytearray()
        for l_val, r_val in zip(left, right):
            li = max(-32767, min(32767, int(l_val * 32767)))
            ri = max(-32767, min(32767, int(r_val * 32767)))
            frames.extend(struct.pack('<hh', li, ri))
        wf.writeframes(bytes(frames))

def gen_bed(path, duration):
    bpm = 126.0
    beat_sec = 60.0 / bpm
    step_sec = beat_sec / 4.0
    arp = [
        [146.83, 174.61, 220.00, 293.66, 349.23, 293.66, 220.00, 174.61],
        [116.54, 146.83, 174.61, 233.08, 293.66, 233.08, 174.61, 146.83],
        [98.00, 116.54, 146.83, 196.00, 233.08, 196.00, 146.83, 116.54],
        [110.00, 138.59, 164.81, 220.00, 277.18, 220.00, 164.81, 138.59],
    ]
    roots = [73.42, 58.27, 49.00, 55.00]
    total = int(SR * duration)
    rng = random.Random(101)
    left, right = [], []
    for n in range(total):
        t = n / SR
        beat_idx = int(t / beat_sec)
        bp = (t % beat_sec) / beat_sec
        bar = (beat_idx // 4) % 4
        step = int(t / step_sec) % 8
        sp = (t % step_sec) / step_sec

        kick = 0.40 * math.exp(-bp * 9.5) * math.sin(2.0 * math.pi * (48.0 + 95.0 * math.exp(-bp * 28.0)) * (t % beat_sec))
        side = min(1.0, 0.22 + 0.78 * (1.0 - math.exp(-bp * 5.5)))

        rhz = roots[bar]
        bl = 0.24 * side * (math.sin(2.0 * math.pi * rhz * 0.997 * t) + 0.35 * math.tanh(2.2 * math.sin(2.0 * math.pi * rhz * 2.0 * t)))
        br = 0.24 * side * (math.sin(2.0 * math.pi * rhz * 1.003 * t) + 0.35 * math.tanh(2.2 * math.sin(2.0 * math.pi * rhz * 2.0 * t)))

        hat = 0.0
        hp = ((t + beat_sec * 0.5) % beat_sec) / beat_sec
        if hp < 0.18:
            hat = 0.08 * math.exp(-hp * 32.0) * rng.uniform(-1.0, 1.0)

        ahz = arp[bar][step]
        aenv = math.exp(-sp * 5.2) * (1.0 - math.exp(-sp * 80.0))
        asig = math.sin(2.0 * math.pi * ahz * t) + 0.45 * math.sin(2.0 * math.pi * ahz * 2.0 * t)
        pan = 0.35 * math.sin(2.0 * math.pi * 0.5 * t)
        al = 0.18 * side * aenv * asig * (1.0 - pan)
        ar = 0.18 * side * aenv * asig * (1.0 + pan)

        left.append(max(-0.95, min(0.95, kick + bl + hat + al)))
        right.append(max(-0.95, min(0.95, kick + br + hat + ar)))
    write_wav(path, left, right)

def gen_whoosh(path, duration=0.36):
    total = int(SR * duration)
    rng = random.Random(42)
    b0 = b1 = b2 = 0.0
    left, right = [], []
    for n in range(total):
        t = n / SR
        phase = n / max(1, total - 1)
        hann = 0.5 * (1.0 - math.cos(2.0 * math.pi * phase))
        w = rng.uniform(-1.0, 1.0)
        b0 = 0.99765 * b0 + w * 0.0990460
        b1 = 0.96300 * b1 + w * 0.2965164
        b2 = 0.57000 * b2 + w * 1.0526913
        pink = (b0 + b1 + b2 + w * 0.1848) * 0.11
        sub = 0.24 * math.exp(-((t - duration * 0.48) ** 2) / (2.0 * 0.06 ** 2)) * math.sin(2.0 * math.pi * 58.0 * t)
        val = max(-0.95, min(0.95, pink * hann + sub))
        left.append(val)
        right.append(val)
    write_wav(path, left, right)

bed_out, whoosh_out, dur = sys.argv[1], sys.argv[2], float(sys.argv[3])
gen_bed(bed_out, dur)
gen_whoosh(whoosh_out, 0.36)
`;

async function buildLayeredAudio(voiceRawWav, finalAudioWav, cues, totalDur) {
  const voiceClean = path.join(TMP_DIR, 'voice_clean.wav');
  const voicePadded = path.join(TMP_DIR, 'voice_padded.wav');
  const buzzerWav = path.join(TMP_DIR, 'sfx_buzzer.wav');
  const chimeWav = path.join(TMP_DIR, 'sfx_chime.wav');
  const bedRawWav = path.join(TMP_DIR, 'sfx_bed_raw.wav');
  const whooshRawWav = path.join(TMP_DIR, 'sfx_whoosh_raw.wav');
  const bedWav = path.join(TMP_DIR, 'sfx_bed.wav');
  const whooshWav = path.join(TMP_DIR, 'sfx_whoosh.wav');
  const dspScript = path.join(TMP_DIR, 'dsp_audio.py');

  await execFileAsync('ffmpeg', [
    '-y',
    '-i',
    voiceRawWav,
    '-af',
    'highpass=f=85,equalizer=f=3000:t=q:w=1.2:g=2.0,loudnorm=I=-14:LRA=9:TP=-1.0',
    '-ar',
    '48000',
    '-ac',
    '2',
    voiceClean,
  ]);

  // Pad voice tail smoothly so final audio exact duration matches totalDur
  await execFileAsync('ffmpeg', [
    '-y',
    '-i',
    voiceClean,
    '-af',
    `apad=whole_dur=${totalDur.toFixed(3)}`,
    '-ar',
    '48000',
    '-ac',
    '2',
    voicePadded,
  ]);

  await execFileAsync('ffmpeg', [
    '-y',
    '-f',
    'lavfi',
    '-i',
    'aevalsrc=0.45*sin(2*PI*160*t)+0.35*sin(2*PI*227*t)+0.25*sin(2*PI*88*t)*exp(-10*t):d=0.28:s=48000',
    '-af',
    'afade=t=in:st=0:d=0.01,afade=t=out:st=0.14:d=0.14,volume=0.38',
    '-ac',
    '2',
    buzzerWav,
  ]);

  await execFileAsync('ffmpeg', [
    '-y',
    '-f',
    'lavfi',
    '-i',
    "aevalsrc='(sin(2*PI*523.25*t)*lt(t,0.14)+sin(2*PI*659.25*t)*between(t,0.09,0.26)+sin(2*PI*783.99*t)*gte(t,0.18))*exp(-5*max(0,t-0.18))':d=0.45:s=48000",
    '-af',
    'afade=t=in:st=0:d=0.01,afade=t=out:st=0.25:d=0.20,volume=0.30',
    '-ac',
    '2',
    chimeWav,
  ]);

  await fs.writeFile(dspScript, DSP_AUDIO_PY, 'utf8');
  await execFileAsync('python3', [dspScript, bedRawWav, whooshRawWav, totalDur.toFixed(2)]);

  await execFileAsync('ffmpeg', [
    '-y',
    '-i',
    bedRawWav,
    '-af',
    `lowpass=f=3600,volume=-22dB,afade=t=in:st=0:d=0.20,afade=t=out:st=${Math.max(0.1, totalDur - 0.55).toFixed(2)}:d=0.55`,
    '-ar',
    '48000',
    '-ac',
    '2',
    bedWav,
  ]);

  await execFileAsync('ffmpeg', [
    '-y',
    '-i',
    whooshRawWav,
    '-af',
    'bandpass=f=560:width_type=h:w=850,afade=t=in:st=0:d=0.08,afade=t=out:st=0.16:d=0.20,volume=0.28',
    '-ar',
    '48000',
    '-ac',
    '2',
    whooshWav,
  ]);

  const buzzDelayMs = Math.max(0, Math.round((cues.tBuzz - 0.08) * 1000));
  const chimeDelayMs = Math.max(0, Math.round(cues.tHire * 1000));
  const w1Ms = Math.max(0, Math.round((cues.tCand - 0.1) * 1000));
  const w2Ms = Math.max(0, Math.round((cues.tShot3 - 0.1) * 1000));
  const w3Ms = Math.max(0, Math.round((cues.tFix - 0.1) * 1000));
  const w4Ms = Math.max(0, Math.round((cues.tCta - 0.1) * 1000));

  await execFileAsync('ffmpeg', [
    '-y',
    '-i',
    voicePadded,
    '-i',
    buzzerWav,
    '-i',
    chimeWav,
    '-i',
    bedWav,
    '-i',
    whooshWav,
    '-filter_complex',
    `[1:a]adelay=${buzzDelayMs}|${buzzDelayMs}[bz];` +
      `[2:a]adelay=${chimeDelayMs}|${chimeDelayMs}[ch];` +
      `[4:a]asplit=4[w1in][w2in][w3in][w4in];` +
      `[w1in]adelay=${w1Ms}|${w1Ms}[w1];` +
      `[w2in]adelay=${w2Ms}|${w2Ms}[w2];` +
      `[w3in]adelay=${w3Ms}|${w3Ms}[w3];` +
      `[w4in]adelay=${w4Ms}|${w4Ms}[w4];` +
      `[0:a][bz][ch][3:a][w1][w2][w3][w4]amix=inputs=8:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.95[aout]`,
    '-map',
    '[aout]',
    '-t',
    totalDur.toFixed(3),
    '-ar',
    '48000',
    '-ac',
    '2',
    finalAudioWav,
  ]);

  return { voiceClean };
}

async function computeRmsEnvelope30fps(wavPath, nFrames) {
  const buf = await fs.readFile(wavPath);
  // Locate 'data' chunk robustly inside WAV
  let offset = 12;
  let dataStart = 44;
  let dataSize = buf.length - 44;
  while (offset + 8 <= buf.length) {
    const id = buf.toString('ascii', offset, offset + 4);
    const sz = buf.readUInt32LE(offset + 4);
    if (id === 'data') {
      dataStart = offset + 8;
      dataSize = Math.min(sz, buf.length - dataStart);
      break;
    }
    offset += 8 + sz + (sz % 2);
  }

  const samplesPerChannel = Math.floor(dataSize / 4); // 16-bit stereo = 4 bytes/sample
  const sr = 48000;
  const spf = Math.floor(sr / FPS);
  const raw = new Array(nFrames).fill(0);
  let peak = 1e-6;

  for (let f = 0; f < nFrames; f += 1) {
    const s0 = f * spf;
    const s1 = Math.min(samplesPerChannel, s0 + spf);
    if (s0 >= samplesPerChannel) break;
    let sumSq = 0;
    const count = Math.max(1, s1 - s0);
    for (let s = s0; s < s1; s += 1) {
      const byteOff = dataStart + s * 4;
      const l = buf.readInt16LE(byteOff) / 32768;
      const r = buf.readInt16LE(byteOff + 2) / 32768;
      const mono = 0.5 * (l + r);
      sumSq += mono * mono;
    }
    const rms = Math.sqrt(sumSq / count);
    raw[f] = rms;
    if (rms > peak) peak = rms;
  }

  // Smooth attack/release envelope normalized to [0, 1]
  const out = new Array(nFrames).fill(0);
  let prev = 0;
  for (let f = 0; f < nFrames; f += 1) {
    const norm = Math.min(1, Math.pow(raw[f] / (peak * 0.72), 0.78));
    prev = norm > prev ? prev * 0.35 + norm * 0.65 : prev * 0.68 + norm * 0.32;
    out[f] = Number(prev.toFixed(3));
  }
  return out;
}

function buildCaptionChunks(words) {
  const chunks = [];
  let cur = [];
  for (let i = 0; i < words.length; i += 1) {
    cur.push(words[i]);
    const txt = cur.map((w) => w.display).join(' ');
    const hardPunct = /[?!.]$/.test(words[i].display);
    if (cur.length >= 4 || txt.length >= 20 || hardPunct || i === words.length - 1) {
      chunks.push({
        start: cur[0].start,
        end: cur[cur.length - 1].end,
        words: cur,
      });
      cur = [];
    }
  }
  // Ensure continuous non-gapped chunk visibility between close words
  for (let i = 0; i < chunks.length - 1; i += 1) {
    if (chunks[i + 1].start - chunks[i].end < 0.25) {
      chunks[i].end = chunks[i + 1].start;
    } else {
      chunks[i].end += 0.14;
    }
  }
  if (chunks.length > 0) {
    chunks[chunks.length - 1].end += 0.45;
  }
  return chunks;
}

function buildStageHtml({ scenesB64, liveShotB64, cues, words, chunks, rms, totalDur }) {
  const dataBlob = JSON.stringify({
    cues,
    words,
    chunks,
    rms,
    totalDur,
    fps: FPS,
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=1080, initial-scale=1.0" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1080px;
    height: 1920px;
    overflow: hidden;
    background: #020617;
    color: #f8fafc;
    font-family: -apple-system, BlinkMacSystemFont, "Helvetica Neue", "SF Pro Display", Arial, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .stage {
    position: relative;
    width: 1080px;
    height: 1920px;
    overflow: hidden;
    background: #020617;
  }
  .shot {
    position: absolute;
    inset: 0;
    width: 1080px;
    height: 1920px;
    overflow: hidden;
    display: none;
  }
  .bg-img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    transform-origin: center center;
    will-change: transform, filter;
  }
  .scrim-top {
    position: absolute;
    inset: 0 0 auto 0;
    height: 460px;
    background: linear-gradient(180deg, rgba(2, 6, 23, 0.84) 0%, rgba(2, 6, 23, 0.35) 55%, rgba(2, 6, 23, 0) 100%);
    pointer-events: none;
  }
  .scrim-bottom {
    position: absolute;
    inset: auto 0 0 0;
    height: 640px;
    background: linear-gradient(0deg, rgba(2, 6, 23, 0.94) 0%, rgba(2, 6, 23, 0.72) 48%, rgba(2, 6, 23, 0) 100%);
    pointer-events: none;
  }
  .scrim-full {
    position: absolute;
    inset: 0;
    background: radial-gradient(circle at 50% 35%, rgba(15, 23, 42, 0.56), rgba(2, 6, 23, 0.92));
    pointer-events: none;
  }

  /* Persistent Subtle Top URL Pill across Shots 1-7 (hidden on Shot 8 CTA card) */
  .top-url-pill {
    position: absolute;
    top: 86px;
    left: 50%;
    transform: translateX(-50%);
    padding: 8px 20px;
    border-radius: 999px;
    background: rgba(9, 14, 28, 0.78);
    border: 1.5px solid rgba(52, 211, 153, 0.45);
    font-family: ui-monospace, 'SFMono-Regular', Menlo, monospace;
    font-size: 22px;
    font-weight: 800;
    letter-spacing: 0.02em;
    color: #34d399;
    white-space: nowrap;
    box-shadow: 0 10px 26px rgba(0, 0, 0, 0.42);
    z-index: 22;
  }

  /* Floating Top Commercial Badges (Safe zone: y >= 152) */
  .top-pill {
    position: absolute;
    top: 158px;
    left: 50%;
    transform: translateX(-50%);
    display: inline-flex;
    align-items: center;
    gap: 14px;
    padding: 16px 32px;
    border-radius: 999px;
    background: rgba(9, 14, 28, 0.84);
    border: 2px solid rgba(255, 255, 255, 0.16);
    box-shadow: 0 18px 44px rgba(0, 0, 0, 0.52);
    white-space: nowrap;
    z-index: 20;
  }
  .top-pill.red {
    background: rgba(69, 10, 14, 0.9);
    border-color: rgba(248, 113, 113, 0.75);
  }
  .top-pill.green {
    background: rgba(4, 47, 36, 0.9);
    border-color: rgba(52, 211, 153, 0.8);
  }
  .dot {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    flex-shrink: 0;
  }
  .dot-red { background: #ef4444; box-shadow: 0 0 16px #ef4444; }
  .dot-green { background: #10b981; box-shadow: 0 0 16px #10b981; }
  .dot-cyan { background: #22d3ee; box-shadow: 0 0 16px #22d3ee; }
  .top-pill-txt {
    font-size: 28px;
    font-weight: 800;
    letter-spacing: 0.06em;
    color: #f8fafc;
  }

  /* Bottom floating compact lower-third tag strictly above captions (y = 1320) */
  .sub-badge {
    position: absolute;
    left: 50%;
    top: 1328px;
    transform: translateX(-50%);
    padding: 14px 28px;
    border-radius: 18px;
    background: rgba(10, 16, 30, 0.82);
    border: 1.5px solid rgba(255, 255, 255, 0.14);
    font-size: 27px;
    font-weight: 700;
    color: #e2e8f0;
    white-space: nowrap;
    box-shadow: 0 14px 36px rgba(0, 0, 0, 0.45);
    z-index: 20;
  }

  /* Titanium iPhone Frame (Strictly within x=165..915, y=165..1375 -> clears right Shorts bar & bottom captions) */
  .phone-wrap {
    position: absolute;
    left: 165px;
    top: 165px;
    width: 750px;
    height: 1210px;
    border-radius: 56px;
    padding: 14px;
    background: linear-gradient(145deg, #334155 0%, #0f172a 45%, #1e293b 100%);
    box-shadow:
      0 40px 90px rgba(0, 0, 0, 0.72),
      0 0 0 2px rgba(255, 255, 255, 0.16),
      inset 0 0 0 2px rgba(255, 255, 255, 0.08);
    z-index: 15;
  }
  .phone-screen {
    position: relative;
    width: 100%;
    height: 100%;
    border-radius: 44px;
    overflow: hidden;
    background: #060b16;
    display: flex;
    flex-direction: column;
  }
  .dynamic-island {
    position: absolute;
    top: 16px;
    left: 50%;
    transform: translateX(-50%);
    width: 170px;
    height: 36px;
    border-radius: 20px;
    background: #000000;
    z-index: 30;
    border: 1px solid rgba(255, 255, 255, 0.08);
  }
  .phone-content {
    position: relative;
    width: 100%;
    height: 100%;
    padding: 74px 30px 28px 30px;
    display: flex;
    flex-direction: column;
    gap: 20px;
    background: radial-gradient(circle at 50% 0%, rgba(14, 116, 144, 0.16), rgba(6, 11, 22, 0.98) 55%);
  }

  .app-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 14px;
    border-bottom: 1px solid rgba(148, 163, 184, 0.18);
  }
  .brand-tag {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 21px;
    font-weight: 800;
    letter-spacing: 0.08em;
    color: #22d3ee;
  }
  .rec-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 16px;
    border-radius: 999px;
    background: rgba(127, 29, 29, 0.55);
    border: 1.5px solid rgba(248, 113, 113, 0.65);
    font-size: 20px;
    font-weight: 800;
    color: #fecaca;
  }
  .green-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 8px 16px;
    border-radius: 999px;
    background: rgba(6, 78, 59, 0.65);
    border: 1.5px solid rgba(52, 211, 153, 0.7);
    font-size: 20px;
    font-weight: 800;
    color: #a7f3d0;
  }

  .prompt-card {
    background: rgba(15, 23, 42, 0.85);
    border: 1.5px solid rgba(56, 189, 248, 0.28);
    border-radius: 22px;
    padding: 20px 22px;
  }
  .prompt-kicker {
    font-size: 18px;
    font-weight: 800;
    letter-spacing: 0.09em;
    color: #38bdf8;
    margin-bottom: 8px;
  }
  .prompt-q {
    font-size: 25px;
    font-weight: 600;
    line-height: 1.32;
    color: #e2e8f0;
  }

  .wave-card {
    background: rgba(10, 15, 28, 0.92);
    border: 1.5px solid rgba(148, 163, 184, 0.18);
    border-radius: 24px;
    padding: 20px 22px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .wave-bars {
    height: 92px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 7px;
  }
  .wave-bar {
    flex: 1;
    min-width: 8px;
    border-radius: 999px;
    background: #22d3ee;
    height: 16px;
    transition: none;
  }
  .transcript-box {
    min-height: 196px;
    background: rgba(2, 6, 23, 0.72);
    border: 1px solid rgba(148, 163, 184, 0.16);
    border-radius: 18px;
    padding: 20px;
    font-size: 31px;
    font-weight: 700;
    line-height: 1.38;
    color: #f1f5f9;
  }
  .we-flag {
    display: inline-block;
    padding: 2px 12px;
    margin: 0 2px;
    border-radius: 10px;
    background: #dc2626;
    color: #ffffff;
    box-shadow: 0 0 20px rgba(239, 68, 68, 0.65);
  }

  .telemetry-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px;
    margin-top: auto;
  }
  .metric-card {
    border-radius: 22px;
    padding: 20px 22px;
    background: rgba(15, 23, 42, 0.9);
    border: 1.5px solid rgba(148, 163, 184, 0.2);
  }
  .metric-card.alert {
    background: rgba(69, 10, 14, 0.85);
    border-color: rgba(239, 68, 68, 0.7);
  }
  .metric-card.ok {
    background: rgba(4, 47, 36, 0.85);
    border-color: rgba(52, 211, 153, 0.7);
  }
  .metric-lbl {
    font-size: 18px;
    font-weight: 800;
    letter-spacing: 0.08em;
    color: #94a3b8;
    margin-bottom: 6px;
  }
  .metric-val {
    font-size: 52px;
    font-weight: 900;
    letter-spacing: -0.02em;
    color: #ffffff;
  }
  .metric-sub {
    font-size: 20px;
    font-weight: 700;
    margin-top: 4px;
    color: #fca5a5;
  }

  .progress-track {
    width: 100%;
    height: 16px;
    border-radius: 999px;
    background: rgba(30, 41, 59, 0.95);
    overflow: hidden;
  }
  .progress-fill {
    height: 100%;
    border-radius: 999px;
  }

  /* Shot 5 Probe Card */
  .verdict-banner {
    border-radius: 26px;
    padding: 26px;
    background: linear-gradient(135deg, rgba(127, 29, 29, 0.9), rgba(69, 10, 10, 0.95));
    border: 2px solid #ef4444;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .verdict-banner.hire {
    background: linear-gradient(135deg, rgba(6, 78, 59, 0.92), rgba(2, 44, 34, 0.96));
    border-color: #34d399;
  }
  .probe-hero {
    border-radius: 26px;
    padding: 30px;
    background: rgba(15, 23, 42, 0.94);
    border: 2px solid rgba(250, 204, 21, 0.72);
    box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
  }
  .probe-kicker {
    font-size: 20px;
    font-weight: 900;
    letter-spacing: 0.09em;
    color: #facc15;
    margin-bottom: 14px;
  }
  .probe-quote {
    font-size: 39px;
    font-weight: 800;
    line-height: 1.24;
    color: #ffffff;
  }
  .chip-row {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    margin-top: 22px;
  }
  .red-chip {
    padding: 10px 18px;
    border-radius: 12px;
    background: rgba(127, 29, 29, 0.7);
    border: 1.5px solid rgba(248, 113, 113, 0.7);
    font-size: 21px;
    font-weight: 800;
    color: #fecaca;
  }

  /* Shot 6 Rewrite Compare */
  .compare-card {
    border-radius: 24px;
    padding: 22px 24px;
    position: relative;
  }
  .compare-bad {
    background: rgba(69, 10, 14, 0.82);
    border: 2px solid rgba(239, 68, 68, 0.75);
  }
  .compare-good {
    background: rgba(4, 47, 36, 0.88);
    border: 2px solid #34d399;
    box-shadow: 0 0 36px rgba(16, 185, 129, 0.25);
  }
  .compare-tag {
    font-size: 19px;
    font-weight: 900;
    letter-spacing: 0.08em;
    margin-bottom: 10px;
  }
  .compare-txt {
    font-size: 32px;
    font-weight: 800;
    line-height: 1.28;
    position: relative;
    display: inline-block;
  }
  .strike-bar {
    position: absolute;
    left: 0;
    top: 52%;
    height: 6px;
    background: #ef4444;
    border-radius: 4px;
    box-shadow: 0 0 12px #ef4444;
  }
  .skill-bars {
    display: flex;
    flex-direction: column;
    gap: 14px;
    background: rgba(15, 23, 42, 0.88);
    border: 1.5px solid rgba(52, 211, 153, 0.35);
    border-radius: 22px;
    padding: 20px 24px;
    margin-top: auto;
  }
  .skill-row {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .skill-head {
    display: flex;
    justify-content: space-between;
    font-size: 21px;
    font-weight: 800;
    color: #e2e8f0;
  }

  /* Shot 8 Live App Scroll + CTA Card */
  .phone-wrap.cta-phone {
    top: 148px;
    height: 1030px;
  }
  .live-scroll-view {
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: #060b16;
    border-radius: 44px;
  }
  .live-top-fade {
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    height: 76px;
    background: linear-gradient(180deg, #060b16 68%, rgba(6, 11, 22, 0) 100%);
    z-index: 26;
    pointer-events: none;
  }
  .live-shot-img {
    position: absolute;
    left: 0;
    top: 56px;
    width: 100%;
    height: auto;
    display: block;
    will-change: transform;
  }
  .tap-ring {
    position: absolute;
    left: 245px;
    top: 768px;
    width: 78px;
    height: 78px;
    border-radius: 50%;
    border: 4px solid #22d3ee;
    box-shadow: 0 0 28px rgba(34, 211, 238, 0.85);
    transform: translate(-50%, -50%) scale(0.4);
    opacity: 0;
    pointer-events: none;
    z-index: 25;
  }
  .cursor-arrow {
    position: absolute;
    width: 48px;
    height: 48px;
    z-index: 30;
    pointer-events: none;
    filter: drop-shadow(0 6px 12px rgba(0, 0, 0, 0.7));
  }
  .cta-bar {
    position: absolute;
    left: 115px;
    right: 115px;
    top: 1208px;
    border-radius: 26px;
    padding: 20px 28px;
    background: rgba(6, 15, 32, 0.94);
    border: 2px solid #22d3ee;
    box-shadow: 0 20px 55px rgba(0, 0, 0, 0.65);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    z-index: 20;
  }
  .cta-url {
    font-size: 36px;
    font-weight: 900;
    color: #34d399;
    letter-spacing: -0.01em;
  }
  .cta-sub {
    font-size: 25px;
    font-weight: 800;
    color: #22d3ee;
    letter-spacing: 0.04em;
  }

  /* Impact flash overlay for Shot 4 slam */
  .flash-overlay {
    position: absolute;
    inset: 0;
    background: rgba(239, 68, 68, 0.75);
    opacity: 0;
    pointer-events: none;
    z-index: 40;
  }

  /* Global Safe-Zone Karaoke Captions (y = 1465..1615) */
  .caption-layer {
    position: absolute;
    left: 60px;
    right: 60px;
    top: 1470px;
    display: flex;
    justify-content: center;
    align-items: center;
    z-index: 50;
    pointer-events: none;
  }
  .caption-pill {
    display: inline-flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 20px;
    padding: 18px 36px;
    border-radius: 26px;
    background: rgba(4, 8, 18, 0.86);
    border: 2px solid rgba(255, 255, 255, 0.14);
    box-shadow: 0 18px 46px rgba(0, 0, 0, 0.6);
  }
  .cap-word {
    display: inline-block;
    font-size: 60px;
    font-weight: 900;
    line-height: 1.08;
    letter-spacing: 0.01em;
    color: #f8fafc;
    text-shadow: 0 3px 0 rgba(0, 0, 0, 0.9);
  }
  .cap-word.active-yellow {
    color: #facc15;
    transform: scale(1.04);
  }
  .cap-word.active-red {
    color: #f87171;
    transform: scale(1.05);
  }
  .cap-word.active-green {
    color: #34d399;
    transform: scale(1.04);
  }
</style>
</head>
<body>
<div class="stage" id="stage">
  <!-- SHOT 1: Hook Character Reaction (closed mouth only) -->
  <div class="shot" id="shot1">
    <img class="bg-img" id="img1" src="${scenesB64.s1}" />
    <div class="scrim-top"></div>
    <div class="scrim-bottom"></div>
    <div class="top-pill red">
      <span class="dot dot-red"></span>
      <span class="top-pill-txt">SENIOR INTERVIEW TRAP · "WE" HABIT</span>
    </div>
    <div class="sub-badge">60/40 Team Credit vs Personal Scope</div>
  </div>

  <!-- SHOT 2: Candidate Reaction (closed mouth only, crisp 1.35s beat) -->
  <div class="shot" id="shot2">
    <img class="bg-img" id="img2" src="${scenesB64.s2}" />
    <div class="scrim-top"></div>
    <div class="scrim-bottom"></div>
    <div class="top-pill">
      <span class="dot dot-cyan"></span>
      <span class="top-pill-txt">CANDIDATE STORY · 3x "WE" TRAP</span>
    </div>
  </div>

  <!-- SHOT 3: Live RoleDrill App Ownership & Impact Catch -->
  <div class="shot" id="shot3">
    <img class="bg-img" id="img3bg" src="${scenesB64.s2}" style="filter: blur(18px) brightness(0.32) saturate(0.75); transform: scale(1.12);" />
    <div class="scrim-full"></div>
    <div class="phone-wrap" id="phone3">
      <div class="phone-screen">
        <div class="dynamic-island"></div>
        <div class="phone-content">
          <div class="app-header">
            <div class="brand-tag"><span class="dot dot-cyan"></span>ROLEDRILL · LIVE AUDIT</div>
            <div class="rec-pill"><span class="dot dot-red" id="recDot3"></span><span id="recClock3">REC 00:02</span></div>
          </div>
          <div class="prompt-card">
            <div class="prompt-kicker">SENIOR / STAFF · I-TO-WE BALANCE</div>
            <div class="prompt-q">Tell me about a critical billing migration you drove end-to-end.</div>
          </div>
          <div class="wave-card">
            <div class="wave-bars" id="waveBars3"></div>
            <div class="transcript-box" id="txBox3"></div>
          </div>
          <div class="telemetry-grid">
            <div class="metric-card alert">
              <div class="metric-lbl">PASSIVE "WE" COUNT</div>
              <div class="metric-val" id="weCount3" style="color:#f87171;">0x</div>
              <div class="metric-sub" id="weNote3">Scanning ownership ratio...</div>
            </div>
            <div class="metric-card" id="ownCard3">
              <div class="metric-lbl">OWNERSHIP SCORE</div>
              <div class="metric-val" id="ownScore3">62</div>
              <div class="progress-track" style="margin-top:8px;">
                <div class="progress-fill" id="ownFill3" style="width:62%; background:#facc15;"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- SHOT 4: Bar-Raiser Stop Slam (closed mouth only) -->
  <div class="shot" id="shot4">
    <img class="bg-img" id="img4" src="${scenesB64.s3}" />
    <div class="scrim-top"></div>
    <div class="scrim-bottom"></div>
    <div class="top-pill red" id="pill4">
      <span class="dot dot-red"></span>
      <span class="top-pill-txt">BAR-RAISER INTERRUPT · STOP!</span>
    </div>
    <div class="sub-badge" style="border-color: rgba(239,68,68,0.7); color: #fecaca;">Credit the team once, then own your decision!</div>
  </div>

  <!-- SHOT 5: Live Diagnostic Verdict & Probe Card -->
  <div class="shot" id="shot5">
    <img class="bg-img" src="${scenesB64.s3}" style="filter: blur(20px) brightness(0.28); transform: scale(1.12);" />
    <div class="scrim-full"></div>
    <div class="phone-wrap">
      <div class="phone-screen">
        <div class="dynamic-island"></div>
        <div class="phone-content">
          <div class="app-header">
            <div class="brand-tag"><span class="dot dot-red"></span>ROLEDRILL · DIAGNOSTIC</div>
            <div class="rec-pill">3x "WE" TRAP</div>
          </div>
          <div class="verdict-banner">
            <div>
              <div style="font-size:20px;font-weight:800;letter-spacing:0.08em;color:#fca5a5;">OWNERSHIP RATIO · VERDICT</div>
              <div style="font-size:40px;font-weight:900;color:#ffffff;margin-top:4px;">STRONG NO HIRE</div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:58px;font-weight:900;color:#fecaca;line-height:1;">36</div>
              <div style="font-size:22px;font-weight:800;color:#fca5a5;">/ 100</div>
            </div>
          </div>
          <div class="probe-hero" id="probeHero5">
            <div class="probe-kicker">LIVE BAR-RAISER FOLLOW-UP PROBE</div>
            <div class="probe-quote">"Credit the team once—then tell me what YOU built."</div>
            <div class="chip-row">
              <span class="red-chip">3x Passive "We"</span>
              <span class="red-chip">0 Personal Scope</span>
              <span class="red-chip">No $ Impact</span>
            </div>
          </div>
          <div class="metric-card alert" style="margin-top:auto;">
            <div class="metric-lbl">WHY SENIOR CANDIDATES FAIL</div>
            <div style="font-size:28px;font-weight:700;color:#fecaca;line-height:1.3;">
              Only saying "I" sounds arrogant; hiding behind "we" sounds junior. Hit the 60/40 balance.
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- SHOT 6: Live Rewrite & 36 -> 93 Score Flip -->
  <div class="shot" id="shot6">
    <img class="bg-img" src="${scenesB64.s4}" style="filter: blur(20px) brightness(0.26); transform: scale(1.12);" />
    <div class="scrim-full"></div>
    <div class="phone-wrap">
      <div class="phone-screen">
        <div class="dynamic-island"></div>
        <div class="phone-content">
          <div class="app-header">
            <div class="brand-tag"><span class="dot dot-green"></span>ROLEDRILL · REWRITE ENGINE</div>
            <div class="green-pill" id="badge6">AUDITING FIX...</div>
          </div>
          <div class="compare-card compare-bad">
            <div class="compare-tag" style="color:#fca5a5;">✗ BEFORE · REJECTED CLAIM</div>
            <div class="compare-txt" style="color:#fecaca;">
              "We redesigned billing & cut errors."
              <span class="strike-bar" id="strike6" style="width:0%;"></span>
            </div>
          </div>
          <div class="compare-card compare-good" id="goodCard6">
            <div class="compare-tag" style="color:#6ee7b7;">✓ BAR-RAISER REWRITE (60/40 + $)</div>
            <div class="compare-txt" style="color:#ffffff;">
              "Team ran rollout. I wrote cache, saved <span style="color:#34d399;">$180K</span>."
            </div>
          </div>
          <div class="verdict-banner" id="verdict6">
            <div>
              <div style="font-size:19px;font-weight:800;letter-spacing:0.08em;" id="verdictKicker6">CALIBRATING SCORE...</div>
              <div style="font-size:38px;font-weight:900;color:#ffffff;margin-top:4px;" id="verdictTitle6">STRONG NO HIRE</div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:62px;font-weight:900;line-height:1;" id="scoreNum6">36</div>
              <div style="font-size:21px;font-weight:800;opacity:0.85;">/ 100</div>
            </div>
          </div>
          <div class="skill-bars">
            <div class="skill-row">
              <div class="skill-head"><span>Balanced I-to-We</span><span id="p1txt6" style="color:#6ee7b7;">36%</span></div>
              <div class="progress-track"><div class="progress-fill" id="p1bar6" style="width:36%;background:#10b981;"></div></div>
            </div>
            <div class="skill-row">
              <div class="skill-head"><span>Decision & $ Proof</span><span id="p2txt6" style="color:#6ee7b7;">22%</span></div>
              <div class="progress-track"><div class="progress-fill" id="p2bar6" style="width:22%;background:#22d3ee;"></div></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- SHOT 7: Hiring Panel Payoff (closed mouth only) -->
  <div class="shot" id="shot7">
    <img class="bg-img" id="img7" src="${scenesB64.s4}" />
    <div class="scrim-top"></div>
    <div class="scrim-bottom"></div>
    <div class="top-pill green">
      <span class="dot dot-green"></span>
      <span class="top-pill-txt">93 / 100 · STRONG HIRE</span>
    </div>
    <div class="sub-badge" style="border-color: rgba(52,211,153,0.75); color: #a7f3d0;">Team Credited · Cache Written · $180K Saved</div>
  </div>

  <!-- SHOT 8: Real Live Product Screenshot + CTA -->
  <div class="shot" id="shot8">
    <img class="bg-img" src="${scenesB64.s5}" style="filter: blur(18px) brightness(0.28); transform: scale(1.1);" />
    <div class="scrim-full"></div>
    <div class="phone-wrap cta-phone">
      <div class="live-scroll-view">
        <div class="dynamic-island"></div>
        <div class="live-top-fade"></div>
        <img class="live-shot-img" id="liveShot8" src="${liveShotB64}" />
        <div class="tap-ring" id="tapRing8"></div>
        <svg class="cursor-arrow" id="cursor8" viewBox="0 0 36 36" fill="none">
          <path d="M6 3L29 18L18 20L13 31L6 3Z" fill="#ffffff" stroke="#020617" stroke-width="2.5" stroke-linejoin="round"/>
        </svg>
      </div>
    </div>
    <div class="cta-bar">
      <div class="cta-url">roledrill-web.vercel.app</div>
      <div class="cta-sub">FREE 30-SEC BAR-RAISER TEST · NO LOGIN</div>
    </div>
  </div>

  <div class="flash-overlay" id="flashOverlay"></div>

  <!-- Subtle Persistent URL Pill on Shots 1-7 -->
  <div class="top-url-pill" id="topUrlPill">roledrill-web.vercel.app</div>

  <!-- Global Safe-Zone Karaoke Captions -->
  <div class="caption-layer" id="captionLayer" style="display:none;">
    <div class="caption-pill" id="captionPill"></div>
  </div>
</div>

<script>
const STAGE = ${dataBlob};

// Build 24 waveform bars for Shot 3
const waveContainer = document.getElementById('waveBars3');
const waveBars = [];
for (let i = 0; i < 24; i++) {
  const b = document.createElement('div');
  b.className = 'wave-bar';
  waveContainer.appendChild(b);
  waveBars.push(b);
}

const el = (id) => document.getElementById(id);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const easeOutCubic = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);

const tCandWords = STAGE.words.filter((w) => w.start >= STAGE.cues.tCand - 0.05 && w.start < STAGE.cues.tBuzz);

function setVisibleShot(activeNum) {
  for (let i = 1; i <= 8; i++) {
    el('shot' + i).style.display = i === activeNum ? 'block' : 'none';
  }
  const urlPill = el('topUrlPill');
  if (urlPill) urlPill.style.display = activeNum === 8 ? 'none' : 'block';
}

function updateCaptions(t) {
  const c = STAGE.cues;
  const layer = el('captionLayer');
  const pill = el('captionPill');
  const chunk = STAGE.chunks.find((ch) => t >= ch.start && t <= ch.end);
  if (!chunk) {
    layer.style.display = 'none';
    return;
  }
  layer.style.display = 'flex';
  const activeMode = (t >= c.tBuzz && t < c.tFix) ? 'red' : (t >= c.tFix && t < c.tCta ? 'green' : 'yellow');

  pill.innerHTML = '';
  for (const w of chunk.words) {
    const span = document.createElement('span');
    span.className = 'cap-word';
    const isActive = t >= w.start && t <= w.end + 0.08;
    const isWeOrStop = /^(team|restarted|added|guessing|stop!?)$/i.test(w.word.replace(/[^a-z]/gi, ''));
    if (isActive) {
      const cls = isWeOrStop ? 'active-red' : 'active-' + activeMode;
      span.classList.add(cls);
    }
    span.textContent = w.display.toUpperCase();
    pill.appendChild(span);
  }
}

window.renderFrame = async function renderFrame(t) {
  const c = STAGE.cues;
  const fIdx = clamp(Math.floor(t * STAGE.fps), 0, STAGE.rms.length - 1);
  const env = STAGE.rms[fIdx] || 0;

  // Determine which shot is active
  let activeShot = 1;
  if (t < c.tCand) activeShot = 1;
  else if (t < c.tShot3) activeShot = 2;
  else if (t < c.tBuzz) activeShot = 3;
  else if (t < c.tShot5) activeShot = 4;
  else if (t < c.tFix) activeShot = 5;
  else if (t < c.tHire) activeShot = 6;
  else if (t < c.tCta) activeShot = 7;
  else activeShot = 8;

  setVisibleShot(activeShot);

  // Impact flash on Shot 4 slam
  const flash = el('flashOverlay');
  if (t >= c.tBuzz && t < c.tBuzz + 0.14) {
    flash.style.opacity = ((1 - (t - c.tBuzz) / 0.14) * 0.72).toFixed(3);
  } else {
    flash.style.opacity = '0';
  }

  if (activeShot === 1) {
    const p = clamp(t / Math.max(0.1, c.tCand), 0, 1);
    const sc = 1.0 + 0.075 * easeOutCubic(p);
    const dx = Math.sin(t * 2.1) * 5;
    const dy = Math.cos(t * 1.7) * 4;
    el('img1').style.transform = \`translate(\${dx.toFixed(2)}px, \${dy.toFixed(2)}px) scale(\${sc.toFixed(4)})\`;
  } else if (activeShot === 2) {
    const p = clamp((t - c.tCand) / Math.max(0.1, c.tShot3 - c.tCand), 0, 1);
    const sc = 1.02 + 0.07 * easeOutCubic(p);
    const dx = Math.sin(t * 2.4) * 4;
    el('img2').style.transform = \`translate(\${dx.toFixed(2)}px, 0px) scale(\${sc.toFixed(4)})\`;
    el('img2').style.filter = 'contrast(1.06) saturate(0.92)';
  } else if (activeShot === 3) {
    const p = clamp((t - c.tShot3) / Math.max(0.1, c.tBuzz - c.tShot3), 0, 1);
    el('phone3').style.transform = \`translateY(\${((1 - easeOutCubic(clamp(p * 3.2, 0, 1))) * 32).toFixed(2)}px)\`;
    const secs = Math.floor(t);
    el('recClock3').textContent = 'REC 00:0' + secs;
    el('recDot3').style.opacity = (Math.floor(t * 4) % 2 === 0) ? '1' : '0.35';

    const nearWe = c.weEvents.some((wt) => Math.abs(t - wt) < 0.24);
    for (let i = 0; i < 24; i++) {
      const shape = 0.45 + 0.55 * Math.abs(Math.sin(t * 11 + i * 0.52));
      const h = Math.round(14 + 72 * clamp(env * shape * (nearWe ? 1.25 : 0.95), 0.05, 1));
      waveBars[i].style.height = h + 'px';
      waveBars[i].style.background = nearWe ? '#ef4444' : '#22d3ee';
    }

    // Live transcript + crimson flag pill highlight
    const txBox = el('txBox3');
    txBox.innerHTML = '';
    for (const w of tCandWords) {
      if (w.start > t + 0.04) break;
      const clean = w.word.replace(/[^a-z]/g, '');
      if (clean === 'we') {
        const pill = document.createElement('span');
        pill.className = 'we-flag';
        pill.textContent = w.display.toUpperCase();
        txBox.appendChild(pill);
        txBox.appendChild(document.createTextNode(' '));
      } else {
        txBox.appendChild(document.createTextNode(w.display + ' '));
      }
    }

    const weHits = c.weEvents.filter((wt) => t >= wt - 0.02).length;
    el('weCount3').textContent = weHits + 'x';
    el('weNote3').textContent = weHits > 0 ? 'Team-hiding "we" detected' : 'Scanning ownership ratio...';
    const own = Math.round(62 - weHits * 8.67);
    el('ownScore3').textContent = String(own);
    el('ownScore3').style.color = own <= 46 ? '#f87171' : '#facc15';
    el('ownFill3').style.width = own + '%';
    el('ownFill3').style.background = own <= 46 ? '#ef4444' : '#facc15';
  } else if (activeShot === 4) {
    const dt = t - c.tBuzz;
    const p = clamp(dt / Math.max(0.1, c.tShot5 - c.tBuzz), 0, 1);
    const shake = dt < 0.22 ? Math.sin(dt * 85) * 16 * (1 - dt / 0.22) : 0;
    const sc = 1.05 + 0.09 * easeOutCubic(p);
    el('img4').style.transform = \`translate(\${shake.toFixed(2)}px, \${(shake * 0.4).toFixed(2)}px) scale(\${sc.toFixed(4)})\`;
  } else if (activeShot === 5) {
    const p = clamp((t - c.tShot5) / Math.max(0.1, c.tFix - c.tShot5), 0, 1);
    el('probeHero5').style.transform = \`translateY(\${((1 - easeOutCubic(clamp(p * 2.6, 0, 1))) * 24).toFixed(2)}px)\`;
  } else if (activeShot === 6) {
    const dur = Math.max(0.1, c.tHire - c.tFix);
    const p = clamp((t - c.tFix) / dur, 0, 1);
    // Strikethrough sweeps 0..100% between p=0.05..0.38
    const strikeP = easeOutCubic((p - 0.04) / 0.32);
    el('strike6').style.width = (strikeP * 100).toFixed(1) + '%';
    // Good card fades/pops cleanly
    const goodP = easeOutCubic((p - 0.18) / 0.35);
    el('goodCard6').style.opacity = clamp(0.35 + goodP * 0.65, 0.35, 1).toFixed(2);
    // Score counter flips 36 -> 93 between p=0.32..0.70 so viewer sees locked 93/100 cleanly
    const scoreP = easeOutCubic((p - 0.32) / 0.38);
    const curScore = Math.round(36 + (93 - 36) * scoreP);
    el('scoreNum6').textContent = String(curScore);
    const isHire = curScore >= 70;
    el('verdict6').className = isHire ? 'verdict-banner hire' : 'verdict-banner';
    el('scoreNum6').style.color = isHire ? '#6ee7b7' : '#fecaca';
    el('verdictKicker6').textContent = isHire ? '60/40 OWNERSHIP CALIBRATED' : 'CALIBRATING FIX...';
    el('verdictKicker6').style.color = isHire ? '#a7f3d0' : '#fca5a5';
    el('verdictTitle6').textContent = isHire ? 'STRONG HIRE' : 'STRONG NO HIRE';
    el('badge6').textContent = isHire ? 'BAR PASSED ✓' : 'AUDITING FIX...';

    const p1 = Math.round(36 + (96 - 36) * scoreP);
    const p2 = Math.round(22 + (94 - 22) * scoreP);
    el('p1txt6').textContent = p1 + '%';
    el('p1bar6').style.width = p1 + '%';
    el('p2txt6').textContent = p2 + '%';
    el('p2bar6').style.width = p2 + '%';
  } else if (activeShot === 7) {
    const p = clamp((t - c.tHire) / Math.max(0.1, c.tCta - c.tHire), 0, 1);
    const sc = 1.09 - 0.07 * easeOutCubic(p);
    el('img7').style.transform = \`scale(\${sc.toFixed(4)})\`;
    el('img7').style.filter = 'saturate(1.08) contrast(1.04)';
  } else if (activeShot === 8) {
    const dur = Math.max(0.1, STAGE.totalDur - c.tCta);
    const p = clamp((t - c.tCta) / dur, 0, 1);
    // Gentle smooth downward scroll across the real live roledrill-web.vercel.app Retina screenshot
    const scrollPx = -55 - 405 * easeOutCubic(clamp(p / 0.62, 0, 1));
    el('liveShot8').style.transform = \`translateY(\${scrollPx.toFixed(2)}px)\`;
    // Cursor glides onto Start Live Mic Drill cyan CTA button
    const curP = easeOutCubic(clamp((p - 0.22) / 0.44, 0, 1));
    const cx = 560 - (560 - 245) * curP;
    const cy = 620 + (768 - 620) * curP;
    el('cursor8').style.left = cx.toFixed(1) + 'px';
    el('cursor8').style.top = cy.toFixed(1) + 'px';
    // Click ripple after cursor arrives (p >= 0.70)
    const tapRing = el('tapRing8');
    if (p >= 0.7) {
      const rp = clamp((p - 0.7) / 0.28, 0, 1);
      tapRing.style.opacity = (1 - rp).toFixed(3);
      tapRing.style.transform = \`translate(-50%, -50%) scale(\${(0.4 + rp * 1.1).toFixed(3)})\`;
    } else {
      tapRing.style.opacity = '0';
    }
  }

  updateCaptions(t);

  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
};

Promise.all(
  Array.from(document.querySelectorAll('img')).map((img) =>
    img.complete ? img.decode().catch(() => {}) : new Promise((res) => { img.onload = () => img.decode().catch(() => {}).then(res); img.onerror = res; })
  )
).then(() => {
  window.__STAGE_READY__ = true;
});
</script>
</body>
</html>`;
}

async function createCdpSession(port) {
  const targetsRes = await fetch(`http://127.0.0.1:${port}/json/list`);
  const targets = await targetsRes.json();
  let page = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
  if (!page) {
    const newRes = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' });
    page = await newRes.json();
  }
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });

  let nextId = 1;
  const pending = new Map();
  const waiters = new Map();

  ws.addEventListener('message', (evt) => {
    const msg = JSON.parse(String(evt.data));
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(`CDP ${msg.error.code}: ${msg.error.message}`));
      else resolve(msg.result);
    } else if (msg.method && waiters.has(msg.method)) {
      const list = waiters.get(msg.method);
      waiters.delete(msg.method);
      for (const res of list) res(msg.params);
    }
  });

  function send(method, params = {}) {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  function onceEvent(method) {
    return new Promise((resolve) => {
      if (!waiters.has(method)) waiters.set(method, []);
      waiters.get(method).push(resolve);
    });
  }

  return { ws, send, onceEvent };
}

async function launchHeadlessChrome(profileDir) {
  await fs.mkdir(profileDir, { recursive: true });
  const proc = spawn(
    CHROME_BIN,
    [
      '--headless=new',
      '--remote-debugging-port=0',
      '--disable-gpu',
      '--hide-scrollbars',
      '--no-first-run',
      '--no-default-browser-check',
      `--window-size=${WIDTH},${HEIGHT}`,
      `--user-data-dir=${profileDir}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );

  const port = await new Promise((resolve, reject) => {
    let stderrBuf = '';
    const timer = setTimeout(() => {
      reject(new Error(`Timed out waiting for Chrome DevTools port. Stderr: ${stderrBuf.slice(-400)}`));
    }, 15000);
    proc.stderr.on('data', (chunk) => {
      stderrBuf += chunk.toString('utf8');
      const m = stderrBuf.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
      if (m) {
        clearTimeout(timer);
        resolve(Number(m[1]));
      }
    });
    proc.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited early (${code}). Stderr: ${stderrBuf.slice(-400)}`));
    });
  });

  return { proc, port };
}

async function renderFramesToMp4({ stageHtmlPath, finalAudioWav, totalDur, nFrames }) {
  const profileDir = path.join(TMP_DIR, 'chrome-profile');
  const { proc: chromeProc, port } = await launchHeadlessChrome(profileDir);

  const ffProc = spawn(
    'ffmpeg',
    [
      '-y',
      '-f',
      'image2pipe',
      '-vcodec',
      'mjpeg',
      '-r',
      String(FPS),
      '-i',
      'pipe:0',
      '-i',
      finalAudioWav,
      '-map',
      '0:v:0',
      '-map',
      '1:a:0',
      '-vf',
      'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
      '-c:v',
      'libx264',
      '-preset',
      'medium',
      '-crf',
      '18',
      '-pix_fmt',
      'yuv420p',
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-color_range',
      'tv',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-ar',
      '48000',
      '-ac',
      '2',
      '-movflags',
      '+faststart',
      '-t',
      totalDur.toFixed(3),
      OUT_MP4,
    ],
    { stdio: ['pipe', 'ignore', 'pipe'] },
  );

  let ffStderr = '';
  ffProc.stderr.on('data', (c) => {
    ffStderr += c.toString('utf8');
  });

  try {
    const cdp = await createCdpSession(port);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: WIDTH,
      height: HEIGHT,
      deviceScaleFactor: 1,
      mobile: false,
    });

    const loaded = cdp.onceEvent('Page.loadEventFired');
    await cdp.send('Page.navigate', { url: `file://${stageHtmlPath}` });
    await loaded;

    // Wait for all embedded PNG/JPEG data URIs to finish decoding
    for (let attempt = 0; attempt < 50; attempt += 1) {
      const ready = await cdp.send('Runtime.evaluate', {
        expression: 'Boolean(window.__STAGE_READY__)',
        returnByValue: true,
      });
      if (ready?.result?.value === true) break;
      await new Promise((r) => setTimeout(r, 50));
    }

    for (let f = 0; f < nFrames; f += 1) {
      const tSec = f / FPS;
      await cdp.send('Runtime.evaluate', {
        expression: `window.renderFrame(${tSec.toFixed(4)})`,
        awaitPromise: true,
      });
      const shot = await cdp.send('Page.captureScreenshot', {
        format: 'jpeg',
        quality: 94,
        optimizeForSpeed: true,
      });
      const jpegBuf = Buffer.from(shot.data, 'base64');
      if (!ffProc.stdin.write(jpegBuf)) {
        await new Promise((resolve) => ffProc.stdin.once('drain', resolve));
      }
    }

    ffProc.stdin.end();
    const ffExit = await new Promise((resolve) => ffProc.once('close', resolve));
    if (ffExit !== 0) {
      throw new Error(`ffmpeg mux exited ${ffExit}: ${ffStderr.slice(-600)}`);
    }
    try {
      cdp.ws.close();
    } catch {
      // ignore close errors
    }
  } finally {
    try {
      chromeProc.kill('SIGKILL');
    } catch {
      // ignore
    }
  }
}

async function main() {
  const preflight = preflightScriptGuard(TURNS);
  const deepgramKey = await loadEnvKey(DEEPGRAM_ENV_PATH, 'DEEPGRAM_API_KEY');

  try {
    await fs.access(LIVE_SHOT_PATH);
  } catch {
    throw new Error(`Missing live Retina capture at ${LIVE_SHOT_PATH}`);
  }

  await fs.mkdir(MEDIA_DIR, { recursive: true });
  await fs.mkdir(TMP_DIR, { recursive: true });

  const voiceRawWav = path.join(TMP_DIR, 'voice_raw.wav');
  const finalAudioWav = path.join(TMP_DIR, 'final_audio.wav');
  const stageHtmlPath = path.join(TMP_DIR, 'stage.html');

  const ttsMeta = await generateMultiSpeakerTts(deepgramKey, voiceRawWav);
  const dgRaw = await transcribeWithWordTimestamps(deepgramKey, voiceRawWav);
  const words = repairAsrWords(dgRaw.words, ttsMeta.turnStarts);
  const cues = findCueTimestamps(words, dgRaw.duration, ttsMeta.turnStarts);
  const totalDur = Number((dgRaw.duration + 0.85).toFixed(2));
  const nFrames = Math.ceil(totalDur * FPS);

  const { voiceClean } = await buildLayeredAudio(voiceRawWav, finalAudioWav, cues, totalDur);
  const rms = await computeRmsEnvelope30fps(voiceClean, nFrames);
  const chunks = buildCaptionChunks(words);

  const loadDataUri = async (filePath) => {
    const buf = await fs.readFile(filePath);
    return `data:image/png;base64,${buf.toString('base64')}`;
  };

  // Strict closed-mouth base PNGs ONLY (zero lip-sync swaps)
  const scenesB64 = {
    s1: await loadDataUri(path.join(SCENES_DIR, 's6_1_hook.png')),
    s2: await loadDataUri(path.join(SCENES_DIR, 's6_2_candidate.png')),
    s3: await loadDataUri(path.join(SCENES_DIR, 's6_3_stop.png')),
    s4: await loadDataUri(path.join(SCENES_DIR, 's6_4_hire.png')),
    s5: await loadDataUri(path.join(SCENES_DIR, 's6_4_hire.png')),
  };
  const liveShotB64 = await loadDataUri(LIVE_SHOT_PATH);

  const stageHtml = buildStageHtml({ scenesB64, liveShotB64, cues, words, chunks, rms, totalDur });
  await fs.writeFile(stageHtmlPath, stageHtml, 'utf8');

  const t0 = Date.now();
  await renderFramesToMp4({ stageHtmlPath, finalAudioWav, totalDur, nFrames });
  const renderElapsedSec = Number(((Date.now() - t0) / 1000).toFixed(2));

  const { stdout: probeJson } = await execFileAsync('ffprobe', [
    '-v',
    'quiet',
    '-print_format',
    'json',
    '-show_format',
    '-show_streams',
    OUT_MP4,
  ]);
  const probe = JSON.parse(probeJson);

  // Extract 8 midpoint verification frames (one per shot)
  const shotBounds = [
    [0, cues.tCand],
    [cues.tCand, cues.tShot3],
    [cues.tShot3, cues.tBuzz],
    [cues.tBuzz, cues.tShot5],
    [cues.tShot5, cues.tFix],
    [cues.tFix, cues.tHire],
    [cues.tHire, cues.tCta],
    [cues.tCta, totalDur],
  ];
  const verifyFrames = [];
  for (let i = 0; i < shotBounds.length; i += 1) {
    const [a, b] = shotBounds[i];
    const mid = (i === 5) ? a + (b - a) * 0.72 : (i === 7 ? a + (b - a) * 0.78 : (a + b) * 0.5);
    const outPng = path.join(TMP_DIR, `verify_shot_${i + 1}.png`);
    await execFileAsync('ffmpeg', [
      '-y',
      '-ss',
      mid.toFixed(3),
      '-i',
      OUT_MP4,
      '-frames:v',
      '1',
      outPng,
    ]);
    verifyFrames.push({ shot: i + 1, ts: Number(mid.toFixed(2)), path: outPng });
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        preflight,
        output: OUT_MP4,
        renderElapsedSec,
        nFrames,
        durationSec: totalDur,
        cues,
        transcript: words.map((w) => w.display).join(' '),
        verifyFrames,
        probe,
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
