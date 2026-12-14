// SNS·쇼츠용 세로 덱 카드(1080x1920). 사이트 자료로만 그린다(AI 그림 아님). 쇼츠 화면 아래 300px과 오른쪽은
// 유튜브 버튼에 가리므로 중요한 내용은 가운데에 둔다.
import { ImageResponse } from 'next/og';
import { COST, font, TIER } from './og';

export const CARD_SIZE = { width: 1080, height: 1920 };
type Pic = { name: string; icon?: string; cost?: number };
export type CardData = { title: string; tier?: string | null; badge?: string; line: string; when: string; units: Pic[]; items: Pic[]; stats: string[]; url: string };

export async function cardImage(c: CardData) {
  const muted = '#a3aecb';
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: '#0c1122', color: '#edf0fa', padding: '96px 72px 0', fontFamily: 'Pretendard' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', fontSize: 52 }}>덱<span style={{ color: '#b6ee5a' }}>각</span></div>
        {c.badge && <div style={{ display: 'flex', fontSize: 38, color: '#10152a', background: '#b6ee5a', borderRadius: 40, padding: '10px 28px' }}>{c.badge}</div>}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 28, marginTop: 56 }}>
        {c.tier && <div style={{ display: 'flex', flexShrink: 0, width: 120, height: 120, borderRadius: 24, background: TIER[c.tier] ?? '#93a0bf', color: '#10152a', fontSize: 80, alignItems: 'center', justifyContent: 'center' }}>{c.tier}</div>}
        <div style={{ display: 'flex', fontSize: c.title.length > 12 ? 76 : 96, lineHeight: 1.15 }}>{c.title}</div>
      </div>
      <div style={{ display: 'flex', fontSize: 42, color: muted, marginTop: 28 }}>{c.line}</div>
      {c.when && <div style={{ display: 'flex', fontSize: 46, lineHeight: 1.4, marginTop: 40, padding: '32px 40px', background: '#161d36', borderRadius: 28 }}>{c.when}</div>}
      <div style={{ display: 'flex', fontSize: 38, color: muted, marginTop: 44 }}>배치</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, marginTop: 20 }}>
        {c.units.slice(0, 10).map((u) => (
          <div key={u.name} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 148 }}>
            {u.icon ? <img src={u.icon} width={140} height={140} style={{ borderRadius: 22, border: `7px solid ${COST[u.cost ?? 0] ?? '#8f99ad'}` }} /> : <div style={{ display: 'flex', width: 140, height: 140 }} />}
            <div style={{ display: 'flex', fontSize: 30, marginTop: 8 }}>{u.name}</div>
          </div>
        ))}
      </div>
      {c.items.length > 0 && <div style={{ display: 'flex', fontSize: 38, color: muted, marginTop: 36 }}>핵심 아이템</div>}
      <div style={{ display: 'flex', gap: 28, marginTop: 20 }}>
        {c.items.slice(0, 3).map((i) => (
          <div key={i.name} style={{ display: 'flex', alignItems: 'center', gap: 16, background: '#161d36', borderRadius: 20, padding: '12px 20px 12px 12px' }}>
            {i.icon && <img src={i.icon} width={84} height={84} style={{ borderRadius: 14 }} />}
            <div style={{ display: 'flex', fontSize: 32 }}>{i.name}</div>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 40, fontSize: 36, color: muted }}>
        {c.stats.filter(Boolean).map((t) => <div key={t} style={{ display: 'flex' }}>{t}</div>)}
      </div>
      <div style={{ display: 'flex', fontSize: 34, color: '#b6ee5a', marginTop: 28 }}>{c.url}</div>
      <div style={{ display: 'flex', fontSize: 24, color: '#6f7a99', marginTop: 12 }}>덱각은 Riot Games의 보증을 받지 않은 팬 사이트예요.</div>
    </div>,
    { ...CARD_SIZE, fonts: [{ name: 'Pretendard', data: await font(), weight: 700, style: 'normal' }] },
  );
}
