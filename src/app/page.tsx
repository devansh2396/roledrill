import Link from 'next/link';
import DrillWorkbench from '@/components/DrillWorkbench';
import { BEHAVIORAL_RUBRICS } from '@/lib/rubrics';
import { SITE_CONFIG } from '@/lib/site';

export default function HomePage() {
  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800/80 pb-6">
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-cyan-400">
            RoleDrill • Behavioral Leadership Bar-Raiser
          </div>
          <h1 className="mt-2 text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
            Find out if an Amazon L6 / Staff Bar-Raiser would pass or reject your answer in 30 seconds.
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-400 max-w-3xl">
            ChatGPT flatters vague &quot;we shipped it&quot; stories. RoleDrill audits first-person ownership, quantified scale metrics, backstory bloat, fillers, and real acoustic pauses—then rewrites your answer to 89/100 bar quality.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
            <span>Zero-login free Bar-Raiser diagnostic</span>
            <span className="text-slate-600">•</span>
            <span>Paddle-verified live checkout</span>
            <span className="text-slate-600">•</span>
            <Link href="/refund" className="text-emerald-300 hover:underline">
              14-day 100% money-back guarantee
            </Link>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <Link
            href="/guides"
            className="rounded-xl border border-slate-800 hover:border-slate-600 px-3 py-2 text-xs font-semibold text-slate-300 transition"
          >
            Rubric Guides
          </Link>
          <Link
            href="/partners"
            className="rounded-xl border border-slate-800 hover:border-slate-600 px-3 py-2 text-xs font-semibold text-slate-300 transition"
          >
            Partners (35%)
          </Link>
          <a
            href="#pricing"
            className="rounded-xl border border-slate-700 hover:border-cyan-400 px-3.5 py-2 text-xs font-semibold text-slate-200 transition"
          >
            $39 Sprint Pass
          </a>
        </div>
      </header>

      <DrillWorkbench />

      <section className="space-y-4">
        <h2 className="text-lg font-bold text-white">Role-Specific Behavioral Drills</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {BEHAVIORAL_RUBRICS.map((item) => (
            <Link
              key={item.id}
              href={`/mock/${item.id}`}
              className="rounded-xl border border-slate-800 bg-[#0f172a]/70 hover:border-cyan-400/60 p-4 transition block"
            >
              <div className="text-xs font-semibold text-cyan-400">{item.companyContext}</div>
              <div className="mt-1 font-bold text-white text-sm">{item.roleTitle}</div>
              <p className="mt-1.5 text-xs text-slate-400 line-clamp-2">{item.seoDescription}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-bold text-white">Bar-Raiser Guides &amp; Comparisons</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link
            href="/compare/roledrill-vs-chatgpt-voice"
            className="rounded-xl border border-slate-800 bg-[#0f172a]/70 hover:border-cyan-400/60 p-4 transition block"
          >
            <div className="text-xs font-semibold text-cyan-400">Comparison</div>
            <div className="mt-1 font-bold text-white text-sm">RoleDrill vs ChatGPT Voice</div>
            <p className="mt-1.5 text-xs text-slate-400">
              Why polite general chat fails L6 ownership while deterministic acoustic telemetry catches weak stories.
            </p>
          </Link>
          <Link
            href="/compare/roledrill-vs-interview-copilots"
            className="rounded-xl border border-slate-800 bg-[#0f172a]/70 hover:border-cyan-400/60 p-4 transition block"
          >
            <div className="text-xs font-semibold text-cyan-400">Policy &amp; Value</div>
            <div className="mt-1 font-bold text-white text-sm">RoleDrill vs Live Copilots</div>
            <p className="mt-1.5 text-xs text-slate-400">
              Zero in-call screen overlays and a capped $39 Sprint Pass instead of $150/mo renewal traps.
            </p>
          </Link>
          <Link
            href="/guides/amazon-l6-bar-raiser-rubric"
            className="rounded-xl border border-slate-800 bg-[#0f172a]/70 hover:border-cyan-400/60 p-4 transition block"
          >
            <div className="text-xs font-semibold text-cyan-400">Field Checklist</div>
            <div className="mt-1 font-bold text-white text-sm">Amazon L6 Bar-Raiser Rubric</div>
            <p className="mt-1.5 text-xs text-slate-400">
              Ownership (&quot;I vs we&quot;), &lt;30% backstory rule, quantified impact, and Turn-2 probe prep.
            </p>
          </Link>
        </div>
      </section>

      <footer className="border-t border-slate-800 pt-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
        <div>
          {SITE_CONFIG.brandName} by {SITE_CONFIG.companyName} • Practice tool (zero in-call overlays) • Support:{' '}
          <a href={`mailto:${SITE_CONFIG.supportEmail}`} className="text-slate-300 underline">
            {SITE_CONFIG.supportEmail}
          </a>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/guides" className="hover:text-slate-300">
            Guides
          </Link>
          <Link href="/partners" className="hover:text-slate-300">
            Partners (35%)
          </Link>
          <Link href="/compare/roledrill-vs-chatgpt-voice" className="hover:text-slate-300">
            vs ChatGPT
          </Link>
          <Link href="/terms" className="hover:text-slate-300">
            Terms
          </Link>
          <Link href="/privacy" className="hover:text-slate-300">
            Privacy
          </Link>
          <Link href="/refund" className="hover:text-slate-300">
            Refund Policy
          </Link>
        </div>
      </footer>
    </main>
  );
}
