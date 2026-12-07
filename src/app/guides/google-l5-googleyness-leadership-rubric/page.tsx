import type { Metadata } from 'next';
import Link from 'next/link';
import { getCanonicalBaseUrl, SITE_CONFIG } from '@/lib/site';

const canonical = `${getCanonicalBaseUrl()}/guides/google-l5-googleyness-leadership-rubric`;

export const metadata: Metadata = {
  title: 'Google L5 Behavioral & Googleyness Rubric: Disagreement & Cross-Team Scope',
  description:
    'What Google Hiring Committees grade in L5/L6 behavioral rounds: data-backed pushback, navigating ambiguity, psychological safety, and crisp technical scope.',
  alternates: { canonical },
  openGraph: {
    title: 'Google L5 Behavioral & Googleyness Rubric Checklist',
    description:
      'Calibrate Google L5/L6 Googleyness & Leadership stories for Hiring Committee packets with verifiable ownership and conflict resolution metrics.',
    url: canonical,
    type: 'article',
  },
};

export default function GoogleL5GoogleynessGuidePage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: 'Google L5 Behavioral & Googleyness Rubric: Navigating Technical Disagreement',
    url: canonical,
    author: { '@type': 'Organization', name: SITE_CONFIG.companyName },
    publisher: { '@type': 'Organization', name: SITE_CONFIG.companyName },
  };

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="space-y-3 border-b border-slate-800 pb-6">
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/guides" className="text-xs font-semibold text-cyan-400 hover:underline">
            ← All Behavioral Guides
          </Link>
          <Link href="/" className="text-xs text-slate-400 hover:text-white">
            Live Bar-Raiser Home
          </Link>
        </div>
        <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
          Google L5 / Senior SWE Behavioral &amp; Googleyness Rubric
        </h1>
        <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
          Google Hiring Committees read raw behavioral notes looking for evidence across two axes: emerging leadership in ambiguity and &quot;Googleyness&quot; (valuing objective truth over ego, elevating teammates, and pushing back constructively).
        </p>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-800 bg-[#0f172a]/70 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-cyan-400">1. Objective Prototype Over Opinion</div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            When disagreeing with a peer TL or L6 architect, strong L5/L6 candidates replace opinion debates with a bounded spike, load test, or RFC benchmark that makes the right technical choice self-evident.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0f172a]/70 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-cyan-400">2. Steelman the Opposing Constraint</div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Framing a partner team as &quot;slow&quot; or &quot;stubborn&quot; triggers immediate Googleyness red flags. Explain their real constraint (migration freeze, compliance deadline, on-call load) before showing how your proposal respected it.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0f172a]/70 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-cyan-400">3. Multiplicative Team Leverage</div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            L5/L6 signals require leverage beyond solo heroics. Quantify hours saved per week across X engineers, automated runbooks adopted, or cross-org SLAs unlocked by your architecture decision.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0f172a]/70 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-cyan-400">4. Calm Vocal Cadence Under Follow-Ups</div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Google interviewers routinely ask &quot;What if that senior peer still refused after your RFC?&quot;. Keep answers 115–160 WPM with crisp pause discipline instead of rambling defensively.
          </p>
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link
          href="/mock/google-l5-cross-team"
          className="rounded-xl bg-cyan-400 hover:bg-cyan-300 px-4 py-2.5 text-xs font-bold text-slate-950 transition"
        >
          Practice Google L5 Cross-Team →
        </Link>
        <Link
          href="/guides/amazon-l6-bar-raiser-rubric"
          className="rounded-xl border border-slate-700 hover:border-cyan-400 px-4 py-2.5 text-xs font-semibold text-slate-200 transition"
        >
          Compare Amazon L6 Rubric →
        </Link>
      </div>
    </main>
  );
}
