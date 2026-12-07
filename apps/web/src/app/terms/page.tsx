import Link from 'next/link';
import { SITE_CONFIG } from '@/lib/site';

export const metadata = {
  title: 'Terms of Service',
};

export default function TermsPage() {
  return (
    <main className="max-w-3xl mx-auto px-4 py-12 space-y-6 text-sm text-slate-300 leading-relaxed">
      <Link href="/" className="text-xs text-cyan-400 hover:underline">
        ← Back to {SITE_CONFIG.brandName}
      </Link>
      <h1 className="text-2xl font-bold text-white">Terms of Service</h1>
      <p>
        {SITE_CONFIG.brandName} is operated by {SITE_CONFIG.companyName} ({SITE_CONFIG.supportEmail}). By using this practice platform, you agree that {SITE_CONFIG.brandName} is a structured mock-interview simulation and telemetry training tool—not an employment guarantee or real-time in-call cheating assistant.
      </p>
      <p>
        <strong>Sprint Pass &amp; Cohort Terms:</strong> The $39 30-Day Interview Sprint Pass grants 120 minutes of voice/AI practice within 30 calendar days with zero automatic renewal. The $199/mo Coach &amp; Bootcamp Cohort Plan renews monthly until cancelled with 1 click via Paddle billing portal.
      </p>
      <p>
        <strong>Payment Processing:</strong> All orders are processed by Paddle as Merchant of Record, handling tax calculation, receipts, and refunds.
      </p>
    </main>
  );
}
