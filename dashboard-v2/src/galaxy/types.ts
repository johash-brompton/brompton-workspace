export type SystemKind = 'repo' | 'client' | 'external' | string;

export interface GalaxySystem {
  id: string;
  name: string;
  kind: SystemKind;
  layout?: [number, number];
  about?: string;
  repo?: string;
  wiki?: string;
}

export interface GalaxyCite {
  repo?: string;
  path?: string;
  lines?: string;
  sha?: string;
}

export interface GalaxyEdge {
  from: string;
  to: string;
  label: string;
  verified?: boolean;
  flow?: 'push' | 'pull' | 'both' | string;
  stale?: boolean;
  cite?: GalaxyCite;
}

export interface GalaxyDomain {
  id: string;
  system: string;
  name: string;
  about?: string;
  wiki?: string;
  generated?: boolean;
  files: string[];
}

export interface GalaxyFile {
  path: string;
  system: string;
  domain: string;
  functions: { name: string; line: number | null }[];
}

export interface GalaxyData {
  generatedAt?: string;
  systems: GalaxySystem[];
  edges: GalaxyEdge[];
  domains: GalaxyDomain[];
  files?: Record<string, GalaxyFile>;
  warnings?: string[];
}

export type Selection = { type: 'system'; id: string } | { type: 'domain'; id: string } | null;
