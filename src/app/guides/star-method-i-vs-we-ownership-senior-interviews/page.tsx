import type { Metadata } from 'next';
import Link from 'next/link';
import { getCanonicalBaseUrl, SITE_CONFIG } from '@/lib/site';

const canonical = `${getCanonicalBaseUrl()}/guides/star-method-i-vs-we-ownership-senior-interviews`;

export const metadata: Metadata = {
  title: 'Why Saying "We" Fails Senior Engineering Interviews: The 60/40 STAR Ownership Guide',
  description:
    'Fix first-person ownership ("I" vs "we") drift in L5, L6, and Staff engineering behavioral interviews with the <30% backstory rule and real 44/100 -> 89/100 rewrites.',
  alternates: { canonical },
  openGraph: {
    title: 'Why Saying "We" Fails Senior Engineering Interviews (60/40 STAR Guide)',
    description:
      'Learn how Bar-Raisers score spoken "I" vs "we" ratio, backstory bloat (<30%), and verifiable technical deltas in senior SWE interviews.',
    url: canonical,
    type: 'article',
  },
};

export default function StarIvsWeOwnershipGuidePage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: 'Why Saying "We" Fails Senior Engineering Interviews: The 60/40 STAR Ownership Guide',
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
          Why Saying &quot;We&quot; Fails Senior Engineering Interviews: The 60/40 STAR Ownership Guide
        </h1>
        <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
          Strong L5 and L6 candidates rarely fail behavioral loops because they lack good projects. They get down-leveled because spoken answers sound collaborative without isolating the exact architectural decision, debugging leap, or risk call they personally owned.
        </p>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-800 bg-[#0f172a]/70 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-cyan-400">1. Isolate Your Decision Boundary</div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            When an interviewer hears &quot;we migrated billing to replicas,&quot; they cannot verify if you authored the cutover or simply attended standup. State the exact component, RFC, or query bottleneck you owned alone.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0f172a]/70 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-cyan-400">2. Enforce the &lt;30% Backstory Budget</div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Reserve under 30% of your speaking time for Situation and Task. Spend at least 60% of your words on first-person Actions, rejected alternatives, and quantified Result metrics.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0f172a]/70 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-cyan-400">3. Credit Peers Without Erasing Judgment</div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Healthy seniority still names partners clearly: &quot;Our VP wanted a full rewrite; I benchmarked our Node connection pool for 48 hours and proved an index + pool fix eliminated 94% of lock contention.&quot;
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0f172a]/70 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-cyan-400">4. Anchor Every Outcome to One Hard Metric</div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Close every story with one verifiable delta: p99 latency drop in ms, incident volume saved, dollars recovered, or engineering months preserved.
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-950/70 p-6 space-y-4">
        <h2 className="text-base sm:text-lg font-bold text-white">Real Rewrite: 44/100 Weak vs. 89/100 Bar-Raiser Ready</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-rose-500/30 bg-rose-950/20 p-4 space-y-1.5">
            <div className="text-[11px] font-mono font-bold uppercase text-rose-300">Before (44/100 · WE_OVERUSE + BACKSTORY_BLOAT)</div>
            <p className="text-xs text-slate-300 leading-relaxed">
              &quot;So basically our team had this big checkout slowdown last quarter and we wanted to improve latency because everyone noticed retries failing. Our manager asked us to investigate, and six engineers worked on different parts until we rolled it out cleanly.&quot;
            </p>
          </div>
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-4 space-y-1.5">
            <div className="text-[11px] font-mono font-bold uppercase text-emerald-300">After (89/100 · Sharp Ownership &amp; Delta)</div>
            <p className="text-xs text-slate-200 leading-relaxed">
              &quot;Checkout p99 spiked to 1,800ms during peak load. I isolated 3 unindexed Postgres queries outside my repo, led the batched read-replica cutover with Redis caching, and verified shadow traffic across 200k daily orders, cutting latency 72% (490ms) and saving $420k quarterly GMV.&quot;
            </p>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link
          href="/mock/amazon-l6-ownership"
          className="rounded-xl bg-cyan-400 hover:bg-cyan-300 px-4 py-2.5 text-xs font-bold text-slate-950 transition"
        >
          Practice L6 Ownership Free →
        </Link>
        <Link
          href="/mock/staff-eng-conflict"
          className="rounded-xl border border-slate-700 hover:border-cyan-400 px-4 py-2.5 text-xs font-semibold text-slate-200 transition"
        >
          Practice Staff Conflict Round →
        </Link>
        <Link
          href="/guides"
          className="rounded-xl border border-slate-800 hover:border-slate-600 px-4 py-2.5 text-xs font-semibold text-slate-300 transition"
        >
          All Behavioral Rubrics →
        </Link>
      </div>
    </main>
  );
}
