import type { MetadataRoute } from 'next';
import { BEHAVIORAL_RUBRICS } from '@/lib/rubrics';
import { getCanonicalBaseUrl } from '@/lib/site';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getCanonicalBaseUrl();
  const now = new Date();
  return [
    { url: base, lastModified: now, changeFrequency: 'weekly', priority: 1 },
    ...BEHAVIORAL_RUBRICS.map((r) => ({
      url: `${base}/mock/${r.id}`,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: 0.9,
    })),
    { url: `${base}/compare/roledrill-vs-chatgpt-voice`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/compare/roledrill-vs-interview-copilots`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/guides`, lastModified: now, changeFrequency: 'weekly', priority: 0.85 },
    { url: `${base}/guides/amazon-l6-bar-raiser-rubric`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/guides/meta-e5-e6-behavioral-rubric`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/guides/google-l5-googleyness-leadership-rubric`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/guides/senior-pm-behavioral-executive-rubric`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/guides/star-method-i-vs-we-ownership-senior-interviews`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/guides/staff-engineer-disagree-and-commit-behavioral-examples`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/guides/engineering-manager-behavioral-interview-rubric`, lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/partners`, lastModified: now, changeFrequency: 'monthly', priority: 0.75 },
    { url: `${base}/terms`, lastModified: now, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${base}/privacy`, lastModified: now, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${base}/refund`, lastModified: now, changeFrequency: 'monthly', priority: 0.3 },
  ];
}
