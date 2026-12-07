import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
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
      </body>
    </html>
  );
}
