import { jsonLd, SITE_NAME, SITE_URL } from '@/lib/seo';

// 검색 결과에 "덱각 › 도감 › 유물 목록"처럼 이동 경로를 보여 주는 구조화 데이터(BreadcrumbList). 화면에는 안 보인다.
// list: [이름, 주소] 순서대로. 맨 앞 홈은 자동으로 붙는다. names를 주면 그 페이지의 목록(ItemList)도 함께 알린다.
export function Crumbs({ list, names }: { list: [string, string][]; names?: string[] }) {
  const crumbs = { '@type': 'BreadcrumbList', itemListElement: [[SITE_NAME, '/'] as [string, string], ...list].map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE_URL}${path === '/' ? '' : path}` })) };
  const items = names?.length ? [{ '@type': 'ItemList', name: list.at(-1)?.[0], numberOfItems: names.length, itemListElement: names.slice(0, 100).map((name, i) => ({ '@type': 'ListItem', position: i + 1, name })) }] : [];
  return <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({ '@context': 'https://schema.org', '@graph': [crumbs, ...items] })} />;
}
