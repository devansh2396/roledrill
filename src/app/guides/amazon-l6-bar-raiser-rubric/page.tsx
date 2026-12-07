import type { Metadata } from 'next';
import Link from 'next/link';
import { getCanonicalBaseUrl, SITE_CONFIG } from '@/lib/site';

const canonical = `${getCanonicalBaseUrl()}/guides/amazon-l6-bar-raiser-rubric`;

export const metadata: Metadata = {
  title: 'Amazon L6 Bar-Raiser Behavioral Rubric Checklist (Ownership & Dive Deep)',
  description:
    'The exact behavioral grading signals Amazon L6 Bar-Raisers look for in Ownership and Dive Deep stories: <30% backstory, first-person "I" scope, and quantified metrics.',
  alternates: { canonical },
  openGraph: {
    title: 'Amazon L6 Bar-Raiser Behavioral Rubric Checklist',
    description:
      'Audit your L6 Ownership and Dive Deep stories against the 4 quantitative Bar-Raiser signals.',
    url: canonical,
    type: 'article',
  },
};

export default function AmazonL6RubricGuidePage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: 'Amazon L6 Bar-Raiser Behavioral Rubric Checklist',
    url: canonical,
    author: { '@type': 'Organization', name: SITE_CONFIG.companyName },
    publisher: { '@type': 'Organization', name: SITE_CONFIG.companyName },
  };

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="space-y-3 border-b border-slate-800 pb-6">
        <Link href="/" className="text-xs font-semibold text-cyan-400 hover:underline">
          ← Back to RoleDrill Live Bar-Raiser
        </Link>
        <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
          Amazon L6 Bar-Raiser Behavioral Rubric Checklist
        </h1>
        <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
          L5 stories prove execution inside a well-defined task. L6 stories must prove autonomous diagnosis, cross-team trade-offs, and measurable business outcomes before the interviewer interrupts.
        </p>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-800 bg-[#0f172a]/70 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-cyan-400">1. First-Person Ownership (&quot;I vs We&quot;)</div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Bar-Raisers discount &quot;our team decided&quot; and &quot;we shipped&quot;. Explicitly state what you diagnosed, wrote, rejected, and escalated yourself.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0f172a]/70 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-cyan-400">2. Backstory Under 30%</div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            State the broken metric or business risk in 2 sentences max, then jump straight to your personal intervention. Never spend 45 seconds explaining team org charts.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0f172a]/70 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-cyan-400">3. Quantified Before / After Metrics</div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Cite concrete latency (ms), crash/error delta (%), weekly engineering hours saved, or quarterly revenue ($/GMV) recovered.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0f172a]/70 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-cyan-400">4. Calm Under Follow-Up Interruption</div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Expect Turn-2 probes on what option you rejected and what broke after rollout. Concise 25-second follow-ups win debrief votes.
          </p>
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
          href="/mock/amazon-l6-dive-deep"
          className="rounded-xl border border-slate-700 hover:border-cyan-400 px-4 py-2.5 text-xs font-semibold text-slate-200 transition"
        >
          Explore L6 Dive Deep →
        </Link>
      </div>
    </main>
  );
}
