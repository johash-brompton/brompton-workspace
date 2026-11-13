import fsp from 'node:fs/promises';

// A ticket folder (`.scratch/work/BS-3800`, `DASH-1`, `SEC-2`), its manifest, or a wiki page. A deletion
// of one of these always repaints a view, even when this server never saw a watch event for it.
const KNOWN_PATH_RES = [
  /^\.scratch\/work\/[a-z][a-z0-9]*-\d+\/?$/i,
  /^\.scratch\/work\/[a-z][a-z0-9]*-\d+\/manifest\.json$/i,
  /^\.wiki\/.+\.md$/i,
];

export function isKnownWorkspacePath(rel = '') {
  const normalized = String(rel).replace(/\\/g, '/');
  return KNOWN_PATH_RES.some((re) => re.test(normalized));
}

/**
 * Decides whether an `fs.watch` event is a real change worth a `workspace-updated` broadcast.
 *
 * Writes: the path must be a file whose mtime moved since the last event and is less than
 * `recentWindowMs` old, which drops the spurious events `fs.watch` sends for untouched files.
 * Deletions: the path no longer exists and the filter saw it before (it, or a file under it, is in the
 * mtime cache) or it is a ticket folder, ticket manifest, or wiki page. The cache entries go with it.
 *
 * @param {object} options
 * @param {(rel: string) => string | null} options.resolve maps a workspace-relative path to an absolute one, or null when unsafe
 * @param {(fullPath: string) => Promise<import('node:fs').Stats>} [options.stat]
 * @param {() => number} [options.now]
 * @param {number} [options.recentWindowMs]
 */
export function createWorkspaceChangeFilter({ resolve, stat = fsp.stat, now = Date.now, recentWindowMs = 5_000 }) {
  const mtimeCache = new Map();

  function forgetDeleted(rel) {
    let seen = mtimeCache.delete(rel);
    const folderPrefix = rel.endsWith('/') ? rel : `${rel}/`;
    for (const key of [...mtimeCache.keys()]) {
      if (key.startsWith(folderPrefix)) {
        mtimeCache.delete(key);
        seen = true;
      }
    }
    return seen;
  }

  /** @returns {Promise<'write' | 'delete' | null>} */
  async function check(rel) {
    const fullPath = resolve(rel);
    if (!fullPath) return null;
    let info;
    try {
      info = await stat(fullPath);
    } catch (error) {
      if (error?.code !== 'ENOENT') return null;
      const seen = forgetDeleted(rel);
      return seen || isKnownWorkspacePath(rel) ? 'delete' : null;
    }
    if (!info.isFile()) return null;
    const prevMtime = mtimeCache.get(rel);
    mtimeCache.set(rel, info.mtimeMs);
    if (prevMtime !== undefined && info.mtimeMs === prevMtime) return null;
    if (now() - info.mtimeMs > recentWindowMs) return null;
    return 'write';
  }

  return { check, mtimeCache };
}
