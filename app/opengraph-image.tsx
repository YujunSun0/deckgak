import { ogImage, OG_SIZE } from '@/lib/og';
import { season } from '@/lib/seo';

export const size = OG_SIZE;
export const contentType = 'image/png';
export const alt = '덱각 - 롤토체스 덱 추천';
export default async function Image() {
  return ogImage({ title: '이 템에 이 기물이면 무슨 덱?', line: `롤토체스 시즌${season()} 덱 티어표 · 덱 추천 · 배치 · 3신기`, foot: '공략 영상과 실제 게임 전적으로 정리해요' });
}
