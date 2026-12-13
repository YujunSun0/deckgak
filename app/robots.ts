import type { MetadataRoute } from 'next';
import { indexable, SITE_URL } from '@/lib/seo';

export const dynamic = 'force-dynamic';
// 수집을 막을 때(SITE_INDEX=0, 미리보기)는 모두 막는다. 관리 화면과 API는 늘 막는다.
export default function robots(): MetadataRoute.Robots {
  if (!indexable()) return { rules: { userAgent: '*', disallow: '/' } };
  return { rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/api/', '/panel'] }, sitemap: `${SITE_URL}/sitemap.xml` };
}
