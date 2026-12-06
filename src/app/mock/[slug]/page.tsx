import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import DrillWorkbench from '@/components/DrillWorkbench';
import { BEHAVIORAL_RUBRICS } from '@/lib/rubrics';
import { getCanonicalBaseUrl, SITE_CONFIG } from '@/lib/site';

export function generateStaticParams() {
  return BEHAVIORAL_RUBRICS.map((r) => ({ slug: r.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const rubric = BEHAVIORAL_RUBRICS.find((r) => r.id === slug);
  if (!rubric) return {};
  const canonical = `${getCanonicalBaseUrl()}/mock/${rubric.id}`;
  return {
    title: rubric.roleTitle,
    description: rubric.seoDescription,
    alternates: { canonical },
    openGraph: {
      title: `${rubric.roleTitle} | ${SITE_CONFIG.brandName}`,
      description: rubric.seoDescription,
      url: canonical,
      images: [
        {
          url: `/api/roast-card?format=og&score=44&verdict=STRONG_NO_HIRE&role=${encodeURIComponent(rubric.shortLabel)}`,
          width: 1200,
          height: 630,
        },
      ],
    },
  };
}

export default async function MockRubricPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const rubric = BEHAVIORAL_RUBRICS.find((r) => r.id === slug);
  if (!rubric) notFound();

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: rubric.faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: { '@type': 'Answer', text: faq.answer },
    })),
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />

      <div className="space-y-2 border-b border-slate-800 pb-6">
        <Link href="/" className="text-xs font-semibold text-cyan-400 hover:underline">
          ← All Behavioral Rubrics
        </Link>
        <div className="text-xs font-bold uppercase tracking-widest text-slate-400">{rubric.companyContext}</div>
        <h1 className="text-2xl sm:text-4xl font-extrabold text-white">{rubric.roleTitle}</h1>
        <p className="text-sm sm:text-base text-slate-400 max-w-3xl">{rubric.seoDescription}</p>
      </div>

      <DrillWorkbench initialRubricId={rubric.id} />

      <section className="rounded-2xl border border-slate-800 bg-[#0f172a]/70 p-6 space-y-4">
        <h2 className="text-lg font-bold text-white">Bar-Raiser Evaluation Checklist</h2>
        <ul className="space-y-2 text-sm text-slate-300">
          {rubric.barRaiserChecklist.map((item, i) => (
            <li key={i}>• {item}</li>
          ))}
        </ul>

        {rubric.faqs.length > 0 ? (
          <div className="pt-4 border-t border-slate-800 space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Frequently Asked Questions</h3>
            {rubric.faqs.map((faq, i) => (
              <div key={i} className="space-y-1">
                <div className="text-sm font-semibold text-white">{faq.question}</div>
                <p className="text-xs text-slate-400 leading-relaxed">{faq.answer}</p>
              </div>
            ))}
          </div>
        ) : null}
      </section>
    </main>
  );
}
