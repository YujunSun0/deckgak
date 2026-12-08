import Link from 'next/link';

export type Query = Record<string, string | string[] | undefined>;
export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
export function Filter({ path, q, name, label, options }: { path: string; q: Query; name: string; label: string; options: [string, string][] }) {
  const now = one(q[name]);
  return (
    <div className="filter" role="group" aria-label={label}>
      {options.map(([value, text]) => {
        const p = new URLSearchParams(Object.entries(q).map(([k, v]) => [k, one(v)]));
        if (value) p.set(name, value); else p.delete(name);
        return <Link key={value} href={p.size ? `${path}?${p}` : path} aria-current={now === value ? 'true' : undefined} scroll={false}>{text}</Link>;
      })}
    </div>
  );
}
