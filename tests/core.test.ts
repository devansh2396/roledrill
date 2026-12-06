import assert from 'node:assert/strict';
import test from 'node:test';
import { signSprintPassToken, verifySprintPassToken } from '../src/lib/pass-token.ts';
import { createSlidingWindowLimiter, extractClientIp, isInternalTraffic } from '../src/lib/request-guard.ts';
import { BEHAVIORAL_RUBRICS } from '../src/lib/rubrics.ts';
import { analyzeInterviewTranscript, computeDrillEconomics } from '../src/lib/telemetry.ts';

test('weak rambling answer triggers STRONG_NO_HIRE and key Bar-Raiser flags', () => {
  const res = analyzeInterviewTranscript({
    transcript:
      'Um so basically our team had this huge migration project last quarter and uh we wanted to move our billing pipeline because like everyone thought the old system was kinda slow and you know our manager asked us to look into it. Sort of like six engineers worked on various pieces and we tried different approaches while discussing things in standup. Actually we shipped the update and everyone felt good about how our rollout went overall.',
    durationSeconds: 45,
    pauseGapsMs: [3400, 1200],
  });
  assert.ok(res.baselineScore < 55);
  assert.equal(res.verdict, 'STRONG_NO_HIRE');
  assert.ok(res.deterministicFlags.includes('WE_OVERUSE'));
  assert.ok(res.deterministicFlags.includes('NO_METRICS'));
  assert.ok(res.deterministicFlags.includes('BACKSTORY_BLOAT'));
  assert.ok(res.deterministicFlags.includes('FILLER_OVERLOAD'));
  assert.ok(res.deterministicFlags.includes('AWKWARD_PAUSE'));
});

test('strong L6 ownership answer scores >= 85 STRONG_HIRE with zero flags', () => {
  const res = analyzeInterviewTranscript({
    transcript:
      'When checkout p99 latency spiked to 1800ms during peak traffic, I isolated three unindexed Postgres queries in our payment router. I led the migration to batched read replicas, added a Redis cache layer, and shipped shadow traffic verification across 200k daily orders. My changes cut p99 latency by 72% down to 490ms and recovered $420k in quarterly GMV across 14 enterprise stores with zero downtime.',
    durationSeconds: 30,
    pauseGapsMs: [800, 950],
  });
  assert.ok(res.baselineScore >= 85);
  assert.equal(res.verdict, 'STRONG_HIRE');
  assert.equal(res.deterministicFlags.length, 0);
});

test('nuanced cross-team ownership with contractions and comparative like stays fair', () => {
  const res = analyzeInterviewTranscript({
    transcript:
      "Our VP wanted a full rewrite while our PM pushed for quick patches, which looks like a classic conflict across teams. I've personally led the architecture review, I'd like to highlight my decision to split the rollout, and I cut p95 errors by 64% saving $180k across 25k users in 6 weeks.",
    durationSeconds: 26,
    pauseGapsMs: [600],
  });
  assert.equal(res.fillerCount, 0);
  assert.ok(!res.deterministicFlags.includes('WE_OVERUSE'));
  assert.ok(!res.deterministicFlags.includes('BACKSTORY_BLOAT'));
  assert.ok(res.baselineScore >= 80);
});

test('economics preserve >= 88% base and >= 82% stress direct margin with 60% mobile STT blend', () => {
  const econ = computeDrillEconomics();
  assert.ok(econ.directGrossMarginPct >= 88);
  assert.ok(econ.postAffiliateNetMarginPct >= 53);
  assert.ok((econ.stressTest075PctConv?.directGrossMarginPct ?? 0) >= 82);
});

test('request guard extracts client IP, detects internal flags, and enforces sliding limits', () => {
  const req = new Request('https://roledrill-web.vercel.app/api/evaluate', {
    headers: { 'x-forwarded-for': '203.0.113.42, 10.0.0.1', 'x-roledrill-internal': '1' },
  });
  assert.equal(extractClientIp(req), '203.0.113.42');
  assert.equal(isInternalTraffic(req), true);

  const limiter = createSlidingWindowLimiter({ maxRequests: 2, windowMs: 10_000 });
  assert.equal(limiter.check('ip-1', 1000).allowed, true);
  assert.equal(limiter.check('ip-1', 2000).allowed, true);
  const blocked = limiter.check('ip-1', 3000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 8);
});

test('sprint pass tokens sign, verify, and reject tampering or expiration', () => {
  const now = 1_800_000_000_000;
  const tok = signSprintPassToken({
    plan: 'sprint_30d',
    email: 'dev@example.com',
    transactionId: 'txn_01test123456',
    ttlDays: 30,
    nowMs: now,
  });
  assert.ok(tok.startsWith('rdp_'));
  const valid = verifySprintPassToken(tok, now + 3600_000);
  assert.equal(valid.valid, true);
  assert.equal(valid.plan, 'sprint_30d');

  const tampered = tok.slice(0, -1) + (tok.endsWith('0') ? '1' : '0');
  assert.equal(verifySprintPassToken(tampered, now + 1000).valid, false);
  assert.equal(verifySprintPassToken(tok, now + 31 * 86400 * 1000).valid, false);
});

test('behavioral rubric bank provides 3 free diagnostics and 5 sprint pass rubrics', () => {
  assert.equal(BEHAVIORAL_RUBRICS.length, 8);
  assert.equal(BEHAVIORAL_RUBRICS.filter((r) => r.tier === 'free').length, 3);
  assert.equal(BEHAVIORAL_RUBRICS.filter((r) => r.tier === 'sprint').length, 5);
});
