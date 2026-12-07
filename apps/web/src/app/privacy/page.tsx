import Link from 'next/link';
import { SITE_CONFIG } from '@/lib/site';

export const metadata = {
  title: 'Privacy Policy',
};

export default function PrivacyPage() {
  return (
    <main className="max-w-3xl mx-auto px-4 py-12 space-y-6 text-sm text-slate-300 leading-relaxed">
      <Link href="/" className="text-xs text-cyan-400 hover:underline">
        ← Back to {SITE_CONFIG.brandName}
      </Link>
      <h1 className="text-2xl font-bold text-white">Privacy Policy</h1>
      <p>
        {SITE_CONFIG.brandName} ({SITE_CONFIG.companyName}) processes spoken audio and interview transcripts strictly in-session to compute deterministic delivery telemetry (WPM, filler cadence, ownership ratio, RMS pause length) and generate Bar-Raiser feedback.
      </p>
      <p>
        We do not sell your voice recordings or interview answers, and we do not train proprietary models on private candidate stories. Support and data deletion inquiries may be sent to{' '}
        <a href={`mailto:${SITE_CONFIG.supportEmail}`} className="text-cyan-400 underline">
          {SITE_CONFIG.supportEmail}
        </a>
        .
      </p>
    </main>
  );
}
