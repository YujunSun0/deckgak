'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createParser, search, type Situation, type Terms } from '@/src/parse';

type Pick = { name: string; icon: string; cost?: number };
type Recognition = {
  lang: string; interimResults: boolean; start(): void; abort(): void;
  onresult: (e: { results: { [i: number]: { [i: number]: { transcript: string } } } }) => void;
  onerror: (e: { error: string }) => void; onend: () => void;
};

export function SituationInput({ terms, parts, champions, initial = '' }: { terms: Terms; parts: Pick[]; champions: Pick[]; initial?: string }) {
  const router = useRouter();
  const [text, setText] = useState(initial);
  const [open, setOpen] = useState(false);
  const [find, setFind] = useState('');
  const [voice, setVoice] = useState<'none' | 'ready' | 'on'>('none');
  const [notice, setNotice] = useState('');
  const rec = useRef<Recognition | null>(null);
  const parse = useMemo(() => createParser(terms), [terms]);
  const s = useMemo(() => parse(text), [parse, text]);
  const shown = find ? search(find, champions.map((c) => c.name)).map((n) => champions.find((c) => c.name === n)!) : champions;

  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
    const R = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!R) return;
    const r = new R();
    r.lang = 'ko-KR';
    r.interimResults = false;
    r.onresult = (e) => setText((t) => `${t} ${e.results[0][0].transcript}`.trim());
    r.onerror = (e) => { if (e.error !== 'aborted') setNotice('음성을 알아듣지 못했어요. 마이크 권한을 확인해 주세요.'); };
    r.onend = () => setVoice('ready');
    rec.current = r;
    setVoice('ready');
    return () => r.abort();
  }, []);

  const edit = (t: string) => { setText(t.slice(0, 200)); setNotice(''); };
  const unitText = (u: Situation['units'][number]) => `${u.name}${u.count ? ` ${u.count}장` : ''}${u.star ? ` ${u.star}성` : ''}`;
  const write = (n: Situation) => edit([...n.items, ...n.units.map(unitText), ...(n.stage ? [n.stage] : []), ...n.unknown].join(', '));
  const add = (name: string) => edit(text.trim() ? `${text.trim().replace(/,$/, '')}, ${name}` : name);
  const go = () => {
    if (s.items.length || s.units.length) router.push(`/recommend?q=${encodeURIComponent(text.trim())}`);
    else setNotice('아이템이나 기물을 하나 이상 넣어주세요.');
  };
  const talk = () => {
    if (voice === 'on') { rec.current?.abort(); return; }
    setNotice('');
    try { rec.current?.start(); setVoice('on'); } catch { setVoice('ready'); }
  };
  const chip = (key: string, label: string, next: Situation) => <button type="button" key={key} className="chip" aria-label={`${label} 빼기`} onClick={() => write(next)}>{label} ✕</button>;

  return (
    <div className="situation">
      <form onSubmit={(e) => { e.preventDefault(); go(); }}>
        <input aria-label="지금 상황" value={text} maxLength={200} onChange={(e) => edit(e.target.value)} placeholder="대검 장갑 눈물, 비에고 2장, 2-5" autoComplete="off" />
        {voice !== 'none' && <button type="button" className="ghost" aria-pressed={voice === 'on'} onClick={talk}>{voice === 'on' ? '듣는 중…' : '말하기'}</button>}
        <button type="submit" className="primary">덱 찾기</button>
      </form>
      <div className="chips" aria-live="polite">
        {s.items.map((x, i) => chip(`i${i}`, x, { ...s, items: s.items.filter((_, j) => j !== i) }))}
        {s.units.map((u, i) => chip(`u${i}`, unitText(u), { ...s, units: s.units.filter((_, j) => j !== i) }))}
        {s.stage && chip('s', s.stage, { ...s, stage: null })}
        {s.unknown.length > 0 && <span className="sub">못 알아들은 말: {s.unknown.join(', ')}</span>}
        {notice && <span className="warn" role="alert">{notice}</span>}
      </div>
      <button type="button" className="link" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? '닫기' : '눌러서 고르기'}</button>
      {open && (
        <div className="picker card">
          <div className="icons">{parts.map((p) => <button type="button" key={p.name} className="pick" title={p.name} onClick={() => add(p.name)}><img src={p.icon} alt={p.name} width={40} height={40} className="icon item" /></button>)}</div>
          <input aria-label="챔피언 찾기" placeholder="챔피언 찾기 (초성 가능: ㅂㅇㄱ)" value={find} onChange={(e) => setFind(e.target.value)} />
          <div className="icons">{shown.map((c) => <button type="button" key={c.name} className="pick" title={c.name} onClick={() => { add(c.name); setFind(''); }}><img src={c.icon} alt={c.name} width={40} height={40} loading="lazy" className={`icon unit cost${c.cost}`} /></button>)}</div>
        </div>
      )}
    </div>
  );
}
