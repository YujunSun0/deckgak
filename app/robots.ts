import type { MetadataRoute } from 'next';
import { indexable, SITE_URL } from '@/lib/seo';

export const dynamic = 'force-dynamic';
// 공개 전(SITE_INDEX가 1이 아님)에는 모두 막는다. 관리 화면과 API는 늘 막는다.
export default function robots(): MetadataRoute.Robots {
  if (!indexable()) return { rules: { userAgent: '*', disallow: '/' } };
  return { rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/api/', '/panel'] }, sitemap: `${SITE_URL}/sitemap.xml` };
}
