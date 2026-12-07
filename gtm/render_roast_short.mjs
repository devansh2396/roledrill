#!/usr/bin/env node
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { parseArgs, promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const ROOT = '/Users/dev/Antigravity/Incubator/ventures/roledrill/gtm';
const MEDIA_DIR = path.join(ROOT, 'media');
const BASE_TMP = '/Users/dev/.gemini/antigravity/brain/f5870ddb-9a0e-4397-b56f-690d7f6e0934/scratch';
const GEMINI_ENV_PATH = path.join(os.homedir(), '.config', 'incubator-studio', 'roledrill_gemini.env');

const SHORTS = {
  short3: {
    id: 'short3',
    filename: 'roledrill_short_03_pm_tradeoff.mp4',
    roleLabel: 'Senior PM Stakes',
    hookLine1: 'Why PMs Bomb Executive',
    hookLine2: 'Tradeoff Rounds in 40s',
    hookSub: 'ChatGPT calls it "great" - Bar-Raisers fail it',
    weakScore: 42,
    weakVerdict: 'STRONG NO HIRE',
    weakMetrics: { iCount: 1, weCount: 7, backstoryPct: 54, metricsCount: 0 },
    weakFlags: [
      'BACKSTORY_BLOAT: 54% sprint process before tradeoff',
      'NO_METRICS: Zero ARR, churn, or NRR numbers cited',
    ],
    probeText: 'Stop hiding behind sprint ceremony. What ARR or churn decision did YOU personally cut?',
    strongScore: 90,
    strongVerdict: 'STRONG HIRE',
    strongMetrics: { iCount: 6, weCount: 1, backstoryPct: 16, metricsCount: 4 },
    strongFlags: [
      '88% I-OWNERSHIP: Paused 2 roadmap bets to save SLA',
      'QUANTIFIED: Retained $2.4M ARR, lifted NRR +6%',
    ],
    ctaHeadline: 'AUDIT PM STAKES FREE',
    ctaUrl: 'roledrill-web.vercel.app/mock/pm-executive-stakes',
    segments: [
      {
        speaker: 'bar_raiser',
        stage: 'hook',
        text: 'Why do Senior Product Managers bomb executive tradeoff questions in forty seconds?',
        captions: ['Why Senior PMs fail', 'executive tradeoff rounds', 'in just 40 seconds'],
      },
      {
        speaker: 'candidate',
        stage: 'candidate',
        text: 'Um well, last quarter our sprint team discussed retention and we tweaked onboarding across stakeholders...',
        captions: ['"Our sprint team discussed..."', '54% Backstory Bloat', '7x "We" • 0 Metrics'],
      },
      {
        speaker: 'bar_raiser',
        stage: 'interrupt',
        text: 'Hold on. Zero ARR numbers, fifty-four percent backstory, and seven we-statements. Forty-two out of one hundred, Strong No Hire.',
        captions: ['INTERRUPTED:', '0 ARR Numbers', '42/100 STRONG NO HIRE'],
      },
      {
        speaker: 'bar_raiser',
        stage: 'rewrite',
        text: 'Now hear ninety out of one hundred: Enterprise churn hit eleven percent. I killed two roadmap bets, shipped real-time ledger alerts in six weeks, and saved two point four million ARR.',
        captions: ['90/100 REWRITE:', 'I killed 2 bets', 'Saved $2.4M ARR (+6% NRR)'],
      },
      {
        speaker: 'bar_raiser',
        stage: 'cta',
        text: 'Audit your spoken PM story free at roledrill-web dot vercel dot app.',
        captions: ['Audit PM Stakes Free', 'roledrill-web.vercel.app', 'Zero $150/mo Renewal Traps'],
      },
    ],
  },
  short4: {
    id: 'short4',
    filename: 'roledrill_short_04_dive_deep.mp4',
    roleLabel: 'Amazon L6 Dive Deep',
    hookLine1: 'How Amazon L6s Fail',
    hookLine2: '"Dive Deep" in 35 Seconds',
    hookSub: 'Surface dashboards lie. Bar-Raisers test YOUR invariant.',
    weakScore: 39,
    weakVerdict: 'STRONG NO HIRE',
    weakMetrics: { iCount: 0, weCount: 6, backstoryPct: 49, metricsCount: 0 },
    weakFlags: [
      'WE_OVERUSE: Delegated debugging to "on-call crew"',
      'NO_INVARIANT: Never named log, lock, or query plan',
    ],
    probeText: 'Wait—CPU was 35%. What exact database lock or hypothesis did YOU personally disprove?',
    strongScore: 92,
    strongVerdict: 'STRONG HIRE',
    strongMetrics: { iCount: 7, weCount: 0, backstoryPct: 14, metricsCount: 3 },
    strongFlags: [
      '100% I-OWNERSHIP: Pulled pg_stat_activity locks directly',
      'QUANTIFIED: Cut Sev-2 timeouts to 0 ($48k/wk saved)',
    ],
    ctaHeadline: 'TEST L6 DIVE DEEP FREE',
    ctaUrl: 'roledrill-web.vercel.app/mock/amazon-l6-dive-deep',
    segments: [
      {
        speaker: 'bar_raiser',
        stage: 'hook',
        text: 'Watch how Amazon L6 candidates fail Dive Deep in thirty-five seconds.',
        captions: ['How Amazon L6s fail', 'Dive Deep rounds', 'in 35 seconds'],
      },
      {
        speaker: 'candidate',
        stage: 'candidate',
        text: 'Yeah so our alerts kept firing and our on-call crew restarted pods and bumped memory...',
        captions: ['"Our crew restarted pods..."', 'No Root-Cause Invariant', '6x "We" • 0 Metrics'],
      },
      {
        speaker: 'bar_raiser',
        stage: 'interrupt',
        text: 'Stop. Restarting pods is guessing. Zero personal invariant, thirty-nine out of one hundred, Strong No Hire.',
        captions: ['INTERRUPTED:', 'Restarting pods = guessing', '39/100 STRONG NO HIRE'],
      },
      {
        speaker: 'bar_raiser',
        stage: 'rewrite',
        text: 'Hear ninety-two out of one hundred: Silent timeouts cost forty-eight thousand a week. I pulled Postgres locks directly, disproved Redis eviction, shipped a bounded queue, and cut timeouts to zero.',
        captions: ['92/100 REWRITE:', 'Disproved Redis eviction', '0 Timeouts ($48k/wk saved)'],
      },
      {
        speaker: 'bar_raiser',
        stage: 'cta',
        text: 'Run live Dive Deep voice drills at roledrill-web dot vercel dot app.',
        captions: ['Test L6 Dive Deep Free', 'roledrill-web.vercel.app', 'Zero Signup Required'],
      },
    ],
  },
};

async function loadGeminiKey() {
  if (process.env.GEMINI_API_KEY?.trim()) return process.env.GEMINI_API_KEY.trim();
  try {
    const raw = await fs.readFile(GEMINI_ENV_PATH, 'utf8');
    const match = raw.match(/GEMINI_API_KEY\s*=\s*(.+)/);
    return match ? match[1].trim().replace(/^['"]|['"]$/g, '') : '';
  } catch {
    return '';
  }
}

async function synthesizeSegmentAudio({ text, speaker, outWav, geminiKey, tmpDir, idx }) {
  const voiceName = speaker === 'candidate' ? 'Puck' : 'Orus';
  if (geminiKey) {
    const res = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': geminiKey,
        },
        signal: AbortSignal.timeout(25000),
        body: JSON.stringify({
          contents: [{ parts: [{ text }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName } },
            },
          },
        }),
      },
    );

    if (res.ok) {
      const json = await res.json();
      const inline = json?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      if (inline?.data) {
        const pcmPath = path.join(tmpDir, `seg_${idx}.pcm`);
        await fs.writeFile(pcmPath, Buffer.from(inline.data, 'base64'));
        await execFileAsync('ffmpeg', [
          '-y',
          '-f',
          's16le',
          '-ar',
          '24000',
          '-ac',
          '1',
          '-i',
          pcmPath,
          '-ar',
          '48000',
          '-ac',
          '2',
          outWav,
        ]);
        return { engine: 'gemini-2.5-flash-preview-tts', voiceName, status: res.status };
      }
    } else if ([400, 401, 403].includes(res.status)) {
      const errTxt = (await res.text().catch(() => '')).slice(0, 300);
      throw new Error(`GEMINI_TTS_AUTH_OR_REQUEST_ERROR HTTP ${res.status}: ${errTxt}`);
    }
  }

  // Graceful rate-limit / offline fallback only
  const macVoice = speaker === 'candidate' ? 'Daniel' : 'Samantha';
  const aiff = path.join(tmpDir, `seg_${idx}.aiff`);
  await execFileAsync('say', ['-v', macVoice, '-r', '185', '-o', aiff, text]);
  await execFileAsync('ffmpeg', ['-y', '-i', aiff, '-ar', '48000', '-ac', '2', outWav]);
  return { engine: 'macos_say_fallback', voiceName: macVoice, status: 200 };
}

const ANIMATOR_PY = `
import json, math, os, sys, textwrap
from PIL import Image, ImageDraw, ImageFont

frames_dir = sys.argv[1]
cfg = json.loads(sys.argv[2])
timeline = json.loads(sys.argv[3])
total_dur = float(sys.argv[4])
fps = 15
n_frames = max(1, int(math.ceil(total_dur * fps)))

font_bold = '/System/Library/Fonts/Supplemental/Arial Bold.ttf'
font_reg = '/System/Library/Fonts/Supplemental/Arial.ttf'
def fb(sz): return ImageFont.truetype(font_bold, sz)
def fr(sz): return ImageFont.truetype(font_reg, sz)

def draw_centered_fit(draw, text, y, base_sz, loader, fill, max_w=920):
    sz = base_sz
    f = loader(sz)
    while sz > 18:
        bb = draw.textbbox((0, 0), text, font=f)
        if bb[2] - bb[0] <= max_w:
            break
        sz -= 2
        f = loader(sz)
    bb = draw.textbbox((0, 0), text, font=f)
    draw.text(((1080 - (bb[2] - bb[0])) // 2, y), text, font=f, fill=fill)

def active_segment(t):
    for seg in timeline:
        if seg['start'] <= t < seg['end']:
            return seg
    return timeline[-1]

for idx in range(n_frames):
    t = idx / fps
    seg = active_segment(t)
    stage = seg['stage']
    prog = max(0.0, min(1.0, (t - seg['start']) / max(0.05, seg['end'] - seg['start'])))

    im = Image.new('RGB', (1080, 1920), '#070b14')
    d = ImageDraw.Draw(im)

    # Top studio bar + live waveform
    d.rectangle([0, 0, 1080, 118], fill='#0b1222')
    d.line([0, 118, 1080, 118], fill='#1e293b', width=2)
    d.text((54, 40), 'ROLEDRILL BAR-RAISER', font=fb(30), fill='#22d3ee')
    d.text((640, 44), cfg['roleLabel'], font=fr(26), fill='#94a3b8')

    # Animated audio waveform bars right of center
    wave_color = '#f87171' if seg['speaker'] == 'candidate' else '#34d399'
    for b in range(10):
        h = 12 + int(22 * abs(math.sin(t * 9.0 + b * 0.7)))
        x0 = 460 + b * 14
        d.rounded_rectangle([x0, 59 - h // 2, x0 + 8, 59 + h // 2], radius=3, fill=wave_color)

    # Center content card (y=165..1290)
    if stage == 'hook':
        d.rounded_rectangle([58, 260, 1022, 1180], radius=36, fill='#0f172a', outline='#1e293b', width=3)
        d.rectangle([58, 260, 1022, 272], fill='#22d3ee')
        draw_centered_fit(d, 'LIVE SPOKEN BAR-RAISER TELEMETRY', 350, 30, fb, '#22d3ee', 880)
        draw_centered_fit(d, cfg['hookLine1'], 490, 62, fb, '#ffffff', 880)
        draw_centered_fit(d, cfg['hookLine2'], 590, 62, fb, '#ef4444', 880)
        d.rounded_rectangle([110, 740, 970, 845], radius=20, fill='#1e293b')
        draw_centered_fit(d, cfg['hookSub'], 776, 30, fr, '#cbd5e1', 820)
        d.rounded_rectangle([180, 930, 900, 1055], radius=24, fill='#064e3b', outline='#10b981', width=3)
        draw_centered_fit(d, f"{cfg['weakScore']}/100 ROAST  ->  {cfg['strongScore']}/100 REWRITE", 974, 34, fb, '#34d399', 680)
    elif stage in ('candidate', 'interrupt'):
        cur_score = int(round(74 - (74 - cfg['weakScore']) * min(1.0, prog * 1.4))) if stage == 'candidate' else cfg['weakScore']
        cur_we = max(1, int(round(cfg['weakMetrics']['weCount'] * min(1.0, prog * 1.2)))) if stage == 'candidate' else cfg['weakMetrics']['weCount']
        cur_bs = int(round(cfg['weakMetrics']['backstoryPct'] * min(1.0, prog * 1.2))) if stage == 'candidate' else cfg['weakMetrics']['backstoryPct']
        accent = '#ef4444'
        banner_txt = 'CANDIDATE LIVE ANSWER...' if stage == 'candidate' else 'INTERRUPTED BY BAR-RAISER'
        d.rounded_rectangle([58, 170, 1022, 250], radius=18, fill='#7f1d1d' if stage == 'interrupt' else '#1e293b', outline=accent, width=3)
        draw_centered_fit(d, banner_txt, 194, 32, fb, '#ffffff', 900)

        # Animated Score Card
        d.rounded_rectangle([58, 285, 1022, 475], radius=28, fill='#2b1116', outline=accent, width=4)
        d.text((98, 355), cfg['weakVerdict'] if stage == 'interrupt' else 'CALIBRATING...', font=fb(42), fill='#fca5a5')
        d.text((760, 340), f'{cur_score}/100', font=fb(68), fill='#ffffff')

        # Ticking Telemetry Tiles
        tiles = [
            ('"I" vs "We"', f"{cfg['weakMetrics']['iCount']} / {cur_we}"),
            ('Backstory %', f'{cur_bs}%'),
            ('Metrics Cited', str(cfg['weakMetrics']['metricsCount'])),
        ]
        for ti, (lbl, val) in enumerate(tiles):
            tx0 = 58 + ti * 330
            d.rounded_rectangle([tx0, 515, tx0 + 304, 675], radius=22, fill='#0f172a', outline='#334155', width=2)
            d.text((tx0 + 26, 542), lbl, font=fb(22), fill='#94a3b8')
            d.text((tx0 + 26, 592), val, font=fb(46), fill='#f87171')

        # Flags + Interruption Box
        for fi, flag in enumerate(cfg['weakFlags']):
            fy0 = 715 + fi * 135
            d.rounded_rectangle([58, fy0, 1022, fy0 + 112], radius=20, fill='#0f172a', outline='#334155', width=2)
            d.rectangle([58, fy0, 70, fy0 + 112], fill=accent)
            d.text((92, fy0 + 38), flag, font=fb(24), fill='#e2e8f0')

        if stage == 'interrupt':
            d.rounded_rectangle([58, 1010, 1022, 1230], radius=24, fill='#451a03', outline='#f59e0b', width=3)
            d.text((92, 1040), 'LIVE BAR-RAISER PROBE:', font=fb(26), fill='#fcd34d')
            wrapped = textwrap.wrap(cfg['probeText'], width=46)[:2]
            for li, line in enumerate(wrapped):
                d.text((92, 1095 + li * 48), line, font=fb(29), fill='#fef3c7')
    elif stage == 'rewrite':
        cur_score = int(round(cfg['weakScore'] + (cfg['strongScore'] - cfg['weakScore']) * min(1.0, prog * 1.5)))
        accent = '#10b981'
        d.rounded_rectangle([58, 170, 1022, 250], radius=18, fill='#064e3b', outline=accent, width=3)
        draw_centered_fit(d, f"BAR-RAISER REWRITE -> {cfg['strongScore']}/100 STRONG HIRE", 194, 30, fb, '#a7f3d0', 920)

        d.rounded_rectangle([58, 285, 1022, 475], radius=28, fill='#0b2920', outline=accent, width=4)
        d.text((98, 355), cfg['strongVerdict'], font=fb(46), fill='#34d399')
        d.text((760, 340), f'{cur_score}/100', font=fb(68), fill='#ffffff')

        tiles = [
            ('"I" vs "We"', f"{cfg['strongMetrics']['iCount']} / {cfg['strongMetrics']['weCount']}"),
            ('Backstory %', f"{cfg['strongMetrics']['backstoryPct']}%"),
            ('Metrics Cited', str(cfg['strongMetrics']['metricsCount'])),
        ]
        for ti, (lbl, val) in enumerate(tiles):
            tx0 = 58 + ti * 330
            d.rounded_rectangle([tx0, 515, tx0 + 304, 675], radius=22, fill='#0f172a', outline='#10b981', width=2)
            d.text((tx0 + 26, 542), lbl, font=fb(22), fill='#94a3b8')
            d.text((tx0 + 26, 592), val, font=fb(46), fill='#34d399')

        for fi, flag in enumerate(cfg['strongFlags']):
            fy0 = 715 + fi * 145
            d.rounded_rectangle([58, fy0, 1022, fy0 + 120], radius=20, fill='#0f172a', outline='#10b981', width=2)
            d.rectangle([58, fy0, 70, fy0 + 120], fill=accent)
            d.text((92, fy0 + 42), flag, font=fb(24), fill='#ecfdf5')
    else:  # cta
        d.rounded_rectangle([58, 280, 1022, 1180], radius=36, fill='#0f172a', outline='#10b981', width=3)
        d.rectangle([58, 280, 1022, 294], fill='#10b981')
        draw_centered_fit(d, cfg['ctaHeadline'], 390, 54, fb, '#ffffff', 880)
        d.rounded_rectangle([94, 540, 986, 695], radius=24, fill='#083344', outline='#22d3ee', width=3)
        draw_centered_fit(d, cfg['ctaUrl'], 596, 40, fb, '#22d3ee', 830)
        draw_centered_fit(d, 'Live "I vs we" ratio • RMS pauses • Gemini probes', 780, 30, fr, '#cbd5e1', 880)
        d.rounded_rectangle([160, 910, 920, 1030], radius=22, fill='#064e3b', outline='#10b981', width=2)
        draw_centered_fit(d, 'Free Diagnostic  |  $39 30-Day Pass', 950, 34, fb, '#34d399', 720)

    # Kinetic safe-zone caption bar (y=1330..1510, safe above Shorts bottom chrome)
    caps = seg['captions']
    cap_idx = min(len(caps) - 1, int(prog * len(caps)))
    cap_txt = caps[cap_idx]
    d.rounded_rectangle([90, 1340, 990, 1495], radius=28, fill='#020617', outline='#38bdf8' if seg['speaker'] == 'bar_raiser' else '#f87171', width=4)
    draw_centered_fit(d, cap_txt, 1392, 46, fb, '#ffffff', 840)

    im.save(os.path.join(frames_dir, f'frame_{idx:05d}.png'))
`;

async function main() {
  const { values } = parseArgs({
    options: {
      id: { type: 'string', default: 'short3' },
    },
  });
  const cfg = SHORTS[values.id];
  if (!cfg) throw new Error(`Unknown --id "${values.id}". Valid for v2: ${Object.keys(SHORTS).join(', ')}`);

  const tmpDir = path.join(BASE_TMP, `roledrill-v2-${cfg.id}`);
  const framesDir = path.join(tmpDir, 'frames');
  const outMp4 = path.join(MEDIA_DIR, cfg.filename);

  await fs.rm(tmpDir, { recursive: true, force: true });
  await fs.mkdir(MEDIA_DIR, { recursive: true });
  await fs.mkdir(framesDir, { recursive: true });

  const geminiKey = await loadGeminiKey();
  const timeline = [];
  const wavPaths = [];
  const enginesUsed = [];
  let cursor = 0;

  for (let i = 0; i < cfg.segments.length; i++) {
    const seg = cfg.segments[i];
    const wav = path.join(tmpDir, `seg_${i}.wav`);
    const meta = await synthesizeSegmentAudio({
      text: seg.text,
      speaker: seg.speaker,
      outWav: wav,
      geminiKey,
      tmpDir,
      idx: i,
    });
    enginesUsed.push(meta);

    const { stdout: durStr } = await execFileAsync('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      wav,
    ]);
    const dur = Math.max(1.2, Number(durStr.trim()) || 3.0);
    timeline.push({
      speaker: seg.speaker,
      stage: seg.stage,
      captions: seg.captions,
      start: cursor,
      end: cursor + dur,
    });
    wavPaths.push(wav);
    cursor += dur;
  }

  const totalDur = Math.ceil((cursor + 0.6) * 10) / 10;
  const concatListPath = path.join(tmpDir, 'audio_concat.txt');
  await fs.writeFile(
    concatListPath,
    wavPaths.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'),
    'utf8',
  );
  const voiceWav = path.join(tmpDir, 'voice_full.wav');
  await execFileAsync('ffmpeg', [
    '-y',
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    concatListPath,
    '-af',
    'loudnorm=I=-16:LRA=11:TP=-1.5',
    '-ar',
    '48000',
    '-ac',
    '2',
    voiceWav,
  ]);

  const animScript = path.join(tmpDir, 'animate.py');
  await fs.writeFile(animScript, ANIMATOR_PY, 'utf8');
  await execFileAsync('python3', [animScript, framesDir, JSON.stringify(cfg), JSON.stringify(timeline), String(totalDur)]);

  await execFileAsync('ffmpeg', [
    '-y',
    '-framerate',
    '15',
    '-i',
    path.join(framesDir, 'frame_%05d.png'),
    '-i',
    voiceWav,
    '-c:v',
    'libx264',
    '-r',
    '30',
    '-preset',
    'medium',
    '-crf',
    '21',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '160k',
    '-t',
    totalDur.toFixed(2),
    '-movflags',
    '+faststart',
    outMp4,
  ]);

  const { stdout: probeJson } = await execFileAsync('ffprobe', [
    '-v',
    'quiet',
    '-print_format',
    'json',
    '-show_format',
    '-show_streams',
    outMp4,
  ]);

  const keyframes = [];
  for (let s = 0; s < timeline.length; s++) {
    const mid = ((timeline[s].start + timeline[s].end) / 2).toFixed(2);
    const kfPath = path.join(tmpDir, `kf_${s + 1}_${timeline[s].stage}.png`);
    await execFileAsync('ffmpeg', ['-y', '-ss', mid, '-i', outMp4, '-frames:v', '1', kfPath]);
    keyframes.push(kfPath);
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        id: cfg.id,
        output: outMp4,
        totalDur,
        enginesUsed,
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
