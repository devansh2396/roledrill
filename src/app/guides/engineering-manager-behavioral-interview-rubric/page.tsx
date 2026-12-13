import type { Metadata } from 'next';
import Link from 'next/link';
import { getCanonicalBaseUrl, SITE_CONFIG } from '@/lib/site';

const canonical = `${getCanonicalBaseUrl()}/guides/engineering-manager-behavioral-interview-rubric`;

export const metadata: Metadata = {
  title: 'Engineering Manager (EM) Behavioral Interview Rubric: Scope, People & Delivery Signals',
  description:
    'Calibrated FAANG Engineering Manager behavioral rubric covering underperformer calibration, delivery risk intervention, and measurable org predictability.',
  alternates: { canonical },
  openGraph: {
    title: 'Engineering Manager (EM) Behavioral Interview Rubric (Scope & People Bar)',
    description:
      'Avoid sounding like a hero Tech Lead in EM interviews: structure people accountability, written calibration plans, and sprint delivery deltas.',
    url: canonical,
    type: 'article',
  },
};

export default function EmBehavioralRubricGuidePage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: 'Engineering Manager (EM) Behavioral Interview Rubric: Scope, People & Delivery Signals',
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
          Engineering Manager (EM) Behavioral Interview Rubric: Scope, People &amp; Delivery Signals
        </h1>
        <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
          Tech Leads fail EM panels when every story ends with &quot;so I jumped into the PR and fixed it myself.&quot; Director-level panels hire managers who raise team leverage, address underperformance early with written fairness, and ship predictably without heroics.
        </p>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-800 bg-[#0f172a]/70 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-cyan-400">1. Observable Feedback Over Vague Labels</div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Replace &quot;they struggled with seniority&quot; with observable artifacts: 3 missed design milestones, unaddressed review feedback, or PR cycle time 2.5x above bar.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0f172a]/70 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-cyan-400">2. Clear 30-Day Support vs. Accountability Line</div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            State the exact calibration window, weekly written checkpoints, and peer mentorship you put in place—plus the decisive transition you drove when gaps remained.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0f172a]/70 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-cyan-400">3. Protect Team Morale &amp; Cross-Org Trust</div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Strong EM stories prove you shielded high performers from silent scope spillover and reset PM/partner commitments early instead of hiding slip risk until launch week.
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0f172a]/70 p-5 space-y-2">
          <div className="text-xs font-bold uppercase text-cyan-400">4. Report Team-Level Delivery Deltas</div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Measure results like a manager: sprint predictability lifted from 58% to 92%, on-call page volume cut 45%, or quarterly roadmap hit rate across 8 engineers.
          </p>
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link
          href="/mock/em-underperformer"
          className="rounded-xl bg-cyan-400 hover:bg-cyan-300 px-4 py-2.5 text-xs font-bold text-slate-950 transition"
        >
          Practice EM People Bar Round →
        </Link>
        <Link
          href="/mock/amazon-l6-deliver-results"
          className="rounded-xl border border-slate-700 hover:border-cyan-400 px-4 py-2.5 text-xs font-semibold text-slate-200 transition"
        >
          Practice L6 Delivery Stakes →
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
