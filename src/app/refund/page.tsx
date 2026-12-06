import Link from 'next/link';
import { SITE_CONFIG } from '@/lib/site';

export const metadata = {
  title: 'Refund Policy',
};

export default function RefundPage() {
  return (
    <main className="max-w-3xl mx-auto px-4 py-12 space-y-6 text-sm text-slate-300 leading-relaxed">
      <Link href="/" className="text-xs text-cyan-400 hover:underline">
        ← Back to {SITE_CONFIG.brandName}
      </Link>
      <h1 className="text-2xl font-bold text-white">14-Day Unconditional Refund Policy</h1>
      <p>
        If {SITE_CONFIG.brandName} fails to work cleanly on your device or does not improve how you structure your behavioral stories within 14 days of purchase, email{' '}
        <a href={`mailto:${SITE_CONFIG.supportEmail}`} className="text-cyan-400 underline">
          {SITE_CONFIG.supportEmail}
        </a>{' '}
        with your Paddle receipt ID for a prompt, full 100% refund—no 72-hour hoops or retention traps.
      </p>
    </main>
  );
}
