// 링크 공유 미리보기 그림(1200x630). 글꼴은 Pretendard Bold(SIL OFL, assets/fonts).
import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export const OG_SIZE = { width: 1200, height: 630 };
export const COST: Record<number, string> = { 1: '#8f99ad', 2: '#35b36a', 3: '#4391ea', 4: '#c15ee2', 5: '#efb52e', 7: '#5ce1ff' };
export const TIER: Record<string, string> = { S: '#ff6b5e', A: '#ffb24d', B: '#62b0ff', C: '#93a0bf' };
export const font = () => readFile(join(process.cwd(), 'assets/fonts/Pretendard-Bold.otf'));

type Card = { title: string; line: string; tier?: string | null; units?: { icon?: string; cost: number; name: string }[]; foot: string };

export async function ogImage({ title, line, tier, units = [], foot }: Card) {
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: '#0c1122', color: '#edf0fa', padding: '56px 64px', fontFamily: 'Pretendard' }}>
      <div style={{ display: 'flex', fontSize: 40 }}>덱<span style={{ color: '#b6ee5a' }}>각</span></div>
      <div style={{ display: 'flex', alignItems: 'center', marginTop: 48, gap: 24 }}>
        {tier && <div style={{ display: 'flex', width: 84, height: 84, borderRadius: 18, background: TIER[tier] ?? '#93a0bf', color: '#10152a', fontSize: 56, alignItems: 'center', justifyContent: 'center' }}>{tier}</div>}
        <div style={{ display: 'flex', fontSize: title.length > 14 ? 64 : 80, lineHeight: 1.1 }}>{title}</div>
      </div>
      <div style={{ display: 'flex', fontSize: 34, color: '#a3aecb', marginTop: 20 }}>{line}</div>
      <div style={{ display: 'flex', gap: 14, marginTop: 'auto' }}>
        {units.slice(0, 9).map((u) => u.icon
          ? <img key={u.name} src={u.icon} width={104} height={104} style={{ borderRadius: 14, border: `5px solid ${COST[u.cost] ?? '#8f99ad'}` }} />
          : <div key={u.name} style={{ display: 'flex', width: 104, height: 104 }} />)}
      </div>
      <div style={{ display: 'flex', fontSize: 26, color: '#a3aecb', marginTop: 28 }}>{foot}</div>
    </div>,
    { ...OG_SIZE, fonts: [{ name: 'Pretendard', data: await font(), weight: 700, style: 'normal' }] },
  );
}
