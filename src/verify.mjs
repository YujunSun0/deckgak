// 사이트에 나오는 게임 정보를 검사한다. 문제를 문장으로 돌려주고, 없으면 빈 배열이다.
const dup = (a) => [...new Set(a.filter((x, i) => a.indexOf(x) !== i))];

// 저장된 자료끼리 맞는지 (인터넷 없이)
export function checkLocal({ terms, info, details, recipes, notes, patches }) {
  const bad = [];
  const shown = new Set(info.champions.map((c) => c.name)), items = new Set(info.items.map((i) => i.name)), traits = new Set(info.traits.map((t) => t.name)), augs = new Set(info.augments.map((a) => a.name));
  for (const n of dup(terms.champions.map((c) => c.label))) bad.push(`이름이 같은 챔피언이 구분되지 않음: ${n}`);
  for (const c of terms.champions) {
    const s = info.champions.find((x) => x.name === c.label);
    if (!s) bad.push(`도감에서 빠진 챔피언: ${c.label}`);
    else if (s.cost !== c.cost) bad.push(`${c.label} 코스트가 서로 다름`);
    const d = details.champions[c.label];
    if (!d) { bad.push(`설명이 없는 챔피언: ${c.label}`); continue; }
    for (const k of d) {
      if (!k.range || !k.role) bad.push(`${c.label} 사거리나 역할이 없음`);
      if (!k.skill || !k.text) bad.push(`${c.label} 스킬 설명이 비어 있음`);
      for (const t of k.traits) if (!traits.has(t)) bad.push(`${c.label}의 시너지를 모름: ${t}`);
    }
  }
  if (shown.size !== terms.champions.length) bad.push('도감의 챔피언 수가 공식과 다름');
  for (const t of traits) { const d = details.traits[t]; if (!d || (!d.text && !d.steps.some((x) => x[1]))) bad.push(`시너지 설명이 비어 있음: ${t}`); }
  for (const i of items) { const d = details.items[i]; if (i !== '프라이팬' && !d?.text) bad.push(`아이템 설명이 비어 있음: ${i}`); }
  for (const [made, parts] of Object.entries(recipes)) for (const x of [made, ...parts]) if (!items.has(x)) bad.push(`조합표에 모르는 아이템: ${x}`);
  const raw = JSON.stringify(details).match(/%i:\w+%|<\/?\w+>|undefined|NaN/g);
  if (raw) bad.push(`설명에 깨진 글자: ${[...new Set(raw)].join(' ')}`);
  const known = { unit: shown, item: items, trait: traits, augment: augs };
  for (const n of notes) for (const [, list] of n.groups) for (const [kind, name] of list) if (kind && !known[kind].has(name)) bad.push(`패치노트 ${n.patch}에 모르는 이름: ${name}`);
  for (const p of patches) if (!notes.some((n) => n.patch === p.patch)) bad.push(`패치노트가 없는 패치: ${p.patch}`);
  return bad;
}

// 라이엇 챔피언 목록과 같은지
export function checkChampions(ours, official) {
  const bad = [], map = new Map(ours.map((c) => [c.id, c]));
  for (const c of official) {
    const o = map.get(c.id);
    if (!o) bad.push(`빠진 챔피언: ${c.name}`);
    else {
      if (o.cost !== c.cost) bad.push(`${c.name} 코스트: 우리 ${o.cost}, 공식 ${c.cost}`);
      if (o.name !== c.name) bad.push(`챔피언 이름: 우리 ${o.name}, 공식 ${c.name}`);
    }
    map.delete(c.id);
  }
  for (const o of map.values()) bad.push(`공식에 없는 챔피언: ${o.name}`);
  return bad;
}

// 공식 세트 소개의 "재즈 (2|3|4)" 다음 줄에 나오는 챔피언과 같은지
export function checkTraits(lines, terms, details) {
  const bad = [];
  let seen = 0;
  const names = new Set(terms.champions.map((c) => c.name));
  for (let i = 0; i + 1 < lines.length; i++) {
    const m = lines[i].match(/^(.{1,20}) \((\d+(?:\|\d+)*)\)$/), key = m && Object.keys(details.traits).find((t) => t.toLowerCase() === m[1].toLowerCase());
    if (!key) continue;
    seen++;
    const list = lines[i + 1].replace(/^\d+/, '').split(',').map((x) => x.trim());
    const ours = [...new Set(terms.champions.filter((c) => details.champions[c.label]?.some((k) => k.traits.includes(key))).map((c) => c.name))];
    for (const n of list) if (names.has(n) && !ours.includes(n)) bad.push(`${key}에서 빠진 챔피언: ${n}`);
    for (const n of ours) if (!list.includes(n)) bad.push(`${key}에 공식에 없는 챔피언: ${n}`);
    const steps = details.traits[key].steps.map((x) => x[0]);
    for (const n of m[2].split('|').map(Number)) if (!steps.includes(n)) bad.push(`${key} (${n}) 단계가 없음`);
  }
  if (seen < 15) bad.push(`공식 세트 소개를 제대로 읽지 못함 (시너지 ${seen}개)`);
  return bad;
}
