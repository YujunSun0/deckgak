'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

type Img = { name: string; icon?: string };
export type Tip = {
  icon?: string; cost?: number; text?: string; sub?: string; stat?: string | null; stats?: string[]; items?: Img[]; steps?: [number, string][];
  skills?: { traits: Img[]; skill: string; text: string; mana: string | null; unlock: string | null }[];
  decks?: { id: string; name: string; tier: string | null }[];
  changed?: { patch: string; lines: string[] }[];
};
let cache: Promise<Record<string, Tip>> | null = null;
const load = () => (cache ??= fetch('/tips').then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).catch((e) => { cache = null; throw e; }));

// data-tip="unit:카이사"가 붙은 곳 어디서나 말풍선을 띄운다. 마우스는 올리기, 터치는 탭(버튼과 눌러서 여는 카드는 길게 누르기).
export function Tips() {
  const [data, setData] = useState<Record<string, Tip>>({});
  const [on, setOn] = useState<{ key: string; el: Element; touch: boolean } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const path = usePathname();

  useEffect(() => setOn(null), [path]);
  useEffect(() => {
    let timer = 0, hold = 0, closed = 0, shown = false, over: Element | null = null, touch = false, held = false, x = 0, y = 0;
    const at = (t: EventTarget | null) => (t instanceof Element ? t.closest('[data-tip]') : null);
    const inBox = (t: EventTarget | null) => t instanceof Node && !!box.current?.contains(t);
    const show = (el: Element) => { shown = true; setOn({ key: el.getAttribute('data-tip')!, el, touch }); load().then(setData, () => setOn(null)); };
    const later = (f: () => void, ms: number) => { clearTimeout(timer); timer = window.setTimeout(f, ms); };
    const hide = () => { clearTimeout(timer); if (shown) closed = Date.now(); shown = false; setOn(null); };
    const on = <K extends keyof DocumentEventMap>(name: K, f: (e: DocumentEventMap[K]) => void) => {
      document.addEventListener(name, f, true);
      return () => document.removeEventListener(name, f, true);
    };
    const off = [
      on('pointerover', (e) => {
        if (e.pointerType !== 'mouse') return;
        const el = at(e.target);
        if (el === over) return;
        over = el;
        // 벗어나면 바로 닫고, 방금까지 보고 있었으면 다음 것은 기다리지 않고 띄운다.
        const quick = shown || Date.now() - closed < 300;
        hide();
        if (el) { if (quick) show(el); else later(() => show(el), el.closest('button') ? 150 : 60); }
      }),
      on('pointerout', (e) => { if (e.pointerType === 'mouse' && !e.relatedTarget) { over = null; hide(); } }),
      on('pointerdown', (e) => {
        touch = e.pointerType !== 'mouse'; held = false; x = e.clientX; y = e.clientY;
        clearTimeout(hold);
        const el = at(e.target);
        if (touch && el?.closest('button, [data-press]')) hold = window.setTimeout(() => { held = true; show(el); }, 450);
      }),
      on('pointermove', (e) => { if (Math.hypot(e.clientX - x, e.clientY - y) > 10) clearTimeout(hold); }),
      on('pointerup', () => clearTimeout(hold)),
      on('pointercancel', () => clearTimeout(hold)),
      on('click', (e) => {
        if (inBox(e.target)) return;
        // 고르거나 카드를 연 뒤에는 말풍선이 가리지 않게 한다.
        if (!touch) { if (at(e.target)?.closest('button, [data-press]')) hide(); return; }
        if (held) { held = false; e.preventDefault(); e.stopPropagation(); return; }
        const el = at(e.target);
        if (el && !el.closest('button, a, [data-press]')) show(el); else hide();
      }),
      on('contextmenu', (e) => { if (touch && at(e.target)) e.preventDefault(); }),
      on('focusin', (e) => { const el = at(e.target); if (el && el.matches(':focus-visible')) show(el); }),
      on('focusout', (e) => { if (at(e.target) && !inBox(e.relatedTarget)) hide(); }),
      on('keydown', (e) => { if (e.key === 'Escape') hide(); }),
      on('scroll', (e) => { if (!inBox(e.target)) { shown = false; setOn(null); } }),
    ];
    return () => { clearTimeout(timer); clearTimeout(hold); off.forEach((f) => f()); };
  }, []);

  const tip = on && data[on.key];
  useLayoutEffect(() => {
    const b = box.current;
    if (!b || !on) return;
    const r = on.el.getBoundingClientRect(), w = b.offsetWidth, h = b.offsetHeight, W = document.documentElement.clientWidth, H = window.innerHeight;
    b.style.left = `${Math.max(8, Math.min(r.left + r.width / 2 - w / 2, W - w - 8))}px`;
    const panel = W > 860 ? on.el.closest('.finder-in')?.getBoundingClientRect() : null;
    // 고르는 칸에서는 다른 그림을 가리지 않게 칸 오른쪽에 띄운다.
    if (panel) { b.style.left = `${panel.right + 8}px`; b.style.top = `${Math.max(8, Math.min(r.top, H - h - 8))}px`; return; }
    const below = r.bottom + 8, above = r.top - h - 8;
    // 모달에서는 닫기 버튼을 가리지 않는다.
    const lo = (on.el.closest('.modal')?.querySelector('.modal-body')?.getBoundingClientRect().top ?? 0) + 8;
    b.style.top = `${below + h <= H - 8 ? below : above >= lo ? above : Math.max(lo, H - h - 8)}px`;
  }, [on, tip]);
  if (!on || !tip) return null;
  const name = on.key.slice(on.key.indexOf(':') + 1), unit = !!tip.cost;
  return (
    <div className={on.touch ? 'tip touch' : 'tip'} ref={box} role="tooltip">
      <div className="tip-head">
        {tip.icon && <img src={tip.icon} alt="" className={unit ? `icon unit cost${tip.cost}` : 'icon'} width={44} height={44} />}
        <div><strong>{name}</strong>{unit && <small>{tip.cost}코스트{tip.stat ? ` · ${tip.stat}` : ''}</small>}{tip.sub && <small>{tip.sub}</small>}</div>
      </div>
      {!!tip.stats?.length && <ul className="stat-chips tip-stats">{tip.stats.map((c) => <li key={c}>{c}</li>)}</ul>}
      {tip.skills?.map((s, i) => (
        <div key={i} className="tip-skill">
          <div className="tip-tags">{s.traits.map((t) => <span key={t.name}>{t.icon && <img src={t.icon} alt="" width={16} height={16} />}{t.name}</span>)}</div>
          <p><b>{s.skill}</b>{s.mana && <small>마나 {s.mana}</small>}</p>
          <p className="tip-text">{s.text}</p>
          {s.unlock && <p className="unlock"><b>해금</b> {s.unlock}</p>}
        </div>
      ))}
      {tip.text && <p className="tip-text">{tip.text}</p>}
      {!!tip.steps?.length && <ul className="tip-steps">{tip.steps.map(([n, t]) => <li key={n}><b>{n}</b><span>{t}</span></li>)}</ul>}
      {!!tip.items?.length && <div className="tip-row"><small>{unit ? '많이 쓰는 템' : '재료'}</small>{tip.items.map((x, i) => <span key={i} className="tip-item">{x.icon && <img src={x.icon} alt="" className="icon" width={24} height={24} />}{x.name}</span>)}</div>}
      {!!tip.changed?.length && <div className="tip-changed">{tip.changed.map((c) => <p key={c.patch}><b>{c.patch} 변경</b> {c.lines.join(' · ')}</p>)}<small>위 설명에는 아직 반영되지 않았을 수 있어요.</small></div>}
      {!!tip.decks?.length && <div className="tip-row"><small>쓰는 덱</small>{tip.decks.map((d) => <Link key={d.id} href={`/decks/${d.id}`} scroll={false}>{d.tier ? `${d.tier} ` : ''}{d.name}</Link>)}</div>}
    </div>
  );
}
