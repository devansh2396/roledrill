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
    { url: `${base}/terms`, lastModified: now, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${base}/privacy`, lastModified: now, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${base}/refund`, lastModified: now, changeFrequency: 'monthly', priority: 0.3 },
  ];
}
