import patches from '../data/patches.json' with { type: 'json' };

export const patchAt = (time) => patches.filter((p) => Date.parse(p.from) <= new Date(time).getTime()).at(-1)?.patch ?? null;
export const currentPatch = () => patchAt(Date.now());
export const patchStart = (patch) => patches.find((p) => p.patch === patch)?.from;
