'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Champ, ToolDeck, ToolItem, Traits } from '@/lib/tools';
import { countTraits, traitList } from '@/src/synergy.mjs';
import { ChampPicker, shortName } from './champ-picker';
import { IDOL, idolCount, INSTRUMENT, instrumentCount, isPiece, PIECE_TRAIT } from '@/src/pieces.mjs';

type Unit = { name: string; row: number; col: number; star: number; items: string[] };
type Props = { champs: Champ[]; traits: Traits; items: ToolItem[]; decks: ToolDeck[]; start: ToolDeck | null };
type Line = { name: string; count: number; rank: string | null; next: number | null };
const KEEP = 'deckgak-board', COLS = [3, 2, 4, 1, 5, 0, 6], KINDS: [ToolItem['kind'], string][] = [['normal', '일반'], ['emblem', '상징'], ['etc', '찬란한·유물']];

// 주소 뒤에 붙는 배치. 이름~줄~칸~별~아이템+아이템|...
const pack = (b: Unit[]) => b.map((u) => [u.name, u.row, u.col, u.star, u.items.join('+')].join('~')).join('|');
const at = (b: Unit[], row: number, col: number) => b.findIndex((u) => u.row === row && u.col === col);

export function Builder({ champs, traits, items, decks, start }: Props) {
  const by = useMemo(() => new Map(champs.map((c) => [c.name, c])), [champs]), itemBy = useMemo(() => new Map(items.map((i) => [i.name, i])), [items]);
  const [board, setBoard] = useState<Unit[]>(start?.cells ?? []), [past, setPast] = useState<Unit[][]>([]);
  const [sel, setSel] = useState<number | null>(null), [tab, setTab] = useState<'unit' | 'item'>('unit'), [kind, setKind] = useState<ToolItem['kind']>('normal'), [note, setNote] = useState('');
  const begun = useRef(false), ready = useRef(false);

  // 링크로 받은 배치 → 고른 덱 → 지난번에 짜던 배치
  useEffect(() => {
    if (begun.current) return;
    begun.current = true;
    const read = (text: string): Unit[] => {
      const out: Unit[] = [];
      for (const part of text.split('|')) {
        const [name, r, c, s, its] = part.split('~'), row = Number(r), col = Number(c);
        if ((!by.has(name) && !isPiece(name)) || ![0, 1, 2, 3].includes(row) || ![0, 1, 2, 3, 4, 5, 6].includes(col) || at(out, row, col) >= 0) continue;
        out.push({ name, row, col, star: [1, 2, 3].includes(Number(s)) ? Number(s) : 2, items: (its ?? '').split('+').filter((i) => itemBy.has(i)).slice(0, 3) });
      }
      return out;
    };
    try {
      const hash = location.hash.startsWith('#b=') ? decodeURIComponent(location.hash.slice(3)) : '', text = hash || (start ? '' : localStorage.getItem(KEEP) ?? '');
      if (text) setBoard(read(text));
    } catch { /* 주소가 깨졌거나 저장이 막힌 브라우저 */ }
  }, [by, itemBy, start]);
  // 처음 화면(빈 배치)이 저장된 배치를 지우지 않게, 첫 번째는 건너뛴다.
  useEffect(() => {
    if (!ready.current) { ready.current = true; return; }
    try { localStorage.setItem(KEEP, pack(board)); } catch { /* 저장이 막힌 브라우저 */ }
  }, [board]);

  const change = (next: Unit[], keep: number | null = null) => { setPast((p) => [...p.slice(-29), board]); setBoard(next); setSel(keep); setNote(''); };
  const edit = (i: number, f: (u: Unit) => Unit) => change(board.map((u, k) => (k === i ? f(u) : u)), i);
  const put = (name: string, row?: number, col?: number) => {
    if (row === undefined || col === undefined) {
      const rows = (by.get(name)?.range ?? 1) >= 3 ? [3, 2, 1, 0] : [0, 1, 2, 3];
      const spot = rows.flatMap((r) => COLS.map((c) => [r, c])).find(([r, c]) => at(board, r, c) < 0);
      if (!spot) return setNote('빈자리가 없어요.');
      [row, col] = spot;
    }
    const old = at(board, row, col), u = { name, row, col, star: 2, items: [] };
    change(old >= 0 ? board.map((x, k) => (k === old ? u : x)) : [...board, u]);
  };
  const move = (i: number, row: number, col: number) => {
    const there = at(board, row, col), from = board[i];
    change(board.map((u, k) => (k === i ? { ...u, row, col } : k === there ? { ...u, row: from.row, col: from.col } : u)));
  };
  // 봉고는 뒷줄부터, 지옥의 우상은 앞줄부터 빈칸에 놓는다. 옮기기와 빼기는 챔피언과 같다.
  const addPiece = (name: string) => {
    const spot = (name === IDOL ? [0, 1, 2, 3] : [3, 2, 1, 0]).flatMap((r) => COLS.map((c) => [r, c])).find(([r, c]) => at(board, r, c) < 0);
    if (!spot) return setNote('빈자리가 없어요.');
    change([...board, { name, row: spot[0], col: spot[1], star: 1, items: [] }]);
  };
  const remove = (i: number) => change(board.filter((_, k) => k !== i));
  const equip = (i: number, name: string) => {
    if (isPiece(board[i].name)) return setNote(`${board[i].name}에는 아이템을 넣을 수 없어요.`);
    if (board[i].items.length >= 3) return setNote('아이템은 3개까지 들 수 있어요.');
    edit(i, (u) => ({ ...u, items: [...u.items, name] }));
  };
  const click = (row: number, col: number) => {
    const i = at(board, row, col);
    setNote('');
    if (sel === null) return setSel(i >= 0 ? i : null);
    if (i === sel) return setSel(null);
    move(sel, row, col);
  };
  const drop = (data: string, row: number, col: number) => {
    const [what, ...rest] = data.split(':'), v = rest.join(':'), i = at(board, row, col);
    if (what === 'champ' && by.has(v)) put(v, row, col);
    else if (what === 'unit' && board[Number(v)]) move(Number(v), row, col);
    else if (what === 'item' && itemBy.has(v)) { if (i >= 0) equip(i, v); else setNote('아이템은 챔피언 위에 놓아주세요.'); }
  };
  const share = async () => {
    const url = `${location.origin}/tools/builder#b=${encodeURIComponent(pack(board))}`;
    try { await navigator.clipboard.writeText(url); setNote('링크를 복사했어요.'); } catch { history.replaceState(null, '', url); setNote('주소창의 링크를 복사해 주세요.'); }
  };

  const lines = traitList(countTraits(board.map((u) => ({ name: u.name, star: u.star, traits: by.get(u.name)?.traits ?? [], emblems: u.items.map((i) => i.replace(/ 상징$/, '')).filter((t) => traits[t]) }))), traits) as Line[];
  const gold = board.reduce((a, u) => a + (by.get(u.name)?.cost ?? 0) * 3 ** (u.star - 1), 0);
  const now = sel === null ? null : board[sel], tool = !!now && isPiece(now.name);
  const has = (name: string) => board.filter((u) => u.name === name).length, traitCount = (t: string) => lines.find((x) => x.name === t)?.count ?? 0;
  const pieces = [{ name: IDOL, max: idolCount(traitCount('락')) }, { name: INSTRUMENT, max: instrumentCount(traits['비치 팝']?.steps, traitCount('비치 팝')) }];
  return (
    <>
      <div className="build-bar">
        <select aria-label="덱 불러오기" value="" onChange={(e) => { const d = decks.find((x) => x.id === e.target.value); if (d) change(d.cells); }}><option value="">덱 불러오기</option>{decks.map((d) => <option key={d.id} value={d.id}>{d.tier ? `${d.tier} ` : ''}{d.name}</option>)}</select>
        <span className="sub">{board.filter((u) => !isPiece(u.name)).length}명 · {gold}골드</span>
        <span className="build-acts">
          <button type="button" disabled={!past.length} onClick={() => { setBoard(past[past.length - 1]); setPast(past.slice(0, -1)); setSel(null); }}>되돌리기</button>
          {pieces.filter((p) => p.max > 0).map((p) => <button type="button" key={p.name} disabled={has(p.name) >= p.max} onClick={() => addPiece(p.name)}>{p.name} 놓기 {has(p.name)}/{p.max}</button>)}
          <button type="button" disabled={!board.length} onClick={() => change([])}>모두 지우기</button>
          <button type="button" className="primary" disabled={!board.length} onClick={share}>링크 복사</button>
        </span>
      </div>
      <div className="build-wrap">
      <div>
      <div className="place card build">
        <ul className="place-traits">{lines.map((t) => <li key={t.name} className={t.rank ? '' : 'off'} data-tip={`trait:${t.name}`}><span className={`trait-hex ${t.rank ?? ''}`}>{traits[t.name].icon && <img src={traits[t.name].icon} alt="" />}</span>{t.name}<b>{t.count}{t.next && <small>/{t.next}</small>}</b></li>)}{!lines.length && <li className="sub">시너지가 여기 나와요</li>}</ul>
        <div className="hexes">
          <p className="place-side">상대 쪽</p>
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="hex-row">{[0, 1, 2, 3, 4, 5, 6].map((col) => {
              const i = at(board, row, col), u = i >= 0 ? board[i] : null, c = u && by.get(u.name), isTool = !!u && isPiece(u.name), pic = isTool ? traits[PIECE_TRAIT[u.name]]?.icon : undefined;
              return (
                <button type="button" key={col} className={`cell${c ? ` dot${c.cost}` : isTool ? ' piece' : ''}${u && i === sel ? ' sel' : ''}${sel !== null && !u ? ' can' : ''}`} aria-label={isTool ? `${u.name}, ${row + 1}줄 ${col + 1}칸` : u ? `${u.name} ${u.star}성, ${row + 1}줄 ${col + 1}칸` : `빈칸, ${row + 1}줄 ${col + 1}칸`} aria-pressed={u ? i === sel : undefined}
                  onClick={() => click(row, col)} onContextMenu={(e) => { if (u) { e.preventDefault(); remove(i); } }}
                  draggable={!!u} onDragStart={(e) => e.dataTransfer.setData('text/plain', `unit:${i}`)} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); drop(e.dataTransfer.getData('text/plain'), row, col); }}>
                  <span className="cell-hex">{c ? <img src={c.icon} alt="" draggable={false} /> : pic && <img src={pic} alt="" draggable={false} />}</span>
                  {u && !isTool && <span className={`cell-star star${u.star}`}>{'★'.repeat(u.star)}</span>}
                  {u && <span className="cell-low"><span className="cell-name">{isTool ? u.name : shortName(u.name)}</span>{u.items.length > 0 && <span className="cell-items">{u.items.map((x, k) => <img key={k} src={itemBy.get(x)?.icon} alt="" draggable={false} />)}</span>}</span>}
                </button>
              );
            })}</div>
          ))}
        </div>
      </div>
      <div className="build-now card" role="status">
        {now && sel !== null && (
          <>
            <b>{now.name}</b>
            {!tool && <div className="filter" role="group" aria-label="별">{[1, 2, 3].map((n) => <button type="button" key={n} aria-pressed={now.star === n} aria-label={`${n}성`} onClick={() => edit(sel, (u) => ({ ...u, star: n }))}>{'★'.repeat(n)}</button>)}</div>}
            {now.items.map((x, k) => <button type="button" key={k} className="build-item" aria-label={`${x} 빼기`} title={`${x} 빼기`} onClick={() => edit(sel, (u) => ({ ...u, items: u.items.filter((_, j) => j !== k) }))}><img src={itemBy.get(x)?.icon} alt="" className="icon" width={30} height={30} /><span aria-hidden="true">✕</span></button>)}
            {!tool && now.items.length < 3 && tab === 'unit' && <button type="button" onClick={() => setTab('item')}>아이템 넣기</button>}
            <button type="button" onClick={() => remove(sel)}>빼기</button>
          </>
        )}
        {note ? <b>{note}</b> : <span className="sub">{now ? '다른 칸을 누르면 자리가 바뀌어요.' : '배치표에서 챔피언을 누르면 별과 아이템을 바꿀 수 있어요.'}</span>}
      </div>
      </div>
      <div className="card build-pick">
        <div className="filter" role="group" aria-label="고를 것"><button type="button" aria-pressed={tab === 'unit'} onClick={() => setTab('unit')}>챔피언</button><button type="button" aria-pressed={tab === 'item'} onClick={() => setTab('item')}>아이템</button></div>
        {tab === 'unit' ? <ChampPicker champs={champs} has={(n) => board.some((u) => u.name === n)} pick={(n) => put(n)} drag /> : (
          <>
            <div className="tabs"><div className="filter" role="group" aria-label="아이템 종류">{KINDS.map(([k, v]) => <button type="button" key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{v}</button>)}</div></div>
            <div className="pick-scroll tall"><div className="picks">{items.filter((x) => x.kind === kind).map((x) => <button type="button" key={x.name} className="pick" data-tip={`item:${x.name}`} aria-label={x.name} draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', `item:${x.name}`)} onClick={() => (sel === null ? setNote('먼저 배치표에서 챔피언을 골라주세요.') : equip(sel, x.name))}><img src={x.icon} alt="" loading="lazy" draggable={false} className="icon item" /></button>)}</div></div>
          </>
        )}
      </div>
      </div>
    </>
  );
}
