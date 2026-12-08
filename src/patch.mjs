import { readFileSync } from 'node:fs';
const patches = JSON.parse(readFileSync(new URL('../data/patches.json', import.meta.url), 'utf8'));
export const patchAt = (time) => patches.filter((p) => Date.parse(p.from) <= new Date(time).getTime()).at(-1)?.patch ?? null;
export const currentPatch = () => patchAt(Date.now());
export const patchStart = (patch) => patches.find((p) => p.patch === patch)?.from;
