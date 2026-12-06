export type PacingBand = 'too_slow' | 'optimal' | 'rushed';
export type BarRaiserVerdict = 'STRONG_NO_HIRE' | 'LEAN_NO_HIRE' | 'LEAN_HIRE' | 'STRONG_HIRE';

export type TelemetryFlag =
  | 'TOO_SHORT'
  | 'WE_OVERUSE'
  | 'NO_METRICS'
  | 'BACKSTORY_BLOAT'
  | 'FILLER_OVERLOAD'
  | 'PACING_TOO_SLOW'
  | 'PACING_RUSHED'
  | 'AWKWARD_PAUSE';

export interface TranscriptAnalysis {
  wordCount: number;
  wpm: number;
  pacingBand: PacingBand;
  fillerCount: number;
  fillerRatePerMin: number;
  fillerBreakdown: Record<string, number>;
  iCount: number;
  weCount: number;
  ownershipRatio: number;
  quantifiedMetricsCount: number;
  backstoryPct: number;
  longestPauseMs: number;
  deterministicFlags: TelemetryFlag[];
  baselineScore: number;
  verdict: BarRaiserVerdict;
}

export interface EconomicsSummary {
  passPriceUsd: number;
  includedMins: number;
  drillMins: number;
  drillsPerPass: number;
  aiSpeakSecsPerDrill: number;
  mobileSttShare: number;
  aiCogsPerDrillUsd: number;
  mobileSttPerDrillUsd: number;
  cogsPerDrillUsd: number;
  paidPassAiCogsUsd: number;
  mobileSttCogsPerPassUsd: number;
  paidPassCogsUsd: number;
  cogsPerFreeDiagnosticUsd: number;
  freeTierBurnPerPaidBuyerUsd: number;
  paddleFeeUsd: number;
  directGrossMarginUsd: number;
  directGrossMarginPct: number;
  affiliatePayoutUsd: number;
  postAffiliateNetUsd: number;
  postAffiliateNetMarginPct: number;
  stressTest075PctConv?: EconomicsSummary;
}

const VALID_LIKE_CONTEXT_REGEX =
  /\b(?:looks|feels|sounds|seems|acts|would|i'd|we'd|they'd|something|anything|nothing|much|just)\s+like\b/gi;

const FILLER_PATTERNS: Array<{ key: string; regex: RegExp; excludeValidLike?: boolean }> = [
  { key: 'you know', regex: /\byou know\b/gi },
  { key: 'sort of', regex: /\bsort of\b/gi },
  { key: 'kind of', regex: /\bkind of\b/gi },
  { key: 'basically', regex: /\bbasically\b/gi },
  { key: 'actually', regex: /\bactually\b/gi },
  { key: 'like', regex: /\blike\b/gi, excludeValidLike: true },
  { key: 'um', regex: /\bum+\b/gi },
  { key: 'uh', regex: /\buh+\b/gi },
];

const ACTION_MARKERS: RegExp[] = [
  /\bi(?:'ve|'d|\s+had|\s+have)?\s+(?:personally\s+|directly\s+)?(?:built|led|architected|designed|redesigned|owned|decided|drove|fixed|cut|reduced|shipped|launched|migrated|negotiated|resolved|isolated|rebuilt|wrote|created|audited|proposed|pushed back|took ownership|stepped in)\b/i,
  /\bmy\s+(?:decision|approach|action|fix|proposal|plan)\b/i,
];

const METRIC_REGEX =
  /(?:\$\s?\d+(?:[.,]\d+)?\s?[kmb]?|\b\d+(?:[.,]\d+)?\s?%|\b\d+(?:[.,]\d+)?x\b|\b\d+(?:[.,]\d+)?\s?(?:ms|s|sec|secs|seconds|min|mins|minutes|hr|hrs|hours|days|weeks|months|k|m|b)\b|\b\d+(?:,\d{3})+\b|\b\d+(?:\.\d+)?\s+(?:[a-z]+\s+)?(?:engineers|teams|customers|users|accounts|stores|orders|requests|tickets|bugs|incidents|dollars|million|thousand)\b)/gi;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

export function analyzeInterviewTranscript(input: {
  transcript: string;
  durationSeconds: number;
  pauseGapsMs?: number[];
}): TranscriptAnalysis {
  const clean = String(input.transcript || '').trim();
  const words = clean ? clean.split(/\s+/).filter(Boolean) : [];
  const wordCount = words.length;
  const safeDurationSec = Math.max(1, Number(input.durationSeconds) || 1);
  const minutes = safeDurationSec / 60;
  const wpm = Math.round(wordCount / minutes);

  let pacingBand: PacingBand = 'optimal';
  if (wpm < 110) pacingBand = 'too_slow';
  else if (wpm > 165) pacingBand = 'rushed';

  const sanitizedForLike = clean.replace(VALID_LIKE_CONTEXT_REGEX, ' ');
  const fillerBreakdown: Record<string, number> = {};
  let fillerCount = 0;
  for (const { key, regex, excludeValidLike } of FILLER_PATTERNS) {
    const sourceText = excludeValidLike ? sanitizedForLike : clean;
    const matches = sourceText.match(regex) || [];
    if (matches.length > 0) {
      fillerBreakdown[key] = matches.length;
      fillerCount += matches.length;
    }
  }
  const fillerRatePerMin = round2(fillerCount / minutes);

  const iMatches = clean.match(/\b(?:i|my|me|i'm|i've|i'd)\b/gi) || [];
  const weMatches = clean.match(/\b(?:we|our|us|we're|we've|we'd)\b/gi) || [];
  const iCount = iMatches.length;
  const weCount = weMatches.length;
  const ownershipRatio = round2(iCount / Math.max(1, iCount + weCount));
  const weOveruse =
    (weCount >= 4 && ownershipRatio < 0.45 && iCount < 4) ||
    (weCount >= 5 && ownershipRatio < 0.35);

  const metricMatches = clean.match(METRIC_REGEX) || [];
  const quantifiedMetricsCount = metricMatches.length;

  let firstActionCharIdx = clean.length;
  for (const rx of ACTION_MARKERS) {
    const match = rx.exec(clean);
    if (match && match.index < firstActionCharIdx) {
      firstActionCharIdx = match.index;
    }
  }
  let firstActionWordIdx = wordCount;
  if (firstActionCharIdx < clean.length) {
    const prefix = clean.slice(0, firstActionCharIdx).trim();
    firstActionWordIdx = prefix ? prefix.split(/\s+/).filter(Boolean).length : 0;
  }
  const backstoryPct = wordCount > 0 ? round2(firstActionWordIdx / wordCount) : 1;

  const pauseList = Array.isArray(input.pauseGapsMs) ? input.pauseGapsMs : [];
  const longestPauseMs = pauseList.length > 0 ? Math.max(...pauseList.map((n) => Number(n) || 0)) : 0;

  const deterministicFlags: TelemetryFlag[] = [];
  if (wordCount < 60) deterministicFlags.push('TOO_SHORT');
  if (weOveruse) deterministicFlags.push('WE_OVERUSE');
  if (quantifiedMetricsCount === 0) deterministicFlags.push('NO_METRICS');
  if (backstoryPct > 0.45) deterministicFlags.push('BACKSTORY_BLOAT');
  if (fillerRatePerMin > 4) deterministicFlags.push('FILLER_OVERLOAD');
  if (pacingBand === 'too_slow') deterministicFlags.push('PACING_TOO_SLOW');
  if (pacingBand === 'rushed') deterministicFlags.push('PACING_RUSHED');
  if (longestPauseMs > 3000) deterministicFlags.push('AWKWARD_PAUSE');

  let ownershipPts = Math.round(Math.min(1, ownershipRatio * 1.15) * 25);
  if (iCount === 0) ownershipPts = 0;
  else if (weOveruse) ownershipPts = Math.min(ownershipPts, 8);
  else if (iCount >= 3 && ownershipRatio >= 0.35) ownershipPts = Math.max(ownershipPts, 18);

  let impactPts = quantifiedMetricsCount >= 3 ? 25 : quantifiedMetricsCount === 2 ? 20 : quantifiedMetricsCount === 1 ? 12 : 0;
  if (wordCount < 45) impactPts = Math.min(impactPts, 8);

  let structurePts = 20;
  if (backstoryPct > 0.65) structurePts = 4;
  else if (backstoryPct > 0.45) structurePts = 9;
  else if (backstoryPct > 0.30) structurePts = 15;
  if (wordCount < 60) structurePts = Math.min(structurePts, 8);

  let fluencyPts = 15;
  if (fillerRatePerMin > 8) fluencyPts = 2;
  else if (fillerRatePerMin > 4) fluencyPts = 6;
  else if (fillerRatePerMin > 2) fluencyPts = 11;
  if (longestPauseMs > 4000) fluencyPts = Math.max(0, fluencyPts - 4);
  else if (longestPauseMs > 3000) fluencyPts = Math.max(0, fluencyPts - 2);

  let pacingPts = 15;
  if (pacingBand === 'too_slow' || pacingBand === 'rushed') pacingPts = 7;
  if (wpm < 80 || wpm > 195) pacingPts = 3;

  const baselineScore = Math.max(0, Math.min(100, ownershipPts + impactPts + structurePts + fluencyPts + pacingPts));

  let verdict: BarRaiserVerdict = 'STRONG_HIRE';
  if (baselineScore < 55) verdict = 'STRONG_NO_HIRE';
  else if (baselineScore < 73) verdict = 'LEAN_NO_HIRE';
  else if (baselineScore < 85) verdict = 'LEAN_HIRE';

  return {
    wordCount,
    wpm,
    pacingBand,
    fillerCount,
    fillerRatePerMin,
    fillerBreakdown,
    iCount,
    weCount,
    ownershipRatio,
    quantifiedMetricsCount,
    backstoryPct,
    longestPauseMs,
    deterministicFlags,
    baselineScore,
    verdict,
  };
}

export function computeDrillEconomics(options?: {
  passPriceUsd?: number;
  includedMins?: number;
  drillMins?: number;
  aiSpeakSecsPerDrill?: number;
  mobileSttShare?: number;
  mobileSttRatePerMinUsd?: number;
  affiliateRate?: number;
  freeConversionRate?: number;
  freeDrillsPerTrial?: number;
  freeTrialUserMins?: number;
  paddlePct?: number;
  paddleFixedUsd?: number;
  includeStressTest?: boolean;
}): EconomicsSummary {
  const passPriceUsd = options?.passPriceUsd ?? 39;
  const includedMins = options?.includedMins ?? 120;
  const drillMins = options?.drillMins ?? 15;
  const aiSpeakSecsPerDrill = options?.aiSpeakSecsPerDrill ?? 120;
  const mobileSttShare = options?.mobileSttShare ?? 0.6;
  const mobileSttRatePerMinUsd = options?.mobileSttRatePerMinUsd ?? 0.0043;
  const affiliateRate = options?.affiliateRate ?? 0.35;
  const freeConversionRate = options?.freeConversionRate ?? 0.03;
  const freeDrillsPerTrial = options?.freeDrillsPerTrial ?? 1;
  const freeTrialUserMins = options?.freeTrialUserMins ?? 3;
  const paddlePct = options?.paddlePct ?? 0.05;
  const paddleFixedUsd = options?.paddleFixedUsd ?? 0.5;
  const includeStressTest = options?.includeStressTest ?? true;

  const ttsInputTokensPerDrill = 400;
  const ttsOutputTokensPerSec = 32;
  const ttsInputRatePer1M = 0.5;
  const ttsOutputAudioRatePer1M = 10.0;
  const textGradingCostPerDrill = 0.002;

  const ttsCostForSeconds = (secs: number) =>
    (ttsInputTokensPerDrill * ttsInputRatePer1M) / 1_000_000 +
    (secs * ttsOutputTokensPerSec * ttsOutputAudioRatePer1M) / 1_000_000;

  const aiCogsPerDrillUsd = round4(ttsCostForSeconds(aiSpeakSecsPerDrill) + textGradingCostPerDrill);
  const mobileSttPerDrillUsd = round4(drillMins * mobileSttShare * mobileSttRatePerMinUsd);
  const cogsPerDrillUsd = round4(aiCogsPerDrillUsd + mobileSttPerDrillUsd);

  const drillsPerPass = includedMins / drillMins;
  const paidPassAiCogsUsd = round4(drillsPerPass * aiCogsPerDrillUsd);
  const mobileSttCogsPerPassUsd = round4(includedMins * mobileSttShare * mobileSttRatePerMinUsd);
  const paidPassCogsUsd = round4(paidPassAiCogsUsd + mobileSttCogsPerPassUsd);

  const cogsPerFreeDiagnosticUsd = round4(
    ttsCostForSeconds(30) + textGradingCostPerDrill + freeTrialUserMins * mobileSttShare * mobileSttRatePerMinUsd,
  );
  const freeTrialsPerPaidBuyer = freeDrillsPerTrial / Math.max(0.001, freeConversionRate);
  const freeTierBurnPerPaidBuyerUsd = round4(freeTrialsPerPaidBuyer * cogsPerFreeDiagnosticUsd);

  const paddleFeeUsd = round2(passPriceUsd * paddlePct + paddleFixedUsd);
  const totalDirectCostUsd = round2(paidPassCogsUsd + freeTierBurnPerPaidBuyerUsd + paddleFeeUsd);
  const directGrossMarginUsd = round2(passPriceUsd - totalDirectCostUsd);
  const directGrossMarginPct = round2((directGrossMarginUsd / passPriceUsd) * 100);

  const affiliatePayoutUsd = round2(passPriceUsd * affiliateRate);
  const postAffiliateNetUsd = round2(directGrossMarginUsd - affiliatePayoutUsd);
  const postAffiliateNetMarginPct = round2((postAffiliateNetUsd / passPriceUsd) * 100);

  const summary: EconomicsSummary = {
    passPriceUsd,
    includedMins,
    drillMins,
    drillsPerPass,
    aiSpeakSecsPerDrill,
    mobileSttShare,
    aiCogsPerDrillUsd,
    mobileSttPerDrillUsd,
    cogsPerDrillUsd,
    paidPassAiCogsUsd,
    mobileSttCogsPerPassUsd,
    paidPassCogsUsd,
    cogsPerFreeDiagnosticUsd,
    freeTierBurnPerPaidBuyerUsd,
    paddleFeeUsd,
    directGrossMarginUsd,
    directGrossMarginPct,
    affiliatePayoutUsd,
    postAffiliateNetUsd,
    postAffiliateNetMarginPct,
  };

  if (includeStressTest) {
    summary.stressTest075PctConv = computeDrillEconomics({
      passPriceUsd,
      includedMins,
      drillMins,
      aiSpeakSecsPerDrill,
      mobileSttShare,
      mobileSttRatePerMinUsd,
      affiliateRate,
      freeConversionRate: 0.0075,
      freeDrillsPerTrial,
      freeTrialUserMins,
      paddlePct,
      paddleFixedUsd,
      includeStressTest: false,
    });
  }

  return summary;
}
