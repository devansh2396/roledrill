import type { Metadata } from 'next';
import Link from 'next/link';
import { BEHAVIORAL_RUBRICS } from '@/lib/rubrics';
import { getCanonicalBaseUrl, SITE_CONFIG } from '@/lib/site';

const canonical = `${getCanonicalBaseUrl()}/guides`;

export const metadata: Metadata = {
  title: 'Behavioral Leadership Interview Rubrics & Bar-Raiser Guides',
  description:
    'Quantitative behavioral grading rubrics for Amazon L6 Bar-Raiser, Meta E5/E6, Google L5 Googleyness, and Senior/Principal PM executive interviews.',
  alternates: { canonical },
  openGraph: {
    title: 'Behavioral Leadership Interview Rubrics & Guides',
    description:
      'Audit first-person ownership ("I" vs "we"), backstory bloat (<30%), quantified impact, and vocal pacing across top engineering and PM panels.',
    url: canonical,
    type: 'website',
  },
};

const GUIDES = [
  {
    href: '/guides/amazon-l6-bar-raiser-rubric',
    badge: 'Amazon L6 · Bar-Raiser',
    title: 'Amazon L6 Bar-Raiser Behavioral Rubric Checklist (Ownership & Dive Deep)',
    summary:
      'Why L6 panels reject solid L5 stories: eliminating "we did X" drift, cutting backstory below 30%, and defending Turn-2 interruption probes.',
    ctaHref: '/mock/amazon-l6-ownership',
    ctaLabel: 'Practice Amazon L6 Free',
  },
  {
    href: '/guides/meta-e5-e6-behavioral-rubric',
    badge: 'Meta E5 / E6 · Scope & Ambiguity',
    title: 'Meta E5 / E6 Behavioral Rubric: Ambiguity, Cross-Team Scope & Anti-"We" Drift',
    summary:
      'How Meta engineering interviewers distinguish E5 execution from E6 Staff leadership across unstructured conflict, metric movement, and alignment.',
    ctaHref: '/mock/meta-e5-ambiguity',
    ctaLabel: 'Practice Meta E5/E6 Round',
  },
  {
    href: '/guides/google-l5-googleyness-leadership-rubric',
    badge: 'Google L5 / L6 · Googleyness & Leadership',
    title: 'Google L5 / Senior SWE Behavioral & Googleyness Rubric: Navigating Disagreement',
    summary:
      'Scoring principled pushback, objective prototypes over hierarchy, intellectual humility, and measurable engineering outcomes in Google panels.',
    ctaHref: '/mock/google-l5-cross-team',
    ctaLabel: 'Practice Google L5 Round',
  },
  {
    href: '/guides/senior-pm-behavioral-executive-rubric',
    badge: 'Senior / Principal PM · Executive Stakes',
    title: 'Senior & Principal PM Behavioral Rubric: High-Stakes Trade-offs & VP Pushback',
    summary:
      'Structuring revenue vs. reliability trade-offs, disagree-and-commit escalations, and crisp 90-second executive framing under hard questioning.',
    ctaHref: '/mock/pm-executive-stakes',
    ctaLabel: 'Practice Senior PM Round',
  },
  {
    href: '/guides/star-method-i-vs-we-ownership-senior-interviews',
    badge: 'L5 / L6 / Staff · Ownership & STAR',
    title: 'Why Saying "We" Fails Senior Engineering Interviews: The 60/40 STAR Ownership Guide',
    summary:
      'Cutting backstory below 30%, separating personal decisions from team context, and turning 44/100 answers into 89/100 Bar-Raiser signals.',
    ctaHref: '/mock/amazon-l6-ownership',
    ctaLabel: 'Practice Ownership Free',
  },
  {
    href: '/guides/staff-engineer-disagree-and-commit-behavioral-examples',
    badge: 'Staff / E6 · Disagree & Commit',
    title: 'Staff Engineer Behavioral Interview: Disagree & Commit Trade-Off Examples (L6/E6)',
    summary:
      'Steelmanning opposing executive proposals, settling architecture deadlocks with 48-hour benchmarks, and defending Turn-2 follow-up probes.',
    ctaHref: '/mock/staff-eng-conflict',
    ctaLabel: 'Practice Staff Conflict Free',
  },
  {
    href: '/guides/engineering-manager-behavioral-interview-rubric',
    badge: 'Engineering Manager · People & Delivery',
    title: 'Engineering Manager (EM) Behavioral Interview Rubric: Scope, People & Delivery Signals',
    summary:
      'Replacing IC heroics with observable calibration plans, accountability boundaries, and team-level delivery predictability deltas.',
    ctaHref: '/mock/em-underperformer',
    ctaLabel: 'Practice EM People Bar',
  },
];

export default function GuidesHubPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Behavioral Leadership Interview Rubrics & Bar-Raiser Guides',
    url: canonical,
    publisher: { '@type': 'Organization', name: SITE_CONFIG.companyName },
  };

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="space-y-3 border-b border-slate-800 pb-6">
        <Link href="/" className="text-xs font-semibold text-cyan-400 hover:underline">
          ← Back to RoleDrill Live Bar-Raiser
        </Link>
        <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
          Behavioral Leadership Interview Rubrics &amp; Guides
        </h1>
        <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-3xl">
          Calibrated behavioral rubrics built from real calibration signals: first-person ownership (&quot;I&quot; vs. &quot;we&quot;), backstory budget under 30%, quantified business deltas, and calm defense under follow-up interruption.
        </p>
      </div>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {GUIDES.map((g) => (
          <article key={g.href} className="rounded-2xl border border-slate-800 bg-[#0f172a]/70 p-6 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-cyan-400">
                {g.badge}
              </div>
              <h2 className="text-lg font-bold text-white leading-snug">
                <Link href={g.href} className="hover:text-cyan-300 transition">
                  {g.title}
                </Link>
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{g.summary}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-800/80">
              <Link
                href={g.href}
                className="rounded-lg bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-semibold text-white transition"
              >
                Read Rubric →
              </Link>
              <Link
                href={g.ctaHref}
                className="rounded-lg bg-cyan-400 hover:bg-cyan-300 px-3 py-1.5 text-xs font-bold text-slate-950 transition"
              >
                {g.ctaLabel}
              </Link>
            </div>
          </article>
        ))}
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-950/60 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-bold text-white">All Live RoleDrill Voice Practice Rounds</h2>
          <Link href="/compare/roledrill-vs-chatgpt-voice" className="text-xs text-cyan-400 hover:underline">
            Why RoleDrill beats ChatGPT Voice →
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {BEHAVIORAL_RUBRICS.map((rubric) => (
            <Link
              key={rubric.id}
              href={`/mock/${rubric.id}`}
              className="rounded-xl border border-slate-800 bg-[#0f172a]/80 hover:border-cyan-400/60 p-3.5 transition space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">{rubric.shortLabel}</span>
                <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-slate-900 text-cyan-300 border border-slate-700">
                  {rubric.tier === 'free' ? 'Free' : 'Sprint'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 line-clamp-2">{rubric.companyContext}</p>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
