// 공식 패치노트를 읽어 사이트용 요약을 만든다. 사람이 검수하지 않으므로, AI가 쓴 내용은 코드로 다시 확인해
// 원문에 없는 숫자나 게임에 없는 이름이 들어간 줄은 버린다.
const TFT = 'https://teamfighttactics.leagueoflegends.com';
export const listUrl = `${TFT}/en-us/news/game-updates/`;
export const pageUrl = (id) => `${TFT}/en-us/news/game-updates/teamfight-tactics-patch-${id.replace('.', '-')}/`;
export const SCHEDULE = 'https://support.riotgames.com/en-us/tft/events/patch-schedule-teamfight-tactics';
const GROUPS = ['시스템', '시너지', '챔피언', '증강', '아이템'];
const KIND = { unit: '챔피언', trait: '시너지', augment: '증강', item: '아이템', '': '시스템' };
const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];

export const htmlLines = (html) => html.replace(/<(style|script)[\s\S]*?<\/\1>/g, '').replace(/<\/?(li|p|h\d|div|br|td|tr|ul)\b[^>]*>/g, '\n').replace(/<[^>]*>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&#39;|&rsquo;/g, "'").split('\n').map((l) => l.trim()).filter(Boolean);
export const pageData = (html) => JSON.parse(html.match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s)[1]).props.pageProps.page;

// 공식 뉴스 목록(pageData의 결과)에서 글 제목, 날짜, 주소를 모은다.
export function newsItems(page) {
  const out = [];
  (function walk(o) {
    if (Array.isArray(o)) return o.forEach(walk);
    if (!o || typeof o !== 'object') return;
    if (typeof o.title === 'string' && o.publishedAt) out.push({ title: o.title, at: o.publishedAt, url: o.action?.payload?.url ?? '' });
    Object.values(o).forEach(walk);
  })(page);
  return out;
}

// 지금 시즌보다 높은 세트 번호("Set 20", "set-20-tease", "patch 20.1")가 제목이나 주소에 나온 글. 가장 높은 시즌만 돌려준다.
export function seasonNews(items, current) {
  const hits = items.map((x) => {
    const n = Math.max(0, ...[...`${x.title} ${x.url}`.matchAll(/\bset[\s-]?(\d{2})\b|\bpatch[\s-](\d{2})[.-]\d+/gi)].map((m) => Number(m[1] ?? m[2])));
    return { ...x, set: n };
  }).filter((x) => x.set > current);
  if (!hits.length) return null;
  const set = Math.max(...hits.map((x) => x.set));
  return { set, items: hits.filter((x) => x.set === set).sort((a, b) => a.at.localeCompare(b.at)) };
}

// 목록 페이지에 있는 19시즌 이후 패치 번호
export const patchIds = (html) => [...new Set([...html.matchAll(/teamfight-tactics-patch-(\d+)-(\d+)/g)].filter((m) => Number(m[1]) >= 19).map((m) => `${m[1]}.${m[2]}`))];

// 패치노트 한 편: 본문과 추가 패치들
export function readArticle(page) {
  const mid = (b) => /mid-patch/i.test(b.title ?? '');
  const body = page.blades.flatMap((b) => {
    if (b.type === 'patchNotesRichText') return [b.richText?.body ?? ''];
    if (b.type === 'characterChanges' && !mid(b)) return [`<h2>${b.title}</h2>`, ...b.characters.flatMap((c) => c.changes.map((x) => `<h3>${x.title ?? ''}</h3>${x.description?.body ?? ''}`))];
    return [];
  }).join('\n');
  const mids = page.blades.filter(mid).flatMap((b) => b.characters.flatMap((c) => c.changes.map((x) => ({ title: (x.title ?? '').trim().toUpperCase(), html: x.description?.body ?? '' })))).filter((m) => m.title);
  return { published: page.displayedPublishDate, body, mids };
}

// 공식 일정 페이지: "TFT 19.2" 다음 줄이 날짜
export function readSchedule(lines) {
  const out = [];
  lines.forEach((l, i) => {
    const m = l.match(/^(?:TFT )?(\d+\.\d+)$/), d = m && Date.parse(`${lines[i + 1]?.replace(/\(.*/, '')} UTC`);
    if (d && Number(m[1].split('.')[0]) >= 19 && !out.some((x) => x.patch === m[1])) out.push({ patch: m[1], us: new Date(d).toISOString().slice(0, 10) });
  });
  return out.sort((a, b) => a.us.localeCompare(b.us));
}

// 미국 날짜에 나온 패치는 한국에서 다음 날 아침(점검 종료 06:00 무렵)부터다.
export const startOf = (us) => `${us}T21:00:00Z`;
export const koDay = (iso) => new Date(Date.parse(iso) + 9 * 3_600_000).toLocaleDateString('ko-KR', { timeZone: 'UTC', month: 'long', day: 'numeric' });
// "DECEMBER 8TH" → 2026-12-08. 발행 연도를 쓰되, 12월 글의 1월 추가 패치는 다음 해다.
export function midDay(title, published) {
  const m = title.match(/([A-Z]+)\s+(\d{1,2})/), month = m ? MONTHS.indexOf(m[1]) : -1;
  if (month < 0) return null;
  const p = new Date(published), year = p.getUTCFullYear() + (month < p.getUTCMonth() ? 1 : 0);
  return `${year}-${String(month + 1).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
}
export function nextLetter(patches, base) {
  const used = patches.map((p) => p.patch).filter((p) => p.startsWith(base)).map((p) => p.slice(base.length));
  const last = used.filter((x) => /^[a-z]$/.test(x)).sort().at(-1);
  return `${base}${last ? String.fromCharCode(last.charCodeAt(0) + 1) : 'b'}`;
}

// AI에게 줄 이름표: 원문에 나온 영어 이름 → 사이트의 한국어 이름
export function nameTable(source, pairs) {
  const text = source.toLowerCase();
  return [...new Map(pairs.filter(([en]) => en.length > 2 && text.includes(en.toLowerCase())).map((p) => [`${p[0]}→${p[1]}`, p])).values()];
}

const s = (description) => ({ type: 'string', description });
export const summarySchema = {
  type: 'object',
  properties: {
    title: s('짧은 제목. 예: 세 번째 밸런스 패치, 버그 수정'),
    lead: s('무엇이 강해지고 약해졌는지 한 문장. ~요로 끝냄. 숫자 없이'),
    changes: { type: 'array', items: { type: 'object', properties: {
      kind: { type: 'string', enum: ['unit', 'trait', 'item', 'augment', ''], description: 'unit 챔피언, trait 시너지, item 아이템, augment 증강, 빈 문자열은 시스템' },
      name: s('이름표의 한국어 이름 그대로. 시스템이면 짧은 한국어 이름'),
      dir: { type: 'string', enum: ['up', 'down', 'mix'], description: 'up 상향, down 하향, mix 섞임' },
      lines: { type: 'array', items: s('바뀐 내용 한 줄. 예: 체력 1200 → 1300. 숫자는 원문 그대로') },
    }, required: ['kind', 'name', 'dir', 'lines'] } },
    fixes: { type: 'array', items: s('게임 결과에 영향을 주는 버그 수정 한 문장. ~요로 끝냄') },
  },
  required: ['title', 'lead', 'changes', 'fixes'],
};

export function summaryPrompt(sourceLines, table) {
  return `너는 롤토체스(TFT) 공식 패치노트를 한국 플레이어용으로 요약한다. 아래 영어 원문만 보고 JSON으로 답하라.

- 게임 수치가 바뀐 것만 changes에 넣는다. 꾸미기, 이벤트, 보상, 모바일, 설명 문단은 넣지 않는다.
- 이름은 아래 이름표의 한국어 이름을 그대로 쓴다. 이름표에 없는 챔피언, 시너지, 아이템, 증강은 넣지 않는다.
- 한 줄은 "무엇 바뀌기 전 → 바뀐 후" 형식으로 짧게 쓴다. 숫자는 원문 그대로 옮기고, 계산하거나 반올림하지 않는다.
- 단위와 용어는 한국어로: AD → 공격력, AP → 주문력, gold → 골드, Health → 체력, Mana → 마나, Armor → 방어력, Damage Amp → 피해 증폭, Durability → 내구력. 영어 단어를 남기지 않는다.
- 플레이어에게 좋아지면 up, 나빠지면 down, 섞였거나 판단하기 어려우면 mix. 숫자가 커져도 나빠질 수 있다: 필요한 마나, 필요한 양, 조건, 비용, 재사용 대기시간이 커지면 나빠진 것이다.
- 버그 수정은 게임 결과에 영향을 주는 것만 fixes에 넣는다. 화면 효과나 문구 수정은 넣지 않는다.

이름표 (영어 → 한국어):
${table.map(([en, ko, kind]) => `${en} → ${ko} (${kind})`).join('\n') || '(없음)'}

원문:
${sourceLines.join('\n')}`;
}

// 숫자는 쉼표를 빼고 비교한다. 1,240과 1240은 같다.
export const numbers = (text) => (text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => n.replace(/,/g, '').replace(/\.0+$/, ''));

// 남은 영어 단위를 한국어로
const WORDS = [[/\bAD\/AP\b/g, '공격력·주문력'], [/\bAD\b/g, '공격력'], [/\bAP\b/g, '주문력'], [/\bgold\b/gi, '골드'], [/\bHP\b/g, '체력']];
export const tidy = (l) => WORDS.reduce((t, [a, b]) => t.replace(a, b), l.trim().replace(/\s*(->|>>>|=>)\s*/g, ' → ')).replace(/(\d) (공격력|주문력)(?=\s|$|,)/g, '$1').replace(/(\d+) 골드 → (\d+) 골드/g, '$1 → $2골드');

// AI 요약을 확인해서 통과한 것만 남긴다. known: { unit: Set, trait: Set, item: Set, augment: Set }
export function checkSummary(raw, sourceLines, known) {
  const have = new Set(numbers(sourceLines.join('\n'))), dropped = [];
  const okText = (t) => typeof t === 'string' && t.trim().length > 1 && t.length < 300 && numbers(t).every((n) => have.has(n));
  const groups = new Map();
  for (const c of raw?.changes ?? []) {
    if (!(c.kind in KIND) || !['up', 'down', 'mix'].includes(c.dir) || typeof c.name !== 'string') { dropped.push(`형식: ${JSON.stringify(c).slice(0, 80)}`); continue; }
    const name = c.name.trim();
    if (c.kind && !known[c.kind].has(name)) { dropped.push(`모르는 이름: ${name}`); continue; }
    if (!c.kind && (!name || name.length > 20 || numbers(name).length)) { dropped.push(`시스템 이름: ${name}`); continue; }
    const lines = (c.lines ?? []).map((l) => tidy(String(l))).filter((l) => { if (okText(l)) return true; dropped.push(`${name}: ${l}`); return false; });
    if (!lines.length) continue;
    const g = KIND[c.kind], list = groups.get(g) ?? [];
    const same = list.find((x) => x[0] === c.kind && x[1] === name);
    if (same) same.push(...lines.filter((l) => !same.includes(l)));
    else list.push([c.kind, name, c.dir, ...lines]);
    groups.set(g, list);
  }
  const fixes = (raw?.fixes ?? []).map((f) => String(f).trim()).filter((f) => okText(f)).slice(0, 10);
  const all = [...groups.values()].flat();
  const names = (d) => all.filter((x) => x[2] === d && x[0]).map((x) => x[1]).slice(0, 3).join(', ');
  // 첫 문장은 AI가 쓴 것을 쓰되 숫자가 섞였으면 직접 만든다.
  const made = [names('up') && `${names('up')} 등이 강해지고`, names('down') && `${names('down')} 등이 약해졌어요.`].filter(Boolean).join(' ').replace(/강해지고$/, '강해졌어요.');
  const lead = okText(raw?.lead) && !numbers(raw.lead).length ? raw.lead.trim() : made || (all.length ? '수치가 조정됐어요.' : '버그를 고쳤어요.');
  const title = typeof raw?.title === 'string' && raw.title.trim() && raw.title.length <= 30 && !numbers(raw.title).length ? raw.title.trim() : all.length ? '밸런스 패치' : '버그 수정';
  return { title, lead, groups: GROUPS.filter((g) => groups.has(g)).map((g) => [g, groups.get(g)]), fixes, dropped };
}

// 바뀐 게임 수치가 있는지 (있으면 통계를 나누는 새 패치로 본다)
export const hasBalance = (note) => note.groups.some(([, list]) => list.length);

// notes.json과 patches.json을 고친다. 새로 할 일을 돌려주고, 요약은 summarize(sourceLines)가 한다.
export async function update({ data, patches, ids, articles, schedule, summarize, now = Date.now() }) {
  const log = [];
  if (schedule.length) {
    const keep = data.schedule.filter((x) => !schedule.some((y) => y.patch === x.patch) && Date.parse(x.us) < Date.parse(schedule[0].us));
    const next = [...keep, ...schedule];
    if (JSON.stringify(next) !== JSON.stringify(data.schedule)) { log.push(`일정: ${schedule.map((x) => `${x.patch} ${x.us}`).join(', ')}`); data.schedule = next; }
  }
  const add = (note, from) => {
    data.notes.push(note);
    if (!patches.some((p) => p.patch === note.patch)) patches.push({ patch: note.patch, from, note: '자동: 공식 패치노트와 일정으로 추정' });
    patches.sort((a, b) => Date.parse(a.from) - Date.parse(b.from));
    data.notes.sort((a, b) => Date.parse(patches.find((p) => p.patch === b.patch)?.from ?? 0) - Date.parse(patches.find((p) => p.patch === a.patch)?.from ?? 0));
  };
  for (const id of [...ids].sort((a, b) => parseFloat(a) - parseFloat(b) || a.localeCompare(b))) {
    const art = articles.get(id);
    if (!art) continue;
    const known = new Set(data.midPatches[id] ?? []);
    if (!data.notes.some((n) => n.patch === id)) {
      const us = data.schedule.find((x) => x.patch === id)?.us ?? new Date(art.published).toISOString().slice(0, 10);
      const sum = await summarize(htmlLines(art.body));
      add({ patch: id, title: sum.title, url: pageUrl(id), source: '라이엇 공식 글(영어)', when: koDay(startOf(us)), lead: sum.lead, groups: sum.groups, fixes: sum.fixes, auto: true }, startOf(us));
      log.push(`새 패치 ${id}: 바뀐 것 ${sum.groups.reduce((a, g) => a + g[1].length, 0)}개, 뺀 줄 ${sum.dropped.length}개`);
      // 본문을 처음 요약할 때 이미 붙어 있던 추가 패치는 본문과 함께 나온 것으로 본다.
      data.midPatches[id] = art.mids.map((m) => m.title);
      continue;
    }
    for (const m of [...art.mids].reverse()) {
      if (known.has(m.title)) continue;
      const day = midDay(m.title, art.published) ?? new Date(now).toISOString().slice(0, 10);
      const sum = await summarize(htmlLines(m.html));
      if (hasBalance(sum)) {
        const patch = nextLetter(patches, id);
        add({ patch, title: sum.title, url: pageUrl(id), source: '라이엇 공식 글(영어)', when: koDay(startOf(day)), lead: sum.lead, groups: sum.groups, fixes: sum.fixes, auto: true }, startOf(day));
        log.push(`새 추가 패치 ${patch} (${m.title}): 바뀐 것 ${sum.groups.reduce((a, g) => a + g[1].length, 0)}개, 뺀 줄 ${sum.dropped.length}개`);
      } else if (sum.fixes.length) {
        const last = data.notes.find((n) => n.patch.startsWith(id));
        last.fixes = [...new Set([...last.fixes, ...sum.fixes])];
        log.push(`${last.patch}에 버그 수정 ${sum.fixes.length}개 추가 (${m.title})`);
      } else log.push(`${id} 추가 패치 ${m.title}: 게임에 영향 없음`);
      data.midPatches[id] = [...known.add(m.title)];
    }
  }
  return log;
}
