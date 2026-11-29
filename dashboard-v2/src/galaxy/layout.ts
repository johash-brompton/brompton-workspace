import type { GalaxyData } from './types';

export type V3 = [number, number, number];

const SCALE = 1 / 48;

export function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

export interface Placed {
  systems: Map<string, V3>;
  domains: Map<string, V3>;
  files: { pos: V3; domain: string }[];
}

/** Systems sit at their curated layout, domains orbit their system, files scatter around a domain. */
export function place(data: GalaxyData): Placed {
  const systems = new Map<string, V3>();
  data.systems.forEach((s, i) => {
    const [x, y] = s.layout ?? [Math.cos(i) * 300, Math.sin(i) * 300];
    systems.set(s.id, [x * SCALE, (hash(s.id) - 0.5) * 1.2, y * SCALE]);
  });

  const domains = new Map<string, V3>();
  const bySystem = new Map<string, string[]>();
  for (const d of data.domains) {
    const list = bySystem.get(d.system) ?? [];
    list.push(d.id);
    bySystem.set(d.system, list);
  }
  for (const [sid, ids] of bySystem) {
    const c = systems.get(sid);
    if (!c) continue;
    const ring = 1.6 + Math.sqrt(ids.length) * 0.55;
    ids.forEach((id, i) => {
      const a = (i / ids.length) * Math.PI * 2 + hash(sid) * 6;
      domains.set(id, [c[0] + Math.cos(a) * ring, c[1] + (hash(id) - 0.5) * 1.4, c[2] + Math.sin(a) * ring]);
    });
  }

  const files: Placed['files'] = [];
  const domainById = new Map(data.domains.map((d) => [d.id, d]));
  for (const [id, f] of Object.entries(data.files ?? {})) {
    const home = domains.get(f.domain);
    if (!home) continue;
    const n = domainById.get(f.domain)?.files.length ?? 1;
    const r = 0.25 + Math.sqrt(n) * 0.045;
    const u = hash(id + 'u') * Math.PI * 2;
    const v = Math.acos(2 * hash(id + 'v') - 1);
    const rr = r * Math.cbrt(hash(id + 'r'));
    files.push({
      domain: f.domain,
      pos: [home[0] + rr * Math.sin(v) * Math.cos(u), home[1] + rr * Math.cos(v), home[2] + rr * Math.sin(v) * Math.sin(u)],
    });
  }
  return { systems, domains, files };
}
