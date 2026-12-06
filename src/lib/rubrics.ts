import type { TelemetryFlag, TranscriptAnalysis } from './telemetry';

export interface BehavioralRubric {
  id: 'amazon-l6-ownership' | 'staff-eng-conflict' | 'pm-executive-stakes';
  shortLabel: string;
  roleTitle: string;
  companyContext: string;
  promptQuestion: string;
  barRaiserChecklist: string[];
  weakSample: {
    transcript: string;
    durationSeconds: number;
    pauseGapsMs: number[];
  };
  strongSample: {
    transcript: string;
    durationSeconds: number;
    pauseGapsMs: number[];
  };
  strongRewriteTemplate: string;
  seoDescription: string;
  faqs: Array<{ question: string; answer: string }>;
}

export const BEHAVIORAL_RUBRICS: BehavioralRubric[] = [
  {
    id: 'amazon-l6-ownership',
    shortLabel: 'Amazon L6 LP',
    roleTitle: 'Senior / L6 Engineering & Leadership Ownership',
    companyContext: 'Amazon L6 Bar-Raiser (Ownership + Dive Deep)',
    promptQuestion:
      'Tell me about a time a critical production system or launch was failing outside your immediate team ownership and you stepped in to drive the fix.',
    barRaiserChecklist: [
      'Explicit first-person ownership ("I isolated / led / shipped") — never hide behind "we"',
      'Hard quantified impact ($, %, p99 latency ms, customer orders saved)',
      'Under 30% backstory before personal action began',
      '110–165 WPM pacing with <= 4 fillers/min and zero awkward pauses',
    ],
    weakSample: {
      transcript:
        'Um so basically our team had this huge migration project last quarter and uh we wanted to move our billing pipeline because like everyone thought the old system was kinda slow and you know our manager asked us to look into it. Sort of like six engineers worked on various pieces and we tried different approaches while discussing things in standup. Actually we shipped the update and everyone felt good about how our rollout went overall.',
      durationSeconds: 45,
      pauseGapsMs: [3400, 1200],
    },
    strongSample: {
      transcript:
        'When checkout p99 latency spiked to 1800ms during peak traffic, I isolated three unindexed Postgres queries in our payment router. I led the migration to batched read replicas, added a Redis cache layer, and shipped shadow traffic verification across 200k daily orders. My changes cut p99 latency by 72% down to 490ms and recovered $420k in quarterly GMV across 14 enterprise stores with zero downtime.',
      durationSeconds: 30,
      pauseGapsMs: [800, 950],
    },
    strongRewriteTemplate:
      '"Checkout p99 spiked to 1,800ms during peak load. I isolated 3 unindexed Postgres queries outside my repo, led the batched read-replica cutover + Redis cache, and shipped shadow verification across 200k daily orders—cutting latency 72% (490ms) and recovering $420k quarterly GMV."',
    seoDescription:
      'Practice Amazon L6 / Senior Leadership Principles behavioral rounds against an un-sycophantic AI Bar-Raiser measuring ownership, metrics, fillers, and pause gaps.',
    faqs: [
      {
        question: 'Why do L6 candidates fail Amazon Bar-Raiser interviews with ChatGPT prep?',
        answer:
          'ChatGPT is trained to be polite and rarely interrupts when you spend 50% of your answer on backstory or hide behind "we did X". An actual Bar-Raiser scores your specific first-person decision, quantified business metric, and trade-offs.',
      },
      {
        question: 'Does RoleDrill use an in-call cheating overlay?',
        answer:
          'No. RoleDrill is 100% policy-safe live voice practice before your interview—zero screen-share detection risk and zero $150/mo auto-renewal traps.',
      },
    ],
  },
  {
    id: 'staff-eng-conflict',
    shortLabel: 'Staff SWE Disagreement',
    roleTitle: 'Staff Engineer — Cross-Team Architecture Conflict',
    companyContext: 'Meta / Stripe / Google Staff Behavioral Panel',
    promptQuestion:
      'Describe a major technical architecture disagreement with a VP or peer Staff Engineer where you stood firm. How did you prove you were right?',
    barRaiserChecklist: [
      'State the exact opposing view clearly without sounding defensive',
      'Show the objective benchmark, prototype, or cost data YOU built to resolve the impasse',
      'Quantify engineering weeks saved, reliability %, or infrastructure $ delta',
    ],
    weakSample: {
      transcript:
        'So basically our architecture group was debating whether to rewrite the service in Go or keep Node and uh we went back and forth in meetings for weeks. Like our principal engineer really wanted a full rewrite because everyone thought microservices were cleaner. We sort of agreed to disagree at first and eventually our team compromised on a hybrid plan.',
      durationSeconds: 36,
      pauseGapsMs: [3200],
    },
    strongSample: {
      transcript:
        'Our VP pushed for a 6-month microservice rewrite while our PM demanded immediate shipping. I proposed a strangler-fig benchmark instead: I built a 48-hour load prototype proving Postgres connection pooling and JSONB indexing solved 94% of lock contention. That evidence won executive sign-off, saved 5 engineering months ($310k in team time), and cut API error rates by 81% across 40k daily active accounts.',
      durationSeconds: 28,
      pauseGapsMs: [750],
    },
    strongRewriteTemplate:
      '"Our VP pushed a 6-month rewrite; I built a 48-hour benchmark proving connection pooling + JSONB indexing resolved 94% of contention. My data secured sign-off, saved 5 engineering months ($310k), and cut API errors 81% across 40k accounts."',
    seoDescription:
      'Drill Staff Engineer technical disagreement behavioral questions with deterministic ownership and metric telemetry.',
    faqs: [
      {
        question: 'Does mentioning cross-team disagreements penalize my "I vs We" score?',
        answer:
          'No. RoleDrill distinguishes cross-team context ("our VP wanted X") from lack of personal ownership, flagging WE_OVERUSE only when you fail to state what you personally built, proved, or decided.',
      },
    ],
  },
  {
    id: 'pm-executive-stakes',
    shortLabel: 'Senior PM Stakes',
    roleTitle: 'Senior / Principal PM — Killing a High-Visibility Roadmap Bet',
    companyContext: 'Executive Product Sense & Leadership Panel',
    promptQuestion:
      'Tell me about a time leadership wanted to ship a flagship feature on a tight deadline, and your customer or funnel telemetry told you to kill or pivot it.',
    barRaiserChecklist: [
      'Name the executive sponsor and exact deadline pressure',
      'Highlight the falsification test or cohort telemetry YOU designed',
      'Quantify retention, churn, conversion %, or ARR preserved',
    ],
    weakSample: {
      transcript:
        'Um well last year leadership was super excited about launching an AI assistant tab and like we all knew the Q4 deadline was tight. Basically customers gave mixed feedback in calls so we noticed adoption wasn\'t great. After some discussions our team decided to simplify the onboarding flow and that seemed to help engagement.',
      durationSeconds: 34,
      pauseGapsMs: [3150],
    },
    strongSample: {
      transcript:
        'Three weeks before launch, our GM backed an AI sidebar slated for 120k users, but my 500-user beta telemetry showed 68% Day-7 churn and zero lift in paid conversion. I led a 48-hour customer call audit, killed the sidebar before GA, and shipped a 1-click inline workflow instead—lifting trial-to-paid from 2.1% to 5.4% and adding $640k in annualized ARR.',
      durationSeconds: 27,
      pauseGapsMs: [650],
    },
    strongRewriteTemplate:
      '"Three weeks before GA on a GM-backed AI sidebar, my 500-user beta showed 68% Day-7 churn. I ran a 48-hour audit, halted the sidebar launch, and shipped a 1-click inline workflow—lifting conversion from 2.1% to 5.4% (+$640k ARR)."',
    seoDescription:
      'Practice Senior and Principal PM executive judgment behavioral rounds with instant ownership, metric, and pacing diagnostics.',
    faqs: [
      {
        question: 'Why does PM prep focus on metric precision?',
        answer:
          'Senior PM panels instantly downgrade vague phrases like "helped engagement". RoleDrill audits whether you stated explicit baseline-to-post conversion, churn, or ARR numbers.',
      },
    ],
  },
];

export function getRubricById(id?: string | null): BehavioralRubric {
  return BEHAVIORAL_RUBRICS.find((r) => r.id === id) ?? BEHAVIORAL_RUBRICS[0];
}

const FLAG_DIAGNOSTICS: Record<TelemetryFlag, string> = {
  WE_OVERUSE: 'Low personal agency ("we/our" masked what YOU specifically drove).',
  NO_METRICS: 'Zero hard numbers cited ($, %, latency ms, engineering months, or customer scale).',
  BACKSTORY_BLOAT: 'Over 45% of spoken time burned on setup before stating personal action.',
  FILLER_OVERLOAD: 'Excessive filler cadence (>4/min) weakening L6 executive authority.',
  PACING_TOO_SLOW: 'Under 110 WPM — risks losing panel momentum on deep dives.',
  PACING_RUSHED: 'Over 165 WPM — blurs key trade-off numbers under stress.',
  AWKWARD_PAUSE: 'Acoustic dead air exceeded 3.0 seconds mid-answer.',
  TOO_SHORT: 'Under 60 words — insufficient STAR signal for L5/L6 bar calibration.',
};

const FLAG_PROBES: Record<TelemetryFlag, string> = {
  WE_OVERUSE:
    'Stop right there: you said "we" repeatedly. Strip out the team—what exact decision or technical artifact did YOU write or own alone?',
  NO_METRICS:
    'Wait—if I ask your VP tomorrow whether that project actually mattered, what exact dollar, percentage, or latency number proves it?',
  BACKSTORY_BLOAT:
    'You spent almost half the answer on background. Give me just two sentences on the exact moment you intervened and what trade-off you rejected.',
  FILLER_OVERLOAD:
    'Pause and reset: deliver your headline outcome in one crisp 20-second executive statement with zero hedging.',
  AWKWARD_PAUSE:
    'You stalled mid-thought—when the panel asks why your first option failed, what was Plan B?',
  PACING_RUSHED:
    'Slow down—you rushed past the trade-off. Why did you reject the simpler alternative?',
  PACING_TOO_SLOW:
    'Tighten the pace—skip the chronological setup and tell me the single hardest objection you overcame.',
  TOO_SHORT:
    'That is barely a summary. Walk me through the exact constraint, your alternative rejected, and the measurable post-launch result.',
};

export function buildDeterministicEvaluation(
  rubric: BehavioralRubric,
  analysis: TranscriptAnalysis,
  turn: number,
): {
  critiqueBullets: string[];
  followUpProbe: string;
  rewrittenAnswer: string;
} {
  const critiqueBullets = analysis.deterministicFlags
    .slice(0, 4)
    .map((f) => `${f}: ${FLAG_DIAGNOSTICS[f]}`);

  if (critiqueBullets.length === 0) {
    critiqueBullets.push(
      `Strong first-person ownership (${analysis.iCount} "I" vs ${analysis.weCount} "we") and ${analysis.quantifiedMetricsCount} quantified proof points at ${analysis.wpm} WPM.`,
    );
  }

  const primaryFlag = analysis.deterministicFlags[0];
  const followUpProbe =
    turn >= 2
      ? 'Final Bar-Raiser check: looking back 6 months later, what single flaw in your approach would you fix if rebuilding it today?'
      : primaryFlag
        ? FLAG_PROBES[primaryFlag]
        : 'Strong baseline. Now stress-test it: what critical edge case or stakeholder pushback nearly broke this launch, and how did you personally handle it?';

  return {
    critiqueBullets,
    followUpProbe,
    rewrittenAnswer: rubric.strongRewriteTemplate,
  };
}
