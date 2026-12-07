import type { MetadataRoute } from 'next';
import { getCanonicalBaseUrl } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  const base = getCanonicalBaseUrl();
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/webhooks/'],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
