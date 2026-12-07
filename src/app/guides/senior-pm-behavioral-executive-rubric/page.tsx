import type { Metadata } from 'next';
import Link from 'next/link';
import { getCanonicalBaseUrl, SITE_CONFIG } from '@/lib/site';

const canonical = `${getCanonicalBaseUrl()}/guides/senior-pm-behavioral-executive-rubric`;

export const metadata: Metadata = {
  title: 'Senior & Principal PM Behavioral Rubric: High-Stakes Trade-offs & VP Pushback',
  description:
    'Behavioral grading criteria for Senior/Principal Product Manager interviews: executive alignment, customer revenue vs. platform debt trade-offs, and ownership telemetry.',
  alternates: { canonical },
  openGraph: {
    title: 'Senior & Principal PM Behavioral Executive Rubric',
    description:
      'Audit Senior PM answers for crisp 90-second executive framing, quantified ARR/retention trade-offs, and decisive leadership without backstory bloat.',
    url: canonical,
    type: 'article',
  },
};

export default function SeniorPmExecutiveGuidePage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: 'Senior & Principal PM Behavioral Rubric: High-Stakes Trade-offs & Executive Pushback',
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
          Senior &amp; Principal PM Behavioral Rubric: High-Stakes Trade-offs &amp; VP Pushback
        </h1>
        <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
          VP and Director interviewers pass mid-level PMs who execute roadmaps cleanly, then down-level them in executive behavioral rounds when stories sound like consensus facilitation instead of hard trade-off ownership.
        </p>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-800 bg-[#0f172a]/70 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-cyan-400">1. Headline the Decision in 15 Seconds</div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Executives have zero patience for chronological setup. Open with the stakes and call you made: &quot;I paused a $1.4M enterprise customization to fix checkout conversion bleeding 18% MoM—here is how I aligned Sales.&quot;
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0f172a]/70 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-cyan-400">2. Name the Explicit Opportunity Cost</div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            A trade-off is only real if saying yes to Option A permanently killed something valuable in Q3. Quantify both sides: engineer-weeks cut, accounts deferred, and exact churn/ARR risk accepted.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0f172a]/70 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-cyan-400">3. Own the Non-Consensus Pushback</div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Replace &quot;leadership felt&quot; or &quot;engineering wanted&quot; with first-person evidence: customer win-loss interviews you ran, cohort SQL you pulled, and the exact escalation artifact you wrote.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0f172a]/70 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-cyan-400">4. Zero Filler &amp; Crisp Post-Launch Metric</div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            High-leverage PM stories lose executive credibility with filler hedging (&quot;kinda&quot;, &quot;sort of&quot;, &quot;um&quot;) and vague outcomes (&quot;users loved it&quot;). Finish on retention %, NRR lift, or time-to-value delta.
          </p>
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link
          href="/mock/pm-executive-stakes"
          className="rounded-xl bg-cyan-400 hover:bg-cyan-300 px-4 py-2.5 text-xs font-bold text-slate-950 transition"
        >
          Practice Senior PM Stakes →
        </Link>
        <Link
          href="/compare/roledrill-vs-interview-copilots"
          className="rounded-xl border border-slate-700 hover:border-cyan-400 px-4 py-2.5 text-xs font-semibold text-slate-200 transition"
        >
          RoleDrill vs. Cheating Copilots →
        </Link>
      </div>
    </main>
  );
}
