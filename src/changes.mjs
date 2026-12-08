// 전적을 다시 계산한 뒤 티어표에서 달라진 것. before, after: [{id, name, tier, avg_place, pick}]
export function tierChanges(before, after) {
  const old = new Map(before.map((d) => [String(d.id), d])), now = new Set(after.map((d) => String(d.id)));
  const moved = [], added = [];
  for (const d of after) {
    const o = old.get(String(d.id));
    if (!o) added.push({ name: d.name, tier: d.tier, avg: d.avg_place });
    else if (o.tier !== d.tier) moved.push({ name: d.name, from: o.tier, to: d.tier, avgFrom: o.avg_place, avg: d.avg_place });
  }
  return { moved, added, gone: before.filter((d) => !now.has(String(d.id))).map((d) => ({ name: d.name, tier: d.tier })) };
}
