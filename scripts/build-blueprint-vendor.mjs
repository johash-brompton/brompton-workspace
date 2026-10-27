#!/usr/bin/env node

// Bundles the Rete.js Implementation Blueprint into one local file.
// The dashboard serves that file and does not load a CDN.

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

await esbuild.build({
  absWorkingDir: root,
  entryPoints: ['dashboard/blueprint-rete/entry.js'],
  outfile: 'dashboard/public/vendor/implementation-blueprint.js',
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  legalComments: 'none',
  alias: {
    elkjs: path.join(root, 'node_modules/elkjs/lib/elk.bundled.js'),
  },
});

console.log('Built dashboard/public/vendor/implementation-blueprint.js');
