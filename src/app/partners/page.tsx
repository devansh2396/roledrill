import type { Metadata } from 'next';
import Link from 'next/link';
import { PartnerLinkBuilder } from '@/components/PartnerLinkBuilder';
import { getCanonicalBaseUrl, SITE_CONFIG } from '@/lib/site';

const canonical = `${getCanonicalBaseUrl()}/partners`;

export const metadata: Metadata = {
  title: '35% Affiliate & Career Coach Partner Program',
  description:
    'Earn 35% ($13.65 per $39 Sprint Pass and $69.65/mo per $199 Cohort Pack) sharing RoleDrill behavioral voice diagnostics with senior SWE, Staff, EM, and PM candidates.',
  alternates: { canonical },
  openGraph: {
    title: 'RoleDrill 35% Partner & Coach Affiliate Program',
    description:
      'Generate instant ?ref= tracking links backed by 30-day persistence and verified Paddle checkout webhook attribution.',
    url: canonical,
    type: 'website',
  },
};

export default function PartnersPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: 'RoleDrill 35% Affiliate & Career Coach Partner Program',
    url: canonical,
    publisher: { '@type': 'Organization', name: SITE_CONFIG.companyName },
  };

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className="space-y-3 border-b border-slate-800 pb-6">
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/" className="text-xs font-semibold text-cyan-400 hover:underline">
            ← Live Bar-Raiser Home
          </Link>
          <Link href="/guides" className="text-xs text-slate-400 hover:text-white">
            Behavioral Rubrics
          </Link>
          <Link href="/mock/amazon-l6-ownership" className="text-xs text-slate-400 hover:text-white">
            Free L6 Mock Round
          </Link>
        </div>
        <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
          RoleDrill 35% Partner &amp; Coach Program
        </h1>
        <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-3xl">
          Share a free, zero-login spoken Bar-Raiser diagnostic with engineers and PMs preparing for L5, L6, Staff, and EM interviews—and earn 35% on every verified Paddle upgrade.
        </p>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-cyan-500/35 bg-[#0f172a]/80 p-5 space-y-1.5">
          <div className="text-xs font-mono font-bold uppercase text-cyan-400">Per $39 Sprint Pass</div>
          <div className="text-3xl font-extrabold text-white">$13.65</div>
          <p className="text-xs text-slate-400">35% flat payout on every one-time 30-Day Sprint Pass ($39).</p>
        </div>
        <div className="rounded-2xl border border-emerald-500/35 bg-[#0f172a]/80 p-5 space-y-1.5">
          <div className="text-xs font-mono font-bold uppercase text-emerald-400">Per $199/mo Cohort</div>
          <div className="text-3xl font-extrabold text-white">$69.65/mo</div>
          <p className="text-xs text-slate-400">35% recurring share for referred bootcamps &amp; coaching cohorts.</p>
        </div>
        <div className="rounded-2xl border border-slate-700 bg-[#0f172a]/80 p-5 space-y-1.5">
          <div className="text-xs font-mono font-bold uppercase text-slate-300">Attribution Window</div>
          <div className="text-3xl font-extrabold text-white">30 Days</div>
          <p className="text-xs text-slate-400">First-party ?ref= persistence wired directly to Paddle webhooks.</p>
        </div>
      </section>

      <PartnerLinkBuilder />

      <section className="rounded-2xl border border-slate-800 bg-slate-950/60 p-6 space-y-2.5 text-xs sm:text-sm text-slate-300">
        <h2 className="text-base font-bold text-white">How Attribution &amp; Monthly Payouts Work</h2>
        <p>
          1. Candidates land on any RoleDrill page with <code className="font-mono text-cyan-300">?ref=your-handle</code> or <code className="font-mono text-cyan-300">?via=your-handle</code>.
        </p>
        <p>
          2. Their referral tag is stored locally for 30 days and passed into Paddle Checkout <code className="font-mono text-cyan-300">customData.affiliateRef</code> + verified completion webhooks.
        </p>
        <p>
          3. Completed net-of-refund purchases settle monthly via Wise, PayPal, or UPI (14-day refund window respected; zero minimum payout threshold for verified creators).
        </p>
      </section>
    </main>
  );
}
