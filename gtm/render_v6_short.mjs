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
const TMP_DIR = '/Users/dev/.gemini/antigravity/brain/f5870ddb-9a0e-4397-b56f-690d7f6e0934/scratch/roledrill-v6-short1';
const OUT_MP4 = path.join(MEDIA_DIR, 'roledrill_short_01_v6_rhubarb_preview.mp4');
const RHUBARB_BIN = path.join(os.homedir(), '.local', 'share', 'rhubarb-lip-sync', 'Rhubarb-Lip-Sync-1.14.0-macOS', 'rhubarb');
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

async function runRhubarbAlignment(voiceCleanWav) {
  const mono16kWav = path.join(TMP_DIR, 'voice_rhubarb_16k.wav');
  const dialogTxt = path.join(TMP_DIR, 'dialog.txt');
  const rhubarbJson = path.join(TMP_DIR, 'rhubarb.json');

  await execFileAsync('ffmpeg', [
    '-y',
    '-i',
    voiceCleanWav,
    '-ar',
    '16000',
    '-ac',
    '1',
    '-c:a',
    'pcm_s16le',
    mono16kWav,
  ]);

  await fs.writeFile(dialogTxt, TURNS.map((t) => t.text).join('\n') + '\n', 'utf8');

  await execFileAsync(
    RHUBARB_BIN,
    ['-r', 'phonetic', '-f', 'json', '--extendedShapes', 'GHX', '--dialogFile', dialogTxt, '-o', rhubarbJson, mono16kWav],
    { timeout: 60000 },
  );

  const parsed = JSON.parse(await fs.readFile(rhubarbJson, 'utf8'));
  const mouthCues = parsed?.mouthCues || [];
  if (!Array.isArray(mouthCues) || mouthCues.length < 40) {
    throw new Error(`Rhubarb returned unexpectedly sparse mouthCues (${mouthCues.length})`);
  }
  const shapeCounts = {};
  for (const cue of mouthCues) {
    shapeCounts[cue.value] = (shapeCounts[cue.value] || 0) + 1;
  }
  return { rhubarbJson, cueCount: mouthCues.length, shapeCounts, mouthCues };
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

const ANIMATOR_V6_PY = `
import json, math, os, re, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter

out_mp4_path = sys.argv[1]
scenes_dir = sys.argv[2]
rhubarb_json_path = sys.argv[3]
final_audio_wav = sys.argv[4]
words = json.loads(sys.argv[5])
cues = json.loads(sys.argv[6])
total_dur = float(sys.argv[7])
qc_strip_out = sys.argv[8]
kf_flip_out = sys.argv[9]
kf_before_out = sys.argv[10]
kf_blink_out = sys.argv[11]
meta_out = sys.argv[12]

W, H = 1080, 1920
OVER_W, OVER_H = 1220, 2170
fps = 30
n_frames = max(1, int(math.ceil(total_dur * fps)))

# 1. Load Rhubarb mouthCues and map cleanly to 4 discrete shapes (+0.025s visual anticipation lead)
with open(rhubarb_json_path, 'r') as rf:
    rhubarb_cues = json.load(rf).get('mouthCues', [])

SHAPE_TO_VISEME = {
    'X': 'closed',
    'A': 'closed',
    'B': 'mid',
    'G': 'mid',
    'H': 'mid',
    'C': 'open',
    'D': 'open',
    'E': 'round',
    'F': 'round',
}

def rhubarb_at(t):
    for cue in rhubarb_cues:
        if cue['start'] <= t < cue['end']:
            return cue['value']
    return 'X'

raw_visemes = []
raw_rhubarb = []
for i in range(n_frames):
    t_lead = (i / float(fps)) + 0.025
    rv = rhubarb_at(t_lead)
    raw_rhubarb.append(rv)
    raw_visemes.append(SHAPE_TO_VISEME.get(rv, 'closed'))

# 2-frame de-flicker stability (suppress single-frame 33ms blips except crisp stop closures)
visemes = list(raw_visemes)
for i in range(1, len(visemes) - 1):
    if visemes[i - 1] == visemes[i + 1] and visemes[i] != visemes[i - 1]:
        if 'closed' not in (visemes[i], visemes[i - 1]):
            visemes[i] = visemes[i - 1]

# Natural 3-frame eye blinks once in s1, s2, s5
tc = cues['tCandidate']
tb = cues['tBuzz']
tf = cues['tFix']
th = cues['tHire']
tcta = cues['tCta']
we_times = cues['weEvents']

blink_s1 = int(round(1.90 * fps))
blink_s2 = int(round((tc + 2.35) * fps))
blink_s5 = int(round((tcta + 1.35) * fps))
blink_frames = set()
for bf in (blink_s1, blink_s2, blink_s5):
    for k in range(3):
        if 0 <= bf + k < n_frames:
            blink_frames.add(bf + k)

# 2. Load & pixel-lock base, mid, open, round mouth canvases (+ eye blink overlay) for all 5 scenes
def upscale_overscan(pil_im):
    sw, sh = pil_im.size
    scale = max(OVER_W / sw, OVER_H / sh)
    nw, nh = int(round(sw * scale)), int(round(sh * scale))
    up = pil_im.resize((nw, nh), Image.Resampling.LANCZOS)
    x0 = (nw - OVER_W) // 2
    y0 = (nh - OVER_H) // 2
    return up.crop((x0, y0, x0 + OVER_W, y0 + OVER_H))

SCENE_SPECS = [
    ('s1', 'scene_1_hook', (280, 380, 490, 495), (300, 495, 470, 640), 62.0, 56.0, True),
    ('s2', 'scene_2_candidate', (300, 380, 510, 505), (320, 500, 500, 660), 64.0, 58.0, True),
    ('s3', 'scene_3_stop', (260, 470, 500, 610), (290, 610, 480, 770), 68.0, 62.0, False),
    ('s4', 'scene_4_hire', (110, 420, 320, 540), (140, 535, 320, 695), 54.0, 52.0, False),
    ('s5', 'scene_5_cta', (260, 230, 500, 355), (290, 355, 475, 515), 64.0, 56.0, True),
]

def align_patch(base_arr, var_arr, box):
    x0, y0, x1, y1 = box
    bp = base_arr[y0:y1, x0:x1].mean(axis=2)
    best_err, bdx, bdy = 1e18, 0, 0
    for dy in range(-10, 11):
        for dx in range(-10, 11):
            vp = var_arr[y0 - dy:y1 - dy, x0 - dx:x1 - dx].mean(axis=2)
            err = float(np.abs(bp - vp).mean())
            if err < best_err:
                best_err, bdx, bdy = err, dx, dy
    return np.roll(var_arr, shift=(bdy, bdx), axis=(0, 1)), bdx, bdy, best_err

scenes = {}
align_log = {}

for tag, pfx, eye_box, mouth_box, rx, ry, has_blink in SCENE_SPECS:
    b_pil = Image.open(os.path.join(scenes_dir, f'{pfx}.png')).convert('RGB')
    b_arr = np.asarray(b_pil, dtype=np.float32)
    sh, sw, _ = b_arr.shape
    yy, xx = np.mgrid[0:sh, 0:sw]

    # Reference mouth center from _open variant
    o_raw = np.asarray(Image.open(os.path.join(scenes_dir, f'{pfx}_open.png')).convert('RGB'), dtype=np.float32)
    o_al, _, _, _ = align_patch(b_arr, o_raw, eye_box)
    mx0, my0, mx1, my1 = mouth_box
    odiff = np.abs(b_arr[my0:my1, mx0:mx1] - o_al[my0:my1, mx0:mx1]).mean(axis=2)
    yy_i, xx_i = np.where(odiff > 24.0)
    cx = mx0 + float(xx_i.mean()) if len(xx_i) else (mx0 + mx1) * 0.5
    cy = my0 + float(yy_i.mean()) if len(yy_i) else (my0 + my1) * 0.5

    ell = (((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1.0).astype(np.float32)
    m_alpha = np.clip(gaussian_filter(ell, sigma=12.0), 0.0, 1.0)[..., None]

    scenes[tag] = {'closed': upscale_overscan(b_pil)}
    align_log[tag] = {'mouthCenter': [round(cx, 1), round(cy, 1)]}

    for var in ('mid', 'open', 'round'):
        v_raw = np.asarray(Image.open(os.path.join(scenes_dir, f'{pfx}_{var}.png')).convert('RGB'), dtype=np.float32)
        v_al, dx, dy, el1 = align_patch(b_arr, v_raw, eye_box)
        locked = np.clip(b_arr * (1.0 - m_alpha) + v_al * m_alpha, 0.0, 255.0).astype(np.uint8)
        scenes[tag][var] = upscale_overscan(Image.fromarray(locked, mode='RGB'))
        align_log[tag][var] = {'dx': dx, 'dy': dy, 'eyeL1': round(el1, 2)}

    if has_blink:
        bl_raw = np.asarray(Image.open(os.path.join(scenes_dir, f'{pfx}_blink.png')).convert('RGB'), dtype=np.float32)
        bl_al, bdx, bdy, ml1 = align_patch(b_arr, bl_raw, mouth_box)
        ex0, ey0, ex1, ey1 = eye_box
        ey0_s = max(0, ey0)
        ey1_s = min(int(cy - 38), ey1 + 36)
        ex0_s = max(0, ex0 - 20)
        ex1_s = min(sw, ex1 + 20)
        ediff = np.abs(b_arr[ey0_s:ey1_s, ex0_s:ex1_s] - bl_al[ey0_s:ey1_s, ex0_s:ex1_s]).mean(axis=2)
        ey_i, ex_i = np.where(ediff > 20.0)
        ecx = (ex0_s + float(ex_i.mean())) if len(ex_i) else (ex0 + ex1) * 0.5
        ecy = (ey0_s + float(ey_i.mean())) if len(ey_i) else (ey0 + ey1) * 0.5
        erx = 112.0
        ery = 46.0
        e_dist = (((xx - ecx) / erx) ** 2 + ((yy - ecy) / ery) ** 2)
        e_ell = (e_dist <= 1.0).astype(np.float32)
        # Keep eyelids strictly above mouth region and 1.0 solid opaque over eyeballs
        e_ell[int(cy - 34):, :] = 0.0
        e_soft = np.clip(gaussian_filter(e_ell, sigma=4.0), 0.0, 1.0)
        e_alpha = np.where(e_dist <= 0.70, 1.0, e_soft)
        e_alpha[int(cy - 32):, :] = 0.0
        e_alpha = e_alpha.astype(np.float32)[..., None]
        align_log[tag]['blink'] = {'dx': bdx, 'dy': bdy, 'mouthL1': round(ml1, 2), 'eyeCenter': [round(ecx, 1), round(ecy, 1)]}
        # Prebuild blink variants on top of closed/mid/open/round so frame render stays zero-copy fast
        for var in ('closed', 'mid', 'open', 'round'):
            if var == 'closed':
                cur_arr = b_arr
            else:
                v_raw = np.asarray(Image.open(os.path.join(scenes_dir, f'{pfx}_{var}.png')).convert('RGB'), dtype=np.float32)
                v_al, _, _, _ = align_patch(b_arr, v_raw, eye_box)
                cur_arr = b_arr * (1.0 - m_alpha) + v_al * m_alpha
            b_locked = np.clip(cur_arr * (1.0 - e_alpha) + bl_al * e_alpha, 0.0, 255.0).astype(np.uint8)
            scenes[tag][f'{var}_blink'] = upscale_overscan(Image.fromarray(b_locked, mode='RGB'))

font_bold = '/System/Library/Fonts/Supplemental/Arial Bold.ttf'
font_black = '/System/Library/Fonts/Supplemental/Arial Black.ttf'
_font_cache = {}
def fb(sz):
    k = ('b', sz)
    if k not in _font_cache:
        _font_cache[k] = ImageFont.truetype(font_bold, sz)
    return _font_cache[k]
def fblk(sz):
    k = ('blk', sz)
    if k not in _font_cache:
        _font_cache[k] = ImageFont.truetype(font_black, sz)
    return _font_cache[k]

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

def pick_scene_img(tag, vis, is_blink):
    key = f'{vis}_blink' if (is_blink and f'{vis}_blink' in scenes[tag]) else vis
    return scenes[tag][key]

def scene_frame_at(t, vis, is_blink):
    shake_x = int(16 * math.sin((t - tb) * 78) * max(0.0, 1.0 - (t - tb) / 0.26)) if tb <= t < tb + 0.26 else 0
    dissolve = 0.12
    if t < tc:
        p = min(1.0, max(0.0, t / max(0.1, tc)))
        return render_ken_burns(pick_scene_img('s1', vis, is_blink), 1.00 + 0.07 * p, 0.50, 0.48 - 0.04 * p)
    elif t < tc + dissolve:
        alpha = (t - tc) / dissolve
        f1 = render_ken_burns(pick_scene_img('s1', 'closed', False), 1.07, 0.50, 0.44)
        f2 = render_ken_burns(pick_scene_img('s2', vis, is_blink), 1.00, 0.48, 0.50)
        return Image.blend(f1, f2, alpha)
    elif t < tb:
        p = min(1.0, max(0.0, (t - tc) / max(0.1, tb - tc)))
        return render_ken_burns(pick_scene_img('s2', vis, is_blink), 1.00 + 0.06 * p, 0.48 + 0.04 * p, 0.50)
    elif t < tf:
        p = min(1.0, max(0.0, (t - tb) / max(0.1, tf - tb)))
        return render_ken_burns(pick_scene_img('s3', vis, False), 1.07 + 0.03 * p, 0.50, 0.46, shake_x)
    elif t < tf + dissolve:
        alpha = (t - tf) / dissolve
        f3 = render_ken_burns(pick_scene_img('s3', 'closed', False), 1.10, 0.50, 0.46)
        f4 = render_ken_burns(pick_scene_img('s4', vis, False), 1.00, 0.50, 0.46)
        return Image.blend(f3, f4, alpha)
    elif t < tcta:
        p = min(1.0, max(0.0, (t - tf) / max(0.1, tcta - tf)))
        return render_ken_burns(pick_scene_img('s4', vis, False), 1.00 + 0.06 * p, 0.50 - 0.03 * p, 0.46)
    elif t < tcta + dissolve:
        alpha = (t - tcta) / dissolve
        f4 = render_ken_burns(pick_scene_img('s4', 'closed', False), 1.06, 0.47, 0.46)
        f5 = render_ken_burns(pick_scene_img('s5', vis, is_blink), 1.01, 0.50, 0.38)
        return Image.blend(f4, f5, alpha)
    else:
        p = min(1.0, max(0.0, (t - tcta) / max(0.1, total_dur - tcta)))
        return render_ken_burns(pick_scene_img('s5', vis, is_blink), 1.01 + 0.05 * p, 0.50, 0.38)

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

def active_word_str(t):
    for w in words:
        if w['start'] - 0.03 <= t <= w['end'] + 0.03:
            return w['display']
    return '-'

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

# Setup 12-panel QC sample indices: 6 in Scene 1 opening (+0.10s steps) + 6 in Scene 3 Stop (+0.10s steps)
strip_targets = {}
t_s1_start = max(0.05, words[0]['start']) if words else 0.1
for k in range(6):
    fidx = min(n_frames - 1, int(round((t_s1_start + k * 0.10) * fps)))
    strip_targets[fidx] = ('row0', k)
for k in range(6):
    fidx = min(n_frames - 1, int(round((tb + 0.03 + k * 0.10) * fps)))
    strip_targets[fidx] = ('row1', k)

kf_before_idx = min(n_frames - 1, int(round((tf + 0.85) * fps)))
kf_flip_idx = min(n_frames - 1, int(round(min(tcta - 0.15, th + 0.25) * fps)))
kf_blink_idx = min(n_frames - 1, blink_s5 + 1)
strip_cells = {}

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
    vis = visemes[idx]
    is_blink = idx in blink_frames
    bg = scene_frame_at(t, vis, is_blink)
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
        # Scene 4: Top compact "We fixed it" + Live RoleDrill Verdict Flip Widget (34/100 NO HIRE -> 89/100 STRONG HIRE)
        d.rounded_rectangle([175, 92, 905, 196], radius=22, fill=(69, 10, 10, 220), outline='#ef4444', width=3)
        draw_centered(d, 'NEVER SAY:  "We fixed it"', 122, 42, fblk, '#fecaca', 680)
        d.line([508, 152, 845, 140], fill='#ef4444', width=8)

        if t >= th:
            d.rounded_rectangle([240, 212, 840, 288], radius=20, fill='#10b981', outline='#ffffff', width=4)
            draw_centered(d, 'INSTANT HIRE', 226, 46, fblk, '#022c22', 560, 0, False)

        flipped = t >= tf + 1.85
        if not flipped:
            d.rounded_rectangle([105, 1035, 975, 1235], radius=26, fill=(58, 12, 16, 230), outline='#ef4444', width=4)
            draw_centered(d, 'ROLEDRILL VERDICT:  34/100  •  NO HIRE', 1058, 34, fblk, '#fca5a5', 820)
            draw_centered(d, '"We fixed it" = Zero Proof', 1116, 46, fblk, '#ffffff', 810)
            draw_centered(d, '0% "I" Ownership  •  Vague Bloat', 1184, 30, fb, '#fecaca', 800)
        else:
            d.rounded_rectangle([105, 1035, 975, 1235], radius=26, fill=(5, 46, 35, 232), outline='#34d399', width=4)
            draw_centered(d, 'ROLEDRILL VERDICT:  89/100  •  STRONG HIRE', 1058, 34, fblk, '#6ee7b7', 820)
            draw_centered(d, '"I cut crashes 70%"', 1108, 52, fblk, '#ffffff', 810)
            draw_centered(d, '$400,000 Bug  •  100% "I" Ownership', 1182, 30, fb, '#a7f3d0', 810)

    else:
        d.rounded_rectangle([105, 990, 975, 1252], radius=28, fill=(8, 15, 30, 218), outline='#22d3ee', width=4)
        draw_centered(d, 'WHERE WOULD THEY CUT YOU OFF?', 1018, 36, fblk, '#ffffff', 820)
        d.rounded_rectangle([180, 1082, 900, 1166], radius=20, fill='#083344', outline='#22d3ee', width=3)
        draw_centered(d, 'FREE LINK IN PINNED COMMENT', 1104, 36, fblk, '#22d3ee', 680, 0, False)
        draw_centered(d, 'roledrill-web.vercel.app', 1188, 34, fb, '#34d399', 760)

    ch = active_chunk(t)
    cap_accent = '#ef4444' if tb <= t < tf else ('#34d399' if tf <= t < tcta else '#facc15')
    draw_karaoke_line(d, ch, t, cap_accent)

    if idx in strip_targets:
        row_tag, col_idx = strip_targets[idx]
        thumb = im.resize((360, 640), Image.Resampling.LANCZOS)
        td = ImageDraw.Draw(thumb)
        td.rectangle([0, 0, 360, 46], fill='#020617')
        lbl = f't={t:.2f}s | {active_word_str(t)} | {raw_rhubarb[idx]}->{vis}'
        td.text((10, 12), lbl, font=fb(18), fill='#38bdf8' if vis != 'closed' else '#94a3b8')
        strip_cells[(row_tag, col_idx)] = thumb

    if idx == kf_before_idx:
        im.save(kf_before_out)
    if idx == kf_flip_idx:
        im.save(kf_flip_out)
    if idx == kf_blink_idx:
        im.save(kf_blink_out)

    enc_proc.stdin.write(im.tobytes())

enc_proc.stdin.close()
_, enc_err = enc_proc.communicate()
if enc_proc.returncode != 0:
    raise RuntimeError(f'ffmpeg pipe failed ({enc_proc.returncode}): {enc_err.decode("utf-8", "ignore")[-500:]}')

strip = Image.new('RGB', (2160, 1280), '#020617')
for (row_tag, col_idx), cell in strip_cells.items():
    ry = 0 if row_tag == 'row0' else 640
    strip.paste(cell, (col_idx * 360, ry))
strip.save(qc_strip_out)

viseme_counts = {}
for v in visemes:
    viseme_counts[v] = viseme_counts.get(v, 0) + 1

with open(meta_out, 'w') as mf:
    json.dump({
        'align': align_log,
        'visemeCounts': viseme_counts,
        'blinkFrames': sorted(list(blink_frames)),
        'totalFrames': n_frames,
    }, mf, indent=2)
`;

async function main() {
  const preflight = preflightScriptGuard(TURNS);
  const deepgramKey = await loadEnvKey(DEEPGRAM_ENV_PATH, 'DEEPGRAM_API_KEY');

  await fs.rm(TMP_DIR, { recursive: true, force: true });
  await fs.mkdir(MEDIA_DIR, { recursive: true });
  await fs.mkdir(TMP_DIR, { recursive: true });

  const voiceRawWav = path.join(TMP_DIR, 'voice_raw.wav');
  const finalAudioWav = path.join(TMP_DIR, 'final_audio.wav');
  const animScript = path.join(TMP_DIR, 'animate_v6.py');
  const qcStripOut = path.join(TMP_DIR, 'qc_lipsync_strip.png');
  const kfFlipOut = path.join(TMP_DIR, 'kf_4_score_flip_hire.png');
  const kfBeforeOut = path.join(TMP_DIR, 'kf_4_score_before.png');
  const kfBlinkOut = path.join(TMP_DIR, 'kf_5_cta_blink_test.png');
  const metaOut = path.join(TMP_DIR, 'v6_meta.json');

  const ttsMeta = await generateMultiSpeakerTts(deepgramKey, voiceRawWav);
  const dgMeta = await transcribeWithWordTimestamps(deepgramKey, voiceRawWav);
  for (let i = 0; i < dgMeta.words.length; i += 1) {
    if (dgMeta.words[i].word === 'button' && /400/.test(dgMeta.words[i - 1]?.display || '')) {
      dgMeta.words[i].word = 'bug';
      dgMeta.words[i].display = 'bug &';
    }
    if (
      dgMeta.words[i].word === 'what' &&
      dgMeta.words[i - 1]?.word === 'just' &&
      dgMeta.words[i].start >= ttsMeta.turnStarts.t3_buzz &&
      dgMeta.words[i].start < ttsMeta.turnStarts.t4_fix
    ) {
      dgMeta.words[i].word = 'watch';
      dgMeta.words[i].display = 'watch?';
    }
    if (
      (dgMeta.words[i].word === 'higher' || dgMeta.words[i].word === 'higher.') &&
      dgMeta.words[i - 1]?.word === 'instant' &&
      dgMeta.words[i].start >= ttsMeta.turnStarts.t4_fix &&
      dgMeta.words[i].start < ttsMeta.turnStarts.t5_cta
    ) {
      dgMeta.words[i].word = 'hire';
      dgMeta.words[i].display = 'hire.';
    }
  }
  dgMeta.transcript = dgMeta.words.map((w) => w.display).join(' ');
  const cues = findCueTimestamps(dgMeta.words, dgMeta.duration, ttsMeta.turnStarts);
  const totalDur = Number((dgMeta.duration + 0.2).toFixed(2));

  const { voiceClean } = await buildLayeredAudio(voiceRawWav, finalAudioWav, cues, totalDur);
  const rhubarbMeta = await runRhubarbAlignment(voiceClean);

  await fs.writeFile(animScript, ANIMATOR_V6_PY, 'utf8');
  await execFileAsync('python3', [
    animScript,
    OUT_MP4,
    SCENES_DIR,
    rhubarbMeta.rhubarbJson,
    finalAudioWav,
    JSON.stringify(dgMeta.words),
    JSON.stringify(cues),
    String(totalDur),
    qcStripOut,
    kfFlipOut,
    kfBeforeOut,
    kfBlinkOut,
    metaOut,
  ]);

  const v6Meta = JSON.parse(await fs.readFile(metaOut, 'utf8'));
  const { stdout: probeJson } = await execFileAsync('ffprobe', [
    '-v',
    'quiet',
    '-print_format',
    'json',
    '-show_format',
    '-show_streams',
    OUT_MP4,
  ]);

  console.log(
    JSON.stringify(
      {
        ok: true,
        preflight,
        output: OUT_MP4,
        ttsMeta,
        deepgramStatus: dgMeta.status,
        transcript: dgMeta.transcript,
        durationSec: totalDur,
        cues,
        rhubarb: { cueCount: rhubarbMeta.cueCount, shapeCounts: rhubarbMeta.shapeCounts },
        v6Meta,
        qcArtifacts: [qcStripOut, kfBeforeOut, kfFlipOut, kfBlinkOut],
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
