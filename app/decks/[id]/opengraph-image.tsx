import { findDeck, mainLevel, planOf } from '@/lib/decks';
import { costOf, iconOf } from '@/lib/info';
import { ogImage, OG_SIZE } from '@/lib/og';
import { season } from '@/lib/seo';
import { currentPatch } from '@/src/patch.mjs';

export const size = OG_SIZE;
export const contentType = 'image/png';
export const alt = '덱 배치 미리보기';
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const d = await findDeck((await params).id);
  if (!d) return ogImage({ title: '없는 덱', line: '덱각', foot: '' });
  const units = (mainLevel(d)?.units ?? []).map((name) => ({ name, cost: costOf(name), icon: iconOf('unit', name) })).sort((a, b) => b.cost - a.cost);
  const line = [d.carry && `${d.carry} 캐리`, planOf(d)?.text, `시즌${season()} ${currentPatch()} 공략`].filter(Boolean).join(' · ');
  const st = d.stat, foot = st?.avg_place ? `${st.patch && st.patch !== currentPatch() ? `${st.patch} 전적 ` : ''}평균 ${Number(st.avg_place).toFixed(2)}등 · 4등 이내 ${(Number(st.top4) * 100).toFixed(1)}% · 공략 영상 ${d.sources.length}개` : `공략 영상 ${d.sources.length}개`;
  return ogImage({ title: d.name, line, tier: st?.tier, units, foot });
}
