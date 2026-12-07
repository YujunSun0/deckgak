// 추출 결과를 검증하고 채점표 HTML을 만든다.
// 실행: node scripts/build-review.mjs data/extracted/gemini-3.8-flash-v2 채점표.html
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { findBoards, itemWarning } from './match-boards.mjs';

const [dir, out] = process.argv.slice(2);
const terms = JSON.parse(await readFile('data/terms.json', 'utf8'));
const champs = new Set(terms.champions.map((c) => c.name));
const known = new Set([...champs, ...terms.items, ...terms.traits, ...terms.augments]);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const sec = (t) => { const p = String(t).split(':').map(Number); return p.length > 1 && p.every(Number.isFinite) ? p.reduce((a, n) => a * 60 + n, 0) : null; };
const mmss = (n) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;

// 전적에서 그 챔피언이 거의 안 드는 아이템은 숨긴다.
const checked = (c) => ({ ...c, items: c.items.filter((i) => { const w = itemWarning(c.champion, i); if (w) console.log('숨김:', w); return !w; }) });
let total = 0, warned = 0, filled = 0, deckCount = 0;
const similar = (x, y) => { const n = x.filter((u) => y.includes(u)).length; return n / Math.max(1, Math.min(x.length, y.length)); };
const files = (await readdir(dir)).filter((f) => f.endsWith('.json'));
const videos = (await Promise.all(files.map(async (f) => JSON.parse(await readFile(`${dir}/${f}`, 'utf8')))))
  .sort((a, b) => a.video.sec - b.video.sec);

const body = videos.map(({ video: v, result }, vi) => {
  let n = 0;
  const line = (label, text, time, warn = []) => {
    const s = sec(time), key = `${v.id}:${n++}`;
    total++;
    if (time !== '전적' && (s === null || s > v.sec)) warn.push(`시각 오류 ${time}`);
    if (warn.length) warned++;
    return `<li data-key="${key}" data-text="${esc(`${label}: ${text}`)}"><button class="bad" aria-pressed="false">틀림</button>
      ${time === '전적' ? '<i>전적</i>' : `<a target="yt" href="https://www.youtube.com/watch?v=${v.id}&t=${s ?? 0}s">▶ ${esc(time)}</a>`}
      <span><b>${label}</b> ${esc(text)}${warn.map((w) => ` <em>확인: ${esc(w)}</em>`).join('')}</span></li>`;
  };
  const unknown = (names, set = known) => names.filter((x) => !set.has(x)).map((x) => `공식 목록에 없는 이름 "${x}"`);
  const decks = result.decks.map((d) => {
    const found = findBoards(d), levels = found?.levels ?? [];
    deckCount++;
    if (levels.length) filled++;
    const real = levels.length
      ? levels.map((l) => line(`${l.level}레벨 배치`, `${l.units.join(', ')} (비슷한 배치 ${found.cluster}개 중 ${l.level}레벨 ${l.games}개${found.relaxed ? ', 3성 아닌 배치 포함' : ''})`, '전적')).join('')
      : '<li><span></span><i>전적</i><span>배치 확인 중 (전적 부족)</span></li>';
    const differs = (b) => b.kind === '최종' && levels.length && !levels.some((l) => similar(b.units, l.units) >= 0.6) ? ['전적 배치와 많이 다름'] : [];
    return `<section data-deck="${esc(d.deck_name)}"><h3>${esc(d.deck_name)} <small>${esc([d.carry, d.play_style].filter(Boolean).join(' · '))}</small></h3><ul>
    ${d.go_routes.map((r) => line('간다', r.summary, r.time, unknown(r.all_of.flatMap((c) => c.names)))).join('')}
    ${d.stop_conditions.map((c) => line('포기', c.text, c.time)).join('')}
    ${d.core_items.map(checked).filter((c) => c.items.length).map((c) => line('아이템', `${c.champion}: ${c.items.join(', ')}`, c.time, [...unknown([c.champion], champs), ...unknown(c.items)])).join('')}
    ${d.augments.map((a) => line(a.recommend ? '추천 증강' : '피할 증강', `${a.name}${a.reason ? ` (${a.reason})` : ''}`, a.time, /증강/.test(a.name) ? [] : unknown([a.name]))).join('')}
    ${d.item_moves.map((m) => line('아이템 이동', `${m.when}: ${m.from} → ${m.to}`, m.time)).join('')}
    ${d.boards.map((b) => line(b.kind === '최종' ? '영상 속 배치' : `${b.kind} 기물`, `${b.level ? `${b.level}레벨 ` : ''}${b.units.join(', ')}${b.optional.length ? ` / 선택: ${b.optional.join(', ')}` : ''}${b.note ? ` (${b.note})` : ''}`, b.time, differs(b))).join('')}
    ${real}
    ${d.steps.map((s) => line('운영', `${s.stage ? `[${s.stage}] ` : ''}${s.action}${s.reason ? ` (이유: ${s.reason})` : ''}`, s.time)).join('')}
    </ul></section>`; }).join('');
  const tips = result.tips.length ? `<details><summary>팁 ${result.tips.length}개 (채점 선택)</summary><ul>${result.tips.map((t) => line('팁', `${t.claim}${t.reason ? ` (이유: ${t.reason})` : ''}`, t.time)).join('')}</ul></details>` : '';
  return `<article data-id="${v.id}" data-title="${esc(v.title)}"><h2>${vi + 1}. ${esc(v.title)}</h2>
    <p>${esc(v.channel)} · ${mmss(v.sec)} · 덱 ${result.decks.length}개 · <a target="yt" href="https://www.youtube.com/watch?v=${v.id}">영상 열기</a></p>
    ${decks || '<p>추출된 덱 없음</p>'}${tips}
    <fieldset><legend>이 영상 전체는?</legend>
    <label><input type="radio" name="${v.id}" value="정확"> 정확 (믿고 써도 됨)</label>
    <label><input type="radio" name="${v.id}" value="부정확"> 부정확 (틀렸거나 중요한 게 빠짐)</label>
    <textarea aria-label="빠진 내용이나 메모" placeholder="빠진 내용이나 메모 (선택)"></textarea></fieldset></article>`;
}).join('');

await writeFile(out, `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>덱각 추출 채점표</title>
<style>
:root{color-scheme:light dark;--line:#8885;--bad:#d33;--warn:#b60}
body{font:16px/1.6 "Malgun Gothic",sans-serif;max-width:860px;margin:0 auto;padding:24px 16px 120px}
article{border-top:2px solid;margin-top:40px}h2{font-size:1.3rem;margin-bottom:0}h3{margin:20px 0 4px;font-size:1.05rem}small{font-weight:400;opacity:.7}
ul{list-style:none;padding:0;margin:0}li{display:grid;grid-template-columns:auto 76px 1fr;gap:10px;align-items:start;padding:6px 0;border-bottom:1px solid var(--line)}
button,textarea{font:inherit}.bad{font-size:.8rem;padding:2px 8px;cursor:pointer}.bad[aria-pressed=true]{background:var(--bad);color:#fff}
li:has([aria-pressed=true]) span{text-decoration:line-through;opacity:.6}em{color:var(--warn);font-style:normal;font-size:.85rem}
fieldset{margin-top:16px}label{display:block}textarea{width:100%;box-sizing:border-box;margin-top:8px}
footer{position:fixed;inset:auto 0 0;background:Canvas;border-top:1px solid var(--line);padding:12px 16px;display:flex;gap:16px;justify-content:center;align-items:center}
dialog textarea{width:min(80vw,640px);height:50vh}
</style>
<h1>덱각 추출 채점표</h1>
<p><b>채점 방법:</b> 시각을 누르면 그 장면이 열려요. <b>틀린 줄만 "틀림"</b>을 누르고, 영상마다 마지막에 정확/부정확을 골라주세요. 자동 저장돼요. <b>"전적"</b> 줄은 라이엇 전적에서 가장 흔한 실제 배치예요.</p>
${body}
<footer><span id="count"></span><button id="done">결과 복사</button></footer>
<dialog><p id="msg"></p><textarea readonly></textarea><form method="dialog"><button>닫기</button></form></dialog>
<script>
const KEY='gak-review-v3';let S={};try{S=JSON.parse(localStorage.getItem(KEY))||{}}catch{}
const $=(s,e=document)=>[...e.querySelectorAll(s)];
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}count()};
const count=()=>document.getElementById('count').textContent='채점 '+$('article').filter(a=>S['v:'+a.dataset.id]).length+' / '+$('article').length;
$('li').forEach(li=>{const b=li.querySelector('.bad'),k='b:'+li.dataset.key;b.setAttribute('aria-pressed',!!S[k]);b.onclick=()=>{S[k]=!S[k];b.setAttribute('aria-pressed',S[k]);save()}});
$('article').forEach(a=>{const id=a.dataset.id;$('input',a).forEach(i=>{i.checked=S['v:'+id]===i.value;i.onchange=()=>{S['v:'+id]=i.value;save()}});const t=a.querySelector('textarea');t.value=S['m:'+id]||'';t.oninput=()=>{S['m:'+id]=t.value;save()}});
document.getElementById('done').onclick=async()=>{const text=$('article').map(a=>{const id=a.dataset.id,bad=$('li',a).filter(l=>S['b:'+l.dataset.key]).map(l=>'  - 틀림 ['+(l.closest('section')?.dataset.deck||'팁')+'] '+l.dataset.text);return['['+(S['v:'+id]||'미채점')+'] '+id+' '+a.dataset.title,...bad,...(S['m:'+id]?['  - 메모: '+S['m:'+id]]:[])].join('\\n')}).join('\\n');
let ok=false;try{await navigator.clipboard.writeText(text);ok=true}catch{}
const d=document.querySelector('dialog');document.getElementById('msg').textContent=ok?'복사했어요. Claude에게 붙여넣어 주세요.':'아래 내용을 복사해 Claude에게 붙여넣어 주세요.';d.querySelector('textarea').value=text;d.showModal()};
count();
</script></html>`);
console.log(`영상 ${videos.length}개, 항목 ${total}개, 자동 경고 ${warned}개, 전적 배치 ${filled}/${deckCount}덱 → ${out}`);
