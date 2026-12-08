// 매일 하는 일: 전적 모으기, 랭킹 갱신, 통계와 티어 계산
import { currentPatch, patchAt, patchList, patchStart } from './patch.mjs';
import { ladder, riot } from './riot.mjs';
import { cosine } from './meta.mjs';
import { tierChanges } from './changes.mjs';
import { generalStats, rankDecks } from './stats.mjs';

const RANKED = 1100;

export const saveMatch = (sql, m) => sql`insert into matches (id, patch, band, played_at, boards)
  values (${m.id}, ${patchAt(m.at)}, ${m.band}, ${new Date(m.at)}, ${sql.json(m.boards)}) on conflict (id) do nothing`;

export async function collectMatches(sql, players, { max, until = Infinity }) {
  const since = Math.floor(Date.parse(patchStart(currentPatch())) / 1000);
  const seen = new Set((await sql`select id from matches`).map((r) => r.id));
  let saved = 0, skipped = 0;
  // 높은 유저부터 돌아서, 같은 게임이면 높은 구간으로 기록된다.
  for (const p of players) {
    if (saved >= max || Date.now() > until) break;
    const band = p.tier === 'DIAMOND' ? 'DIAMOND' : 'MASTER+';
    const ids = await riot('asia', `/tft/match/v1/matches/by-puuid/${p.puuid}/ids?count=${band === 'DIAMOND' ? 20 : 50}&startTime=${since}`);
    for (const id of ids ?? []) {
      if (saved >= max || Date.now() > until) break;
      if (seen.has(id)) continue;
      seen.add(id);
      const info = (await riot('asia', `/tft/match/v1/matches/${id}`))?.info;
      if (!info || info.tft_set_number !== 19 || info.queue_id !== RANKED || info.game_datetime < since * 1000) { skipped++; continue; }
      const boards = info.participants.map((x) => ({
        place: x.placement, level: x.level,
        units: x.units.map((u) => [u.character_id, u.tier, u.itemNames ?? []]),
        traits: x.traits.filter((t) => t.tier_current > 0).map((t) => [t.name, t.num_units]),
      }));
      await saveMatch(sql, { id, at: info.game_datetime, band, boards });
      saved++;
    }
  }
  return { saved, skipped };
}

export async function saveRanking(sql, players, limit = 300) {
  const rows = [], day = Math.floor(Date.now() / 86_400_000);
  const old = new Map((await sql`select puuid, rank, name, icon from rankings where puuid is not null`).map((r) => [r.puuid, r]));
  for (const [i, p] of players.slice(0, limit).entries()) {
    const o = old.get(p.puuid);
    let { name = null, icon = null } = o ?? {};
    // 이름과 프로필 그림은 잘 안 바뀌므로 처음 본 사람과 하루 1/7만 다시 묻는다.
    if (!name || icon === null || (i + day) % 7 === 0) {
      const a = await riot('asia', `/riot/account/v1/accounts/by-puuid/${p.puuid}`);
      const s = await riot('kr', `/tft/summoner/v1/summoners/by-puuid/${p.puuid}`);
      name = a?.gameName ? `${a.gameName}#${a.tagLine}` : name;
      icon = s?.profileIconId ?? icon;
    }
    rows.push({ rank: i + 1, prev: o?.rank ?? null, puuid: p.puuid, icon, tier: p.tier, division: p.division, name, lp: p.leaguePoints, wins: p.wins, games: p.wins + p.losses, hot: !!p.hotStreak });
  }
  if (!rows.length) return 0;
  await sql.begin(async (tx) => {
    await tx`delete from rankings`;
    await tx`insert into rankings ${tx(rows)}`;
  });
  return rows.length;
}

// 패치 직후에는 전적이 적어 티어가 모두 사라지므로, 게임이 쌓일 때까지 앞 패치로 계산한다.
export const MIN_MATCHES = 300;
export const pickPatch = (counts, list = patchList()) => list.findLast((p) => (counts.get(p) ?? 0) >= MIN_MATCHES) ?? currentPatch();

// 어제 계산한 덱과 같은 덱이면 번호를 이어 써서 주소가 바뀌지 않게 한다.
async function saveMetas(tx, patch, metas) {
  const old = (await tx`select id, center from meta_decks`).map((r) => ({ id: r.id, center: new Map(Object.entries(r.center)) }));
  const pairs = metas.flatMap((m, i) => old.map((o) => [i, o.id, cosine(m.center, o.center)])).filter((p) => p[2] >= 0.85).sort((a, b) => b[2] - a[2]);
  const ids = new Map(), used = new Set();
  for (const [i, id] of pairs) if (!ids.has(i) && !used.has(id)) { ids.set(i, id); used.add(id); }
  await tx`update meta_decks set active = false`;
  for (const [i, { center, final, items, emblems, places, trend, ...m }] of metas.entries()) {
    const row = { ...m, patch, active: true, calculated_at: new Date(), items: tx.json(items), emblems: tx.json(emblems), places: tx.json(places), trend: trend ? tx.json(trend) : null, final_board: final ? tx.json(final) : null,
      center: tx.json(Object.fromEntries([...center].filter((x) => x[1] >= 0.02))) };
    if (ids.has(i)) await tx`update meta_decks set ${tx(row)} where id = ${ids.get(i)}`;
    else ids.set(i, (await tx`insert into meta_decks ${tx(row)} returning id`)[0].id);
  }
  return ids;
}

export async function calculate(sql) {
  const patch = pickPatch(new Map((await sql`select patch, count(*)::int n from matches group by 1`).map((r) => [r.patch, r.n])));
  const games = await sql`select id, band, played_at, boards from matches where patch = ${patch}`;
  if (!games.length) return { games: 0 };
  const src = await sql`select d.id, d.name, d.carry, s.detail from decks d join deck_sources s on s.deck_id = d.id where d.status <> 'rejected' and s.status <> 'rejected' order by d.id, s.id`;
  const decks = [...Map.groupBy(src, (r) => r.id).values()].map((r) => ({ id: r[0].id, name: r[0].name, carry: r[0].carry, details: r.map((x) => x.detail) }));
  const { metas, ranked } = rankDecks(games, decks);
  const list = () => sql`select id, name, patch, case when late then null else tier end tier, avg_place from meta_decks where active`;
  const before = await list();
  const master = games.filter((g) => g.band === 'MASTER+');
  await sql.begin(async (tx) => {
    await tx`delete from stats where patch = ${patch}`;
    for (const [band, list] of [['MASTER+', master], ['DIAMOND+', games]]) {
      if (!list.length) continue;
      const rows = generalStats(list);
      for (let i = 0; i < rows.length; i += 200) {
        await tx`insert into stats ${tx(rows.slice(i, i + 200).map((r) => ({ patch, band, ...r, extra: r.extra ? tx.json(r.extra) : null })))}`;
      }
    }
    await tx`delete from deck_stats where patch = ${patch}`;
    const ids = await saveMetas(tx, patch, metas);
    for (const { final, meta, ...r } of ranked) {
      await tx`update decks set final_board = ${final ? tx.json(final) : null}, meta_id = ${ids.get(meta) ?? null} where id = ${r.deck_id}`;
      await tx`insert into deck_stats ${tx({ patch, ...r })}`;
    }
  });
  // 지난 패치 전적은 현재 패치 표본이 쌓이면 필요 없다. 용량을 아끼려고 60일 뒤 지운다.
  await sql`delete from matches where played_at < now() - interval '60 days'`;
  // 패치가 바뀐 날은 비교가 무의미하다.
  const changes = before.length && before.every((d) => d.patch === patch) ? tierChanges(before, await list()) : null;
  return { patch, changes, games: games.length, metas: metas.length, decks: ranked.length, linked: ranked.filter((r) => r.meta >= 0).length, tiers: Object.fromEntries([...Map.groupBy(metas, (r) => r.tier ?? '표본 부족')].map(([k, v]) => [k, v.length])) };
}
