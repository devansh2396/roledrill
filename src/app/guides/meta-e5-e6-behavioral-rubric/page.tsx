import type { Metadata } from 'next';
import Link from 'next/link';
import { getCanonicalBaseUrl, SITE_CONFIG } from '@/lib/site';

const canonical = `${getCanonicalBaseUrl()}/guides/meta-e5-e6-behavioral-rubric`;

export const metadata: Metadata = {
  title: 'Meta E5 / E6 Behavioral Rubric: Ambiguity, Scope & Anti-"We" Drift',
  description:
    'How Meta E5 (Senior) and E6 (Staff) behavioral interviewers calibrate ambiguity, proactive conflict resolution, and measurable org-level ownership.',
  alternates: { canonical },
  openGraph: {
    title: 'Meta E5 / E6 Behavioral Rubric: Ambiguity & Staff Scope',
    description:
      'Audit E5/E6 Meta behavioral stories for concrete first-person technical leadership, unprompted scope, and calm trade-off justification.',
    url: canonical,
    type: 'article',
  },
};

export default function MetaE5E6RubricGuidePage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: 'Meta E5 / E6 Behavioral Rubric: Ambiguity, Cross-Team Scope & Anti-"We" Drift',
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
          Meta E5 / E6 Behavioral Rubric: Ambiguity, Cross-Team Scope &amp; Anti-&quot;We&quot; Drift
        </h1>
        <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
          Meta calibration packets reject strong coders when behavioral signals show reactive execution rather than independent problem framing. At E5 you own ambiguous multi-week features; at E6 you reshape org-wide technical direction without waiting for a manager prompt.
        </p>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-800 bg-[#0f172a]/70 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-cyan-400">1. Ambiguity-to-Signal Framing</div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Meta Jedi/Behavioral panels look for how you defined success metrics before writing code. State the conflicting stakeholder goals you encountered and the concrete milestone rubric you forced agreement around.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0f172a]/70 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-cyan-400">2. Eliminate Passive &quot;We Aligned&quot; Phrasing</div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            &quot;We decided to deprecate the legacy service&quot; scores E4. State specifically: &quot;I authored the 3-option latency benchmark, presented cost deltas to two EM leads, and won sign-off for Option B.&quot;
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0f172a]/70 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-cyan-400">3. Honest Retrospective &amp; Course Correction</div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Meta heavily weights growth mindset without self-flagellation. Clearly name one assumption you got wrong, the early telemetry alert that caught it, and the guardrail you institutionalized afterward.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0f172a]/70 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-cyan-400">4. Keep Backstory Under 35 Seconds</div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Meta behavioral interviews are 45 minutes with 4–5 rapid probes. Overspending 60+ seconds explaining microservice architecture starves the conflict and impact signals required for E5/E6 hire votes.
          </p>
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link
          href="/mock/meta-e5-ambiguity"
          className="rounded-xl bg-cyan-400 hover:bg-cyan-300 px-4 py-2.5 text-xs font-bold text-slate-950 transition"
        >
          Practice Meta E5 Ambiguity →
        </Link>
        <Link
          href="/mock/staff-eng-conflict"
          className="rounded-xl border border-slate-700 hover:border-cyan-400 px-4 py-2.5 text-xs font-semibold text-slate-200 transition"
        >
          Practice E6 Staff Conflict →
        </Link>
      </div>
    </main>
  );
}
