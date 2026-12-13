import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import Link from 'next/link';
import Script from 'next/script';
import './globals.css';
import { PostHogProvider } from '@/components/PostHogProvider';
import { getCanonicalBaseUrl, SITE_CONFIG } from '@/lib/site';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono' });

const baseUrl = getCanonicalBaseUrl();

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: {
    default: 'RoleDrill — Un-Sycophantic Behavioral Leadership Bar-Raiser',
    template: '%s | RoleDrill',
  },
  description:
    'Live spoken Bar-Raiser diagnostics for Senior/Staff SWE, EM, and PM behavioral interviews. Measure first-person ownership, quantified impact, fillers, and pauses—without $150/mo auto-renewal traps.',
  alternates: { canonical: baseUrl },
  openGraph: {
    title: 'RoleDrill — Un-Sycophantic Behavioral Leadership Bar-Raiser',
    description:
      'Audit ownership ("I" vs "we"), quantified metrics, backstory bloat, and RMS pauses in 30 seconds.',
    url: baseUrl,
    siteName: SITE_CONFIG.brandName,
    type: 'website',
    images: [{ url: '/opengraph-image', width: 1200, height: 630 }],
  },
  robots: { index: true, follow: true },
  verification: {
    google: 'XeMkywcu4v81DW9S9Yj1NmhrWhu7WJzU1HCUuc34SK0',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: SITE_CONFIG.brandName,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    url: baseUrl,
    publisher: {
      '@type': 'Organization',
      name: SITE_CONFIG.companyName,
      email: SITE_CONFIG.supportEmail,
    },
    offers: [
      { '@type': 'Offer', price: '0', priceCurrency: 'USD', name: 'Free Behavioral Diagnostic' },
      { '@type': 'Offer', price: '39', priceCurrency: 'USD', name: '30-Day Interview Sprint Pass (120 mins)' },
      { '@type': 'Offer', price: '199', priceCurrency: 'USD', name: 'Coach & Bootcamp 25-Seat Monthly Cohort' },
    ],
  };

  return (
    <html lang="en" className={`${inter.variable} ${mono.variable}`}>
      <body className="min-h-screen bg-[#070b14] text-slate-50 font-sans antialiased">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <PostHogProvider />
        {SITE_CONFIG.paddle.clientToken ? (
          <Script src="https://cdn.paddle.com/paddle/v2/paddle.js" strategy="afterInteractive" />
        ) : null}
        {children}
        <footer className="border-t border-slate-800/80 bg-[#050810] py-8 px-4 sm:px-6 text-xs text-slate-400">
          <div className="max-w-5xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-zinc-950 border border-slate-800">
                <svg viewBox="0 0 120 120" width="14" height="14" fill="none" aria-hidden="true">
                  <path d="M99 14 L42 14 L18 38 L18 47 L40 69 L44 69 L62 51 L49 51 L39.5 41.5 L49 32 L81 32 Z" fill="#10B981" />
                  <path d="M21 106 L78 106 L102 82 L102 73 L80 51 L76 51 L58 69 L71 69 L80.5 78.5 L71 88 L39 88 Z" fill="#F8FAFC" />
                </svg>
              </span>
              <span>
                Built by <span className="font-semibold text-slate-200">{SITE_CONFIG.companyName}</span> &bull;{' '}
                <a href={`mailto:${SITE_CONFIG.supportEmail}`} className="text-cyan-400 hover:underline">
                  {SITE_CONFIG.supportEmail}
                </a>
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/guides" className="hover:text-white">
                Rubric Guides
              </Link>
              <Link href="/partners" className="hover:text-white">
                35% Partner Program
              </Link>
              <Link href="/compare/roledrill-vs-chatgpt-voice" className="hover:text-white">
                vs ChatGPT Voice
              </Link>
              <Link href="/terms" className="hover:text-white">
                Terms
              </Link>
              <Link href="/privacy" className="hover:text-white">
                Privacy
              </Link>
              <Link href="/refund" className="hover:text-white">
                Refund
              </Link>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
