import patches from '../data/patches.json' with { type: 'json' };

export const patchAt = (time) => patches.filter((p) => Date.parse(p.from) <= new Date(time).getTime()).at(-1)?.patch ?? null;
// 이미 시작한 패치, 오래된 것부터
export const patchList = () => patches.filter((p) => Date.parse(p.from) <= Date.now()).map((p) => p.patch);
export const currentPatch = () => patchAt(Date.now());
export const patchStart = (patch) => patches.find((p) => p.patch === patch)?.from;
