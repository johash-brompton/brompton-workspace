// Read-only resolver for the local Three.js files the dashboard page imports.
// It never exposes the rest of node_modules.

import path from 'node:path';

const ALLOWED_EXTENSIONS = new Set(['.js', '.mjs', '.cjs', '.json', '.wasm']);

/**
 * Maps a /vendor/three URL onto a file inside the pinned three package.
 * Returns { file } or { error }.
 */
export function resolveThreeVendor(urlPath, { buildRoot, addonsRoot } = {}) {
  let pathname = String(urlPath || '').split('?')[0];
  try {
    pathname = decodeURIComponent(pathname);
  } catch {
    return { error: 'rejected' };
  }
  if (pathname.includes('\0')) return { error: 'rejected' };

  let root = '';
  let relative = '';
  if (pathname.startsWith('/vendor/three/build/')) {
    root = buildRoot;
    relative = pathname.slice('/vendor/three/build/'.length);
  } else if (pathname.startsWith('/vendor/three/addons/')) {
    root = addonsRoot;
    relative = pathname.slice('/vendor/three/addons/'.length);
  } else {
    return { error: 'rejected' };
  }

  if (!root || !relative || relative.endsWith('/')) return { error: 'rejected' };
  const resolvedRoot = path.resolve(root);
  const resolved = path.resolve(resolvedRoot, relative);
  const fromRoot = path.relative(resolvedRoot, resolved);
  if (!fromRoot || fromRoot.startsWith('..') || path.isAbsolute(fromRoot)) return { error: 'rejected' };
  if (!ALLOWED_EXTENSIONS.has(path.extname(resolved).toLowerCase())) return { error: 'rejected' };
  return { file: resolved };
}
