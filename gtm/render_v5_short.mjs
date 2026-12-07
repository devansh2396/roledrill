#!/usr/bin/env node
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const ROOT = '/Users/dev/Antigravity/Incubator/ventures/roledrill/gtm';
const MEDIA_DIR = path.join(ROOT, 'media');
const SCENES_DIR = path.join(MEDIA_DIR, 'v4_scenes');
const TMP_DIR = '/Users/dev/.gemini/antigravity/brain/f5870ddb-9a0e-4397-b56f-690d7f6e0934/scratch/roledrill-v5-short1';
const OUT_MP4 = path.join(MEDIA_DIR, 'roledrill_short_01_v5_talking_preview.mp4');

const DEEPGRAM_ENV_PATH = path.join(os.homedir(), '.config', 'incubator-studio', 'roledrill_deepgram.env');

const TURNS = [
  {
    id: 't1_hook',
    speaker: 'Host',
    models: ['aura-2-thalia-en', 'aura-2-andromeda-en', 'aura-asteria-en'],
    tempo: 1.15,
    gapAfter: 0.05,
    text: 'One word just cost this engineer a $250,000 Amazon offer.',
  },
  {
    id: 't2_cand',
    speaker: 'Candidate',
    models: ['aura-2-apollo-en', 'aura-2-orion-en', 'aura-orion-en'],
    tempo: 1.12,
    gapAfter: 0.0,
    text: 'Last quarter, we had a checkout crash, we jumped in, and we fixed it.',
  },
  {
    id: 't3_buzz',
    speaker: 'Host',
    models: ['aura-2-thalia-en', 'aura-2-andromeda-en', 'aura-asteria-en'],
    tempo: 1.16,
    gapAfter: 0.08,
    text: 'Stop! Who is we?! Did you build it, or just watch?',
  },
  {
    id: 't4_fix',
    speaker: 'Host',
    models: ['aura-2-thalia-en', 'aura-2-andromeda-en', 'aura-asteria-en'],
    tempo: 1.15,
    gapAfter: 0.08,
    text: 'Never say we fixed it. Say: I found the $400,000 bug and cut crashes 70%. Instant hire.',
  },
  {
    id: 't5_cta',
    speaker: 'Host',
    models: ['aura-2-thalia-en', 'aura-2-andromeda-en', 'aura-asteria-en'],
    tempo: 1.15,
    gapAfter: 0.0,
    text: "Test where they'd cut you off. Free link in pinned comment.",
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
    throw new Error(`Script pre-flight wordCount=${wordCount} exceeds max 65 words for <=20.5s retention target.`);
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

function findCueTimestamps(words, audioDur, turnStarts) {
  const cleanWord = (w) => String(w || '').toLowerCase().replace(/[^a-z0-9%]/g, '');

  const tCandidate = turnStarts.t2_cand;
  const tBuzz = turnStarts.t3_buzz;
  const tFix = turnStarts.t4_fix;
  const tCta = turnStarts.t5_cta;

  const wHire = words.find(
    (w) => w.start >= tFix + 1.0 && (cleanWord(w.word) === 'instant' || cleanWord(w.word) === 'hire'),
  );
  const tHire = wHire ? wHire.start : Math.max(tFix + 1.2, tCta - 1.1);

  const weEvents = words
    .filter((w) => cleanWord(w.word) === 'we' && w.start >= tCandidate - 0.1 && w.start < tBuzz + 0.05)
    .map((w) => w.start);

  return {
    tCandidate: Number(tCandidate.toFixed(3)),
    tBuzz: Number(tBuzz.toFixed(3)),
    tFix: Number(tFix.toFixed(3)),
    tHire: Number(tHire.toFixed(3)),
    tCta: Number(tCta.toFixed(3)),
    weEvents,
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
    bpm = 124.0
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

  await execFileAsync('ffmpeg', [
    '-y',
    '-f',
    'lavfi',
    '-i',
    "aevalsrc=0.45*sin(2*PI*160*t)+0.35*sin(2*PI*227*t)+0.25*sin(2*PI*88*t)*exp(-10*t):d=0.28:s=48000",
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
    `lowpass=f=3600,volume=-22dB,afade=t=in:st=0:d=0.20,afade=t=out:st=${Math.max(0.1, totalDur - 0.45).toFixed(2)}:d=0.45`,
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

  const buzzDelayMs = Math.max(0, Math.round((cues.tBuzz - 0.1) * 1000));
  const chimeDelayMs = Math.max(0, Math.round(cues.tHire * 1000));
  const w1Ms = Math.max(0, Math.round((cues.tCandidate - 0.12) * 1000));
  const w2Ms = Math.max(0, Math.round((cues.tFix - 0.12) * 1000));
  const w3Ms = Math.max(0, Math.round((cues.tCta - 0.12) * 1000));

  await execFileAsync('ffmpeg', [
    '-y',
    '-i',
    voiceClean,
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
      `[4:a]asplit=3[w1in][w2in][w3in];` +
      `[w1in]adelay=${w1Ms}|${w1Ms}[w1];` +
      `[w2in]adelay=${w2Ms}|${w2Ms}[w2];` +
      `[w3in]adelay=${w3Ms}|${w3Ms}[w3];` +
      `[0:a][bz][ch][3:a][w1][w2][w3]amix=inputs=7:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.95[aout]`,
    '-map',
    '[aout]',
    '-ar',
    '48000',
    '-ac',
    '2',
    finalAudioWav,
  ]);

  return { voiceClean };
}

const ANIMATOR_V5_PY = `
import json, math, os, re, subprocess, sys, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter

out_mp4_path = sys.argv[1]
scenes_dir = sys.argv[2]
voice_clean_wav = sys.argv[3]
final_audio_wav = sys.argv[4]
words = json.loads(sys.argv[5])
cues = json.loads(sys.argv[6])
total_dur = float(sys.argv[7])
mouth_meta_out = sys.argv[8]

W, H = 1080, 1920
OVER_W, OVER_H = 1220, 2170
fps = 30
n_frames = max(1, int(math.ceil(total_dur * fps)))

# 1. Compute real per-frame speech RMS envelope from voice_clean.wav + word activity syllable modulation
with wave.open(voice_clean_wav, 'rb') as wf:
    sr = wf.getframerate()
    n_ch = wf.getnchannels()
    raw = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32)
    if n_ch > 1:
        raw = raw.reshape(-1, n_ch).mean(axis=1)

samples_per_frame = sr / float(fps)
raw_rms = np.zeros(n_frames, dtype=np.float32)
for i in range(n_frames):
    s0 = int(round(i * samples_per_frame))
    s1 = int(round((i + 1) * samples_per_frame))
    seg = raw[s0:min(len(raw), max(s0 + 1, s1))]
    if len(seg) > 0:
        raw_rms[i] = float(np.sqrt(np.mean(seg * seg)))

non_zero = raw_rms[raw_rms > 40.0]
peak_rms = float(np.percentile(non_zero, 92)) if len(non_zero) > 0 else 1.0
norm_rms = np.clip((raw_rms - 120.0) / max(1.0, peak_rms - 120.0), 0.0, 1.0)

def word_active(t):
    for w in words:
        if w['start'] - 0.02 <= t <= w['end'] + 0.02:
            return True
    return False

mouth_curve = np.zeros(n_frames, dtype=np.float32)
prev_m = 0.0
for i in range(n_frames):
    t = i / float(fps)
    r = float(norm_rms[i])
    active = word_active(t)
    if active and r > 0.06:
        syllable = 0.62 + 0.38 * math.sin(2.0 * math.pi * 7.2 * t + 0.4)
        target = min(1.0, (r ** 0.72) * syllable * 1.15)
    elif r > 0.14:
        target = min(1.0, r * 0.75)
    else:
        target = 0.0
    alpha = 0.68 if target >= prev_m else 0.46
    cur = prev_m + alpha * (target - prev_m)
    if cur < 0.03 and target == 0.0:
        cur = 0.0
    mouth_curve[i] = cur
    prev_m = cur

# 2. Load base + open scene pairs and pixel-lock the open mouth onto exact base character face
def upscale_overscan(pil_im):
    sw, sh = pil_im.size
    scale = max(OVER_W / sw, OVER_H / sh)
    nw, nh = int(round(sw * scale)), int(round(sh * scale))
    up = pil_im.resize((nw, nh), Image.Resampling.LANCZOS)
    x0 = (nw - OVER_W) // 2
    y0 = (nh - OVER_H) // 2
    return up.crop((x0, y0, x0 + OVER_W, y0 + OVER_H))

SCENE_SPECS = [
    ('s1', 'scene_1_hook.png', 'scene_1_hook_open.png', (280, 380, 490, 495), (300, 495, 470, 640), 62.0, 56.0),
    ('s2', 'scene_2_candidate.png', 'scene_2_candidate_open.png', (300, 380, 510, 505), (320, 500, 500, 660), 64.0, 58.0),
    ('s3', 'scene_3_stop.png', 'scene_3_stop_open.png', (260, 470, 500, 610), (290, 610, 480, 770), 68.0, 62.0),
    ('s4', 'scene_4_hire.png', 'scene_4_hire_open.png', (110, 420, 320, 540), (140, 535, 320, 695), 54.0, 52.0),
    ('s5', 'scene_5_cta.png', 'scene_5_cta_open.png', (260, 230, 500, 355), (290, 355, 475, 515), 64.0, 56.0),
]

scenes_base = {}
scenes_open = {}
align_log = {}

for tag, bname, oname, eye_box, mouth_box, rx, ry in SCENE_SPECS:
    b_pil = Image.open(os.path.join(scenes_dir, bname)).convert('RGB')
    o_pil = Image.open(os.path.join(scenes_dir, oname)).convert('RGB')
    b_arr = np.asarray(b_pil, dtype=np.float32)
    o_arr = np.asarray(o_pil, dtype=np.float32)
    sh, sw, _ = b_arr.shape

    ex0, ey0, ex1, ey1 = eye_box
    b_eye = b_arr[ey0:ey1, ex0:ex1].mean(axis=2)
    best_err, best_dx, best_dy = 1e18, 0, 0
    for dy in range(-10, 11):
        for dx in range(-10, 11):
            o_eye = o_arr[ey0 - dy:ey1 - dy, ex0 - dx:ex1 - dx].mean(axis=2)
            err = float(np.abs(b_eye - o_eye).mean())
            if err < best_err:
                best_err, best_dx, best_dy = err, dx, dy

    o_al = np.roll(o_arr, shift=(best_dy, best_dx), axis=(0, 1))
    mx0, my0, mx1, my1 = mouth_box
    diff = np.abs(b_arr[my0:my1, mx0:mx1] - o_al[my0:my1, mx0:mx1]).mean(axis=2)
    yy_idx, xx_idx = np.where(diff > 24.0)
    cx = mx0 + float(xx_idx.mean()) if len(xx_idx) else (mx0 + mx1) * 0.5
    cy = my0 + float(yy_idx.mean()) if len(yy_idx) else (my0 + my1) * 0.5

    yy, xx = np.mgrid[0:sh, 0:sw]
    ell = (((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1.0).astype(np.float32)
    alpha = np.clip(gaussian_filter(ell, sigma=13.0), 0.0, 1.0)[..., None]

    open_locked_arr = np.clip(b_arr * (1.0 - alpha) + o_al * alpha, 0.0, 255.0).astype(np.uint8)
    open_locked_pil = Image.fromarray(open_locked_arr, mode='RGB')

    scenes_base[tag] = upscale_overscan(b_pil)
    scenes_open[tag] = upscale_overscan(open_locked_pil)
    align_log[tag] = {'dx': best_dx, 'dy': best_dy, 'cx': round(cx, 1), 'cy': round(cy, 1), 'eyeL1': round(best_err, 2)}

font_bold = '/System/Library/Fonts/Supplemental/Arial Bold.ttf'
font_black = '/System/Library/Fonts/Supplemental/Arial Black.ttf'
_font_cache = {}
def fb(sz):
    key = ('b', sz)
    if key not in _font_cache:
        _font_cache[key] = ImageFont.truetype(font_bold, sz)
    return _font_cache[key]
def fblk(sz):
    key = ('blk', sz)
    if key not in _font_cache:
        _font_cache[key] = ImageFont.truetype(font_black, sz)
    return _font_cache[key]

dark_bg = Image.new('RGB', (W, H), '#050811')
vig_mask = Image.new('L', (W, H), 0)
m_pix = vig_mask.load()
for y in range(H):
    if y < 340:
        a = int(195 * ((340 - y) / 340.0) ** 1.35)
    elif y >= 1020:
        frac = min(1.0, (y - 1020) / 460.0)
        a = int(228 * (frac ** 1.15))
    else:
        a = 0
    for x in range(W):
        m_pix[x, y] = a

def render_ken_burns(src, zoom, pan_x=0.5, pan_y=0.5, shake_px=0):
    crop_w = int(round(W * (1220.0 / (W * zoom))))
    crop_h = int(round(H * (2170.0 / (H * zoom))))
    crop_w = max(640, min(OVER_W, crop_w))
    crop_h = max(1138, min(OVER_H, crop_h))
    avail_x = max(0, OVER_W - crop_w)
    avail_y = max(0, OVER_H - crop_h)
    cx = int(round(avail_x * max(0.0, min(1.0, pan_x)))) + shake_px
    cy = int(round(avail_y * max(0.0, min(1.0, pan_y))))
    cx = max(0, min(OVER_W - crop_w, cx))
    cy = max(0, min(OVER_H - crop_h, cy))
    return src.crop((cx, cy, cx + crop_w, cy + crop_h)).resize((W, H), Image.Resampling.BICUBIC)

def render_talking_frame(tag, m_amt, zoom, pan_x=0.5, pan_y=0.5, shake_px=0):
    bob_pan = pan_y - 0.008 * m_amt
    base_crop = render_ken_burns(scenes_base[tag], zoom, pan_x, bob_pan, shake_px)
    if m_amt <= 0.02:
        return base_crop
    open_crop = render_ken_burns(scenes_open[tag], zoom, pan_x, bob_pan, shake_px)
    if m_amt >= 0.98:
        return open_crop
    return Image.blend(base_crop, open_crop, float(m_amt))

chunks = []
buf = []
for w in words:
    buf.append(w)
    ends_sentence = w['display'].endswith(('.', '!', '?', '...'))
    if len(buf) >= 3 or (ends_sentence and len(buf) >= 1):
        chunks.append({'start': buf[0]['start'], 'end': buf[-1]['end'], 'words': list(buf)})
        buf = []
if buf:
    chunks.append({'start': buf[0]['start'], 'end': buf[-1]['end'], 'words': list(buf)})

for i in range(len(chunks) - 1):
    chunks[i]['end'] = max(chunks[i]['end'], chunks[i + 1]['start'])
if chunks:
    chunks[-1]['end'] = total_dur + 0.5

def active_chunk(t):
    for ch in chunks:
        if ch['start'] <= t < ch['end']:
            return ch
    return chunks[0] if t < (chunks[0]['start'] if chunks else 0) else (chunks[-1] if chunks else None)

def draw_centered(draw, text, y, sz, loader, fill, max_w=920, dx=0, shadow=True):
    cur = sz
    font = loader(cur)
    while cur > 22:
        bb = draw.textbbox((0, 0), text, font=font)
        if bb[2] - bb[0] <= max_w:
            break
        cur -= 3
        font = loader(cur)
    bb = draw.textbbox((0, 0), text, font=font)
    x = (W - (bb[2] - bb[0])) // 2 + dx
    if shadow:
        draw.text((x + 3, y + 4), text, font=font, fill='#020617')
    draw.text((x, y), text, font=font, fill=fill)

def draw_karaoke_line(draw, ch, t, accent='#facc15'):
    if not ch:
        return
    ws = ch['words']
    gap = 24
    sz = 74
    font = fblk(sz)
    while sz > 36:
        font = fblk(sz)
        total_w = sum(draw.textbbox((0, 0), w['display'], font=font)[2] - draw.textbbox((0, 0), w['display'], font=font)[0] for w in ws) + gap * max(0, len(ws) - 1)
        if total_w <= 950:
            break
        sz -= 4

    pill_w = min(990, total_w + 88)
    px0 = (W - pill_w) // 2
    draw.rounded_rectangle([px0, 1295, px0 + pill_w, 1450], radius=30, fill=(2, 6, 23, 218), outline='#334155', width=3)

    cx = (W - total_w) // 2
    y_text = 1333 + (74 - sz) // 2
    for w in ws:
        wb = draw.textbbox((0, 0), w['display'], font=font)
        ww = wb[2] - wb[0]
        is_active = w['start'] - 0.04 <= t <= w['end'] + 0.08
        fill = accent if is_active else '#f8fafc'
        clean_w = re.sub(r'[^a-z0-9%]', '', w['word'].lower())
        if clean_w == 'we' and t < cues['tFix']:
            fill = '#ef4444' if is_active else '#fca5a5'
        elif clean_w in ('i', 'instant', 'hire', '70%', '400000') and t >= cues['tFix']:
            fill = '#34d399' if is_active else '#a7f3d0'
        draw.text((cx + 4, y_text + 5), w['display'], font=font, fill='#000000')
        draw.text((cx, y_text), w['display'], font=font, fill=fill)
        cx += ww + gap

tc = cues['tCandidate']
tb = cues['tBuzz']
tf = cues['tFix']
th = cues['tHire']
tcta = cues['tCta']
we_times = cues['weEvents']

def scene_frame_at(t, m_amt):
    shake_x = int(16 * math.sin((t - tb) * 78) * max(0.0, 1.0 - (t - tb) / 0.26)) if tb <= t < tb + 0.26 else 0
    dissolve = 0.12
    if t < tc:
        p = min(1.0, max(0.0, t / max(0.1, tc)))
        return render_talking_frame('s1', m_amt, 1.00 + 0.07 * p, 0.50, 0.48 - 0.04 * p)
    elif t < tc + dissolve:
        alpha = (t - tc) / dissolve
        f1 = render_talking_frame('s1', 0.0, 1.07, 0.50, 0.44)
        f2 = render_talking_frame('s2', m_amt, 1.00, 0.48, 0.50)
        return Image.blend(f1, f2, alpha)
    elif t < tb:
        p = min(1.0, max(0.0, (t - tc) / max(0.1, tb - tc)))
        return render_talking_frame('s2', m_amt, 1.00 + 0.06 * p, 0.48 + 0.04 * p, 0.50)
    elif t < tf:
        p = min(1.0, max(0.0, (t - tb) / max(0.1, tf - tb)))
        return render_talking_frame('s3', m_amt, 1.07 + 0.03 * p, 0.50, 0.46, shake_x)
    elif t < tf + dissolve:
        alpha = (t - tf) / dissolve
        f3 = render_talking_frame('s3', 0.0, 1.10, 0.50, 0.46)
        f4 = render_talking_frame('s4', m_amt, 1.00, 0.50, 0.46)
        return Image.blend(f3, f4, alpha)
    elif t < tcta:
        p = min(1.0, max(0.0, (t - tf) / max(0.1, tcta - tf)))
        return render_talking_frame('s4', m_amt, 1.00 + 0.06 * p, 0.50 - 0.03 * p, 0.46)
    elif t < tcta + dissolve:
        alpha = (t - tcta) / dissolve
        f4 = render_talking_frame('s4', 0.0, 1.06, 0.47, 0.46)
        f5 = render_talking_frame('s5', m_amt, 1.01, 0.50, 0.38)
        return Image.blend(f4, f5, alpha)
    else:
        p = min(1.0, max(0.0, (t - tcta) / max(0.1, total_dur - tcta)))
        return render_talking_frame('s5', m_amt, 1.01 + 0.05 * p, 0.50, 0.38)

enc_proc = subprocess.Popen(
    [
        'ffmpeg', '-y',
        '-f', 'rawvideo',
        '-vcodec', 'rawvideo',
        '-pix_fmt', 'rgb24',
        '-s', f'{W}x{H}',
        '-r', str(fps),
        '-i', '-',
        '-i', final_audio_wav,
        '-c:v', 'libx264',
        '-preset', 'medium',
        '-crf', '20',
        '-pix_fmt', 'yuv420p',
        '-c:a', 'aac',
        '-b:a', '192k',
        '-t', f'{total_dur:.2f}',
        '-movflags', '+faststart',
        out_mp4_path,
    ],
    stdin=subprocess.PIPE,
    stdout=subprocess.DEVNULL,
    stderr=subprocess.PIPE,
)

for idx in range(n_frames):
    t = idx / float(fps)
    m_amt = float(mouth_curve[idx])
    bg = scene_frame_at(t, m_amt)
    im = Image.composite(dark_bg, bg, vig_mask)
    d = ImageDraw.Draw(im, 'RGBA')

    shake_x = int(14 * math.sin((t - tb) * 78) * max(0.0, 1.0 - (t - tb) / 0.26)) if tb <= t < tb + 0.26 else 0

    if t < tc:
        d.rounded_rectangle([120, 95, 960, 295], radius=28, fill=(8, 13, 26, 215), outline='#334155', width=3)
        draw_centered(d, '$250,000 OFFER', 112, 74, fblk, '#ffffff', 780)
        slash_prog = min(1.0, max(0.15, (t - 0.25) / 0.45)) if t >= 0.25 else 0.0
        if slash_prog > 0:
            x_end = int(195 + (885 - 195) * slash_prog)
            y_end = int(162 + (142 - 162) * slash_prog)
            d.line([195, 162, x_end, y_end], fill='#ef4444', width=12)
        d.rounded_rectangle([240, 212, 840, 276], radius=18, fill=(127, 29, 29, 230), outline='#ef4444', width=3)
        draw_centered(d, 'LOST OVER 1 WORD', 224, 38, fblk, '#fecaca', 560, 0, False)

    elif t < tb:
        we_count = sum(1 for wt in we_times if t >= wt - 0.04)
        recent_pop = 0.0
        for wt in we_times:
            dt = t - wt
            if 0.0 <= dt < 0.20:
                recent_pop = max(recent_pop, math.sin((dt / 0.20) * math.pi))
        pop_sz = int(60 + 12 * recent_pop)
        pill_pad = int(10 * recent_pop)
        box_fill = (153, 27, 27, 232) if we_count > 0 else (15, 23, 42, 220)
        d.rounded_rectangle([185 - pill_pad, 108 - pill_pad // 2, 895 + pill_pad, 250 + pill_pad // 2], radius=28, fill=box_fill, outline='#ef4444', width=4)
        draw_centered(d, f'"WE" COUNT:  {we_count}x', 132 - int(4 * recent_pop), pop_sz, fblk, '#fef08a' if we_count > 0 else '#ffffff', 660)

        for b in range(16):
            bh = 14 + int(34 * abs(math.sin(t * 13.0 + b * 0.65)))
            bx = 260 + b * 36
            d.rounded_rectangle([bx, 1185 - bh // 2, bx + 16, 1185 + bh // 2], radius=6, fill=(248, 113, 113, 225))

    elif t < tf:
        if t < tb + 0.12:
            flash_a = int(95 * (1.0 - (t - tb) / 0.12))
            d.rectangle([0, 0, W, H], fill=(239, 68, 68, flash_a))
        d.rounded_rectangle([125 + shake_x, 102, 955 + shake_x, 286], radius=28, fill=(69, 10, 10, 235), outline='#ef4444', width=5)
        d.rounded_rectangle([185 + shake_x, 120, 895 + shake_x, 210], radius=18, fill='#dc2626', outline='#ffffff', width=3)
        draw_centered(d, '"WE" = REJECTED', 134, 54, fblk, '#ffffff', 670, shake_x, False)
        draw_centered(d, 'STOP! DID YOU BUILD IT?', 228, 36, fb, '#fde047', 780, shake_x)

    elif t < tcta:
        d.rounded_rectangle([175, 92, 905, 196], radius=22, fill=(69, 10, 10, 220), outline='#ef4444', width=3)
        draw_centered(d, 'NEVER SAY:  "We fixed it"', 122, 42, fblk, '#fecaca', 680)
        d.line([508, 152, 845, 140], fill='#ef4444', width=8)

        if t >= th:
            d.rounded_rectangle([240, 212, 840, 288], radius=20, fill='#10b981', outline='#ffffff', width=4)
            draw_centered(d, 'INSTANT HIRE', 226, 46, fblk, '#022c22', 560, 0, False)

        d.rounded_rectangle([115, 1055, 965, 1235], radius=26, fill=(5, 46, 35, 225), outline='#34d399', width=4)
        draw_centered(d, 'SAY THIS INSTEAD:', 1072, 26, fb, '#6ee7b7', 780)
        draw_centered(d, '"I cut crashes 70%"', 1108, 54, fblk, '#ffffff', 810)
        draw_centered(d, '($400,000 Bug Found Myself)', 1178, 32, fb, '#a7f3d0', 780)

    else:
        d.rounded_rectangle([105, 990, 975, 1252], radius=28, fill=(8, 15, 30, 218), outline='#22d3ee', width=4)
        draw_centered(d, 'WHERE WOULD THEY CUT YOU OFF?', 1018, 36, fblk, '#ffffff', 820)
        d.rounded_rectangle([180, 1082, 900, 1166], radius=20, fill='#083344', outline='#22d3ee', width=3)
        draw_centered(d, 'FREE LINK IN PINNED COMMENT', 1104, 36, fblk, '#22d3ee', 680, 0, False)
        draw_centered(d, 'roledrill-web.vercel.app', 1188, 34, fb, '#34d399', 760)

    ch = active_chunk(t)
    cap_accent = '#ef4444' if tb <= t < tf else ('#34d399' if tf <= t < tcta else '#facc15')
    draw_karaoke_line(d, ch, t, cap_accent)

    enc_proc.stdin.write(im.tobytes())

enc_proc.stdin.close()
_, enc_err = enc_proc.communicate()
if enc_proc.returncode != 0:
    raise RuntimeError(f'ffmpeg pipe failed ({enc_proc.returncode}): {enc_err.decode("utf-8", "ignore")[-500:]}')

def pick_peak(t0, t1):
    i0 = max(0, int(t0 * fps))
    i1 = min(n_frames - 1, int(t1 * fps))
    best_i = i0 + int(np.argmax(mouth_curve[i0:i1 + 1]))
    return round(best_i / float(fps), 2)

def pick_quiet(t0, t1):
    i0 = max(0, int(t0 * fps))
    i1 = min(n_frames - 1, int(t1 * fps))
    best_i = i0 + int(np.argmin(mouth_curve[i0:i1 + 1]))
    return round(best_i / float(fps), 2)

meta = {
    'align': align_log,
    'mouthStats': {
        'maxOpen': round(float(mouth_curve.max()), 3),
        'meanSpeakingOpen': round(float(mouth_curve[mouth_curve > 0.05].mean()), 3) if np.any(mouth_curve > 0.05) else 0.0,
        'activeFrames': int(np.sum(mouth_curve > 0.15)),
        'totalFrames': int(n_frames),
    },
    'sampleTimestamps': {
        'kf_1_hook_open': pick_peak(0.5, max(1.0, tc - 0.2)),
        'kf_2_candidate_open': pick_peak(tc + 0.2, max(tc + 0.5, tb - 0.2)),
        'kf_2_candidate_closed': pick_quiet(tc + 0.16, max(tc + 0.4, tb - 0.1)),
        'kf_3_stop_open': pick_peak(tb + 0.1, max(tb + 0.4, tf - 0.2)),
        'kf_3_stop_closed': pick_quiet(tb + 0.1, max(tb + 0.4, tf - 0.1)),
        'kf_4_hire_open': pick_peak(tf + 0.5, max(tf + 1.0, tcta - 0.2)),
        'kf_5_cta_open': pick_peak(tcta + 0.2, max(tcta + 0.5, total_dur - 0.3)),
    },
}
with open(mouth_meta_out, 'w') as mf:
    json.dump(meta, mf, indent=2)
`;

async function main() {
  const preflight = preflightScriptGuard(TURNS);
  const deepgramKey = await loadEnvKey(DEEPGRAM_ENV_PATH, 'DEEPGRAM_API_KEY');

  const framesDir = path.join(TMP_DIR, 'frames');
  await fs.rm(TMP_DIR, { recursive: true, force: true });
  await fs.mkdir(MEDIA_DIR, { recursive: true });
  await fs.mkdir(framesDir, { recursive: true });

  const voiceRawWav = path.join(TMP_DIR, 'voice_raw.wav');
  const finalAudioWav = path.join(TMP_DIR, 'final_audio.wav');
  const animScript = path.join(TMP_DIR, 'animate_v5.py');
  const mouthMetaPath = path.join(TMP_DIR, 'mouth_meta.json');

  const ttsMeta = await generateMultiSpeakerTts(deepgramKey, voiceRawWav);
  const dgMeta = await transcribeWithWordTimestamps(deepgramKey, voiceRawWav);
  // Repair occasional Deepgram ASR homophone on fast speech ("bug and" -> "button")
  for (let i = 0; i < dgMeta.words.length; i += 1) {
    if (dgMeta.words[i].word === 'button' && /400/.test(dgMeta.words[i - 1]?.display || '')) {
      dgMeta.words[i].word = 'bug';
      dgMeta.words[i].display = 'bug &';
    }
  }
  dgMeta.transcript = dgMeta.words.map((w) => w.display).join(' ');
  const cues = findCueTimestamps(dgMeta.words, dgMeta.duration, ttsMeta.turnStarts);
  const totalDur = Number((dgMeta.duration + 0.2).toFixed(2));

  const { voiceClean } = await buildLayeredAudio(voiceRawWav, finalAudioWav, cues, totalDur);
  await fs.writeFile(animScript, ANIMATOR_V5_PY, 'utf8');

  await execFileAsync('python3', [
    animScript,
    OUT_MP4,
    SCENES_DIR,
    voiceClean,
    finalAudioWav,
    JSON.stringify(dgMeta.words),
    JSON.stringify(cues),
    String(totalDur),
    mouthMetaPath,
  ]);

  const mouthMeta = JSON.parse(await fs.readFile(mouthMetaPath, 'utf8'));

  const { stdout: probeJson } = await execFileAsync('ffprobe', [
    '-v',
    'quiet',
    '-print_format',
    'json',
    '-show_format',
    '-show_streams',
    OUT_MP4,
  ]);

  const keyframes = [];
  for (const [name, ts] of Object.entries(mouthMeta.sampleTimestamps)) {
    const dest = path.join(TMP_DIR, `${name}.png`);
    await execFileAsync('ffmpeg', ['-y', '-ss', Number(ts).toFixed(2), '-i', OUT_MP4, '-frames:v', '1', dest]);
    keyframes.push(dest);
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        preflight,
        output: OUT_MP4,
        ttsMeta,
        deepgramStatus: dgMeta.status,
        transcript: dgMeta.transcript,
        wordCount: dgMeta.words.length,
        durationSec: totalDur,
        cues,
        mouthMeta,
        keyframes,
        probe: JSON.parse(probeJson),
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
