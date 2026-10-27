import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { resolveThreeVendor } from './three-vendor.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const workspace = path.resolve(here, '..');

test('vendor resolver stays inside the Three.js build and addons roots', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'brommie-three-'));
  const build = path.join(root, 'build');
  const addons = path.join(root, 'addons');
  fs.mkdirSync(build);
  fs.mkdirSync(path.join(addons, 'postprocessing'), { recursive: true });
  fs.writeFileSync(path.join(build, 'three.module.js'), 'export {}');
  fs.writeFileSync(path.join(addons, 'postprocessing', 'EffectComposer.js'), 'export {}');
  const roots = { buildRoot: build, addonsRoot: addons };

  const moduleFile = resolveThreeVendor('/vendor/three/build/three.module.js', roots);
  assert.equal(moduleFile.file, path.join(build, 'three.module.js'));
  const addon = resolveThreeVendor('/vendor/three/addons/postprocessing/EffectComposer.js', roots);
  assert.equal(addon.file, path.join(addons, 'postprocessing', 'EffectComposer.js'));
  assert.equal(resolveThreeVendor('/vendor/three/build/../package.json', roots).error, 'rejected');
  assert.equal(resolveThreeVendor('/vendor/three/addons/%2e%2e/%2e%2e/package.json', roots).error, 'rejected');
  assert.equal(resolveThreeVendor('/vendor/three/build/notes.txt', roots).error, 'rejected');
  assert.equal(resolveThreeVendor('/node_modules/three/build/three.module.js', roots).error, 'rejected');
  fs.rmSync(root, { recursive: true, force: true });
});

test('the pinned Three.js package is the file the dashboard serves', () => {
  const roots = {
    buildRoot: path.join(workspace, 'node_modules', 'three', 'build'),
    addonsRoot: path.join(workspace, 'node_modules', 'three', 'examples', 'jsm'),
  };
  const resolved = resolveThreeVendor('/vendor/three/build/three.module.js', roots);
  assert.equal(fs.existsSync(resolved.file), true);
  const composer = resolveThreeVendor('/vendor/three/addons/postprocessing/EffectComposer.js', roots);
  assert.equal(fs.existsSync(composer.file), true);
});
