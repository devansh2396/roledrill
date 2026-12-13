import type { Metadata } from 'next';
import Link from 'next/link';
import { getCanonicalBaseUrl, SITE_CONFIG } from '@/lib/site';

const canonical = `${getCanonicalBaseUrl()}/guides/staff-engineer-disagree-and-commit-behavioral-examples`;

export const metadata: Metadata = {
  title: 'Staff Engineer Behavioral Interview: Disagree & Commit Trade-Off Examples (L6/E6)',
  description:
    'How Staff SWE / Principal interview panels grade technical disagreement, objective 48-hour prototypes over rank, and Turn-2 follow-up defense.',
  alternates: { canonical },
  openGraph: {
    title: 'Staff Engineer Behavioral Interview: Disagree & Commit Examples (L6/E6)',
    description:
      'Avoid sounding defensive or passive on Staff architecture conflict prompts with benchmark-driven influence and measurable trade-offs.',
    url: canonical,
    type: 'article',
  },
};

export default function StaffDisagreeCommitGuidePage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: 'Staff Engineer Behavioral Interview: Disagree & Commit Trade-Off Examples (L6/E6)',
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
          Staff Engineer Behavioral Interview: Disagree &amp; Commit Trade-Off Examples (L6/E6)
        </h1>
        <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
          At L6/E6, technical disagreement answers separate senior ICs who win arguments in Slack from Staff engineers who de-risk multi-team bets with objective prototypes, clear cost models, and zero ego.
        </p>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-800 bg-[#0f172a]/70 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-cyan-400">1. Steelman the Opposing Executive Case</div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Never frame a VP or peer Staff engineer as stubborn. State in one sentence why their proposal looked rational under their constraints (audit deadline, isolation goal, or hiring timeline).
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0f172a]/70 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-cyan-400">2. Replace Opinion With a 48-Hour Benchmark</div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            High-bar panels discount &quot;we debated in architecture review.&quot; Show the exact synthetic load test, migration cost ledger, or canary prototype you built yourself to settle the dispute objectively.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0f172a]/70 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-cyan-400">3. Explain the Rejected Simpler Alternative</div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Turn-2 Bar-Raiser probes almost always ask: &quot;Why not just add read replicas or shard later?&quot; Pre-empt that probe by naming one concrete operational constraint you tested and ruled out.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0f172a]/70 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-cyan-400">4. Quantify Team-Weeks &amp; Reliability Won</div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Tie the final alignment to hard organizational ROI: engineering months preserved, API error-rate drops, cloud spend avoided, or stalled enterprise revenue unblocked ahead of schedule.
          </p>
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link
          href="/mock/staff-eng-conflict"
          className="rounded-xl bg-cyan-400 hover:bg-cyan-300 px-4 py-2.5 text-xs font-bold text-slate-950 transition"
        >
          Practice Staff Conflict Free →
        </Link>
        <Link
          href="/mock/google-l5-cross-team"
          className="rounded-xl border border-slate-700 hover:border-cyan-400 px-4 py-2.5 text-xs font-semibold text-slate-200 transition"
        >
          Practice Google L5 Influence →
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
