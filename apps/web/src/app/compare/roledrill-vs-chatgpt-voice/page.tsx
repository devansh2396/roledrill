import type { Metadata } from 'next';
import Link from 'next/link';
import { getCanonicalBaseUrl, SITE_CONFIG } from '@/lib/site';

const canonical = `${getCanonicalBaseUrl()}/compare/roledrill-vs-chatgpt-voice`;

export const metadata: Metadata = {
  title: 'RoleDrill vs ChatGPT Voice for Amazon L6 & Staff Behavioral Interviews',
  description:
    'Why ChatGPT Voice flatters weak behavioral answers ("Great example!") while Amazon Bar-Raisers reject high "we" ratios, backstory bloat, and missing metrics.',
  alternates: { canonical },
  openGraph: {
    title: 'RoleDrill vs ChatGPT Voice for Amazon L6 & Staff Behavioral Prep',
    description:
      'Deterministic spoken telemetry ("I vs we" ratio, backstory %, RMS silence pauses) + un-sycophantic interrupting follow-ups.',
    url: canonical,
    type: 'article',
  },
};

const FAQS = [
  {
    q: 'Why does ChatGPT Voice say "Great answer!" to behavioral stories that fail Amazon L6?',
    a: 'General conversational assistants are optimized to be helpful and agreeable. Unless explicitly instrumented with deterministic counters, they rarely penalize 50% backstory bloat, passive "we shipped it" framing, or zero quantified latency/dollar impact.',
  },
  {
    q: 'What deterministic signals does RoleDrill compute before LLM feedback runs?',
    a: 'RoleDrill measures your exact spoken "I vs we" ownership ratio, opening backstory share before first-person action, words-per-minute cadence, filler words per minute, quantified business/latency metrics count, and Web Audio RMS silence gaps.',
  },
  {
    q: 'Can I test RoleDrill without paying or creating an account?',
    a: 'Yes. You can test deterministic telemetry and run one full adaptive Bar-Raiser drill free on /mock/amazon-l6-ownership or silent mobile text mode without signing up.',
  },
];

export default function CompareChatGptVoicePage() {
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: 'RoleDrill vs ChatGPT Voice for Behavioral Leadership Interviews',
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
          RoleDrill vs ChatGPT Voice for Amazon L6 &amp; Staff Behavioral Interviews
        </h1>
        <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
          Most senior engineers prepare behavioral stories in general chat assistants, hear encouraging feedback, and still get rejected in L6/Staff calibration because interviewers score acoustic delivery and personal ownership ruthlessly.
        </p>
      </div>

      <section className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0f172a]/70">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="border-b border-slate-800 bg-slate-950/70 text-slate-300">
            <tr>
              <th className="p-4 font-semibold">Dimension</th>
              <th className="p-4 font-semibold text-cyan-300">RoleDrill Bar-Raiser</th>
              <th className="p-4 font-semibold text-slate-400">Generic ChatGPT Voice</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800 text-slate-200">
            <tr>
              <td className="p-4 font-medium">First-Person Ownership (&quot;I vs we&quot;)</td>
              <td className="p-4">Counts exact &quot;I&quot; vs &quot;we&quot; tokens &amp; flags team-hiding</td>
              <td className="p-4 text-slate-400">Usually treats &quot;our team built X&quot; as sufficient</td>
            </tr>
            <tr>
              <td className="p-4 font-medium">Backstory Bloat</td>
              <td className="p-4">Penalizes answers spending &gt;30% setup before action</td>
              <td className="p-4 text-slate-400">Accepts 90-second architectural context dumps</td>
            </tr>
            <tr>
              <td className="p-4 font-medium">Acoustic Delivery &amp; Pauses</td>
              <td className="p-4">Web Audio RMS silence tracking + WPM + fillers/min</td>
              <td className="p-4 text-slate-400">No real-time acoustic telemetry breakdown</td>
            </tr>
            <tr>
              <td className="p-4 font-medium">Calibration Rewrite</td>
              <td className="p-4">Produces side-by-side 44/100 → 89/100 Bar rewrite + 9:16 card</td>
              <td className="p-4 text-slate-400">Long essay suggestions hard to rehearse out loud</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-white">Frequently Asked Questions</h2>
        <div className="space-y-3">
          {FAQS.map((item) => (
            <div key={item.q} className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-1.5">
              <h3 className="text-sm font-bold text-white">{item.q}</h3>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="rounded-2xl border border-cyan-500/30 bg-cyan-500/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-sm font-bold text-white">Run the 30-second Amazon L6 Bar-Raiser test free</div>
          <p className="text-xs text-cyan-100 mt-1">Zero signup required. Speak live or paste an answer silently on mobile.</p>
        </div>
        <Link
          href="/mock/amazon-l6-ownership"
          className="rounded-xl bg-cyan-400 hover:bg-cyan-300 px-4 py-2.5 text-xs font-bold text-slate-950 transition text-center"
        >
          Test L6 Ownership Free →
        </Link>
      </div>
    </main>
  );
}
