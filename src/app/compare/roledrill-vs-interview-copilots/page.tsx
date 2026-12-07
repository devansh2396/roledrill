import type { Metadata } from 'next';
import Link from 'next/link';
import { getCanonicalBaseUrl, SITE_CONFIG } from '@/lib/site';

const canonical = `${getCanonicalBaseUrl()}/compare/roledrill-vs-interview-copilots`;

export const metadata: Metadata = {
  title: 'RoleDrill vs Live Interview Copilots (Zero Cheating Risk, Zero $150/mo Renewal)',
  description:
    'Compare policy-safe pre-interview behavioral training with RoleDrill ($39 one-time Sprint Pass) against live in-call teleprompter overlays.',
  alternates: { canonical },
  openGraph: {
    title: 'RoleDrill vs Live In-Call Interview Copilots',
    description:
      'Build real spoken muscle memory before your loop instead of risking screen-share detection or recurring auto-renewal subscriptions.',
    url: canonical,
    type: 'article',
  },
};

const FAQS = [
  {
    q: 'Does RoleDrill run an overlay inside Zoom, Meet, or Chime during interviews?',
    a: 'No. RoleDrill is strictly pre-interview voice and text practice before your loop. Employers increasingly flag eye-darting, screen-focus changes, and desktop overlays during live interviews; training ahead of time builds fluent muscle memory with zero compliance risk.',
  },
  {
    q: 'How does RoleDrill pricing avoid subscription traps?',
    a: 'You can test your story free with no credit card. Upgrading unlocks a capped $39 one-time 30-Day Sprint Pass (120 mins, zero auto-renewal) with a 14-day refund policy via Paddle.',
  },
];

export default function CompareCopilotsPage() {
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: 'RoleDrill vs Live In-Call Interview Copilots',
      url: canonical,
      author: { '@type': 'Organization', name: SITE_CONFIG.companyName },
      publisher: { '@type': 'Organization', name: SITE_CONFIG.companyName },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQS.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: item.a },
      })),
    },
  ];

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="space-y-3 border-b border-slate-800 pb-6">
        <Link href="/" className="text-xs font-semibold text-cyan-400 hover:underline">
          ← Back to RoleDrill Live Bar-Raiser
        </Link>
        <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
          RoleDrill vs Live In-Call Interview Copilots
        </h1>
        <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
          Reading generated scripts off an in-call overlay breaks eye contact, stalls when a Bar-Raiser interrupts mid-sentence, and risks immediate disqualification. RoleDrill trains you beforehand so your delivery holds up live under pressure.
        </p>
      </div>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-emerald-300">RoleDrill Approach</div>
          <ul className="space-y-2 text-xs sm:text-sm text-slate-200">
            <li>• 100% policy-safe pre-interview practice (zero screen overlays)</li>
            <li>• Trains Turn-2 recovery when interviewers cut off your backstory</li>
            <li>• Capped $39 one-time 30-day Sprint Pass (zero auto-renewals)</li>
            <li>• Built for engineers, Staff+, EMs, and Senior PMs</li>
          </ul>
        </div>
        <div className="rounded-2xl border border-red-500/30 bg-red-500/5 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-red-300">Live Teleprompter Copilots</div>
          <ul className="space-y-2 text-xs sm:text-sm text-slate-300">
            <li>• High risk of company policy violation / interviewer suspicion</li>
            <li>• Delays and rigid phrasing collapse during Bar-Raiser follow-ups</li>
            <li>• Often bundled into expensive recurring monthly billing</li>
            <li>• Builds dependency rather than concise ownership instincts</li>
          </ul>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-white">Frequently Asked Questions</h2>
        {FAQS.map((item) => (
          <div key={item.q} className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-1.5">
            <h3 className="text-sm font-bold text-white">{item.q}</h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{item.a}</p>
          </div>
        ))}
      </section>

      <div className="rounded-2xl border border-cyan-500/30 bg-cyan-500/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-sm font-bold text-white">Practice your Staff Disagreement or PM Tradeoff story</div>
          <p className="text-xs text-cyan-100 mt-1">Measure &quot;I vs we&quot; ratio and interrupt recovery free right in your browser.</p>
        </div>
        <Link
          href="/mock/staff-eng-conflict"
          className="rounded-xl bg-cyan-400 hover:bg-cyan-300 px-4 py-2.5 text-xs font-bold text-slate-950 transition text-center"
        >
          Run Staff Conflict Drill →
        </Link>
      </div>
    </main>
  );
}
