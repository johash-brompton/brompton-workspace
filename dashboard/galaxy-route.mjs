// Read-only loader for the Galaxy tab's data file, .scratch/galaxy/galaxy.json.
// scripts/galaxy-build.mjs (`npm run galaxy`) writes that file; the dashboard only reads it.

import fsp from 'node:fs/promises';

export const GALAXY_MISSING_MESSAGE =
  'The galaxy map has not been built yet. Run `npm run galaxy` in the workspace, then reload the Galaxy tab.';

/**
 * Returns { status, body } for GET /api/galaxy.
 * 200 with the parsed map, 404 when the file is missing, 500 when it cannot be parsed.
 */
export async function loadGalaxy(galaxyPath) {
  let text;
  try {
    text = await fsp.readFile(galaxyPath, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return { status: 404, body: { error: GALAXY_MISSING_MESSAGE, missing: true } };
    throw err;
  }
  try {
    const data = JSON.parse(text.replace(/^﻿/, ''));
    if (!data || !Array.isArray(data.systems) || !Array.isArray(data.domains)) {
      throw new Error('it has no systems or domains');
    }
    return { status: 200, body: data };
  } catch (err) {
    return {
      status: 500,
      body: { error: `.scratch/galaxy/galaxy.json could not be read (${err.message}). Run \`npm run galaxy\` again.` },
    };
  }
}

/**
 * Returns { status, body } for GET /api/galaxy/workflow. The workflow map is built on every request
 * from the Layer 3 files in the working tree (scripts/workflow-galaxy-build.mjs), so it never needs
 * a separate build step and never lags behind an /evolve-workflow edit. Problems such as a skill
 * with no stage come back in body.errors and the map is still drawn; only an unreadable
 * .wiki/workflow.json is a 500.
 */
export async function loadWorkflowGalaxy(workspaceRoot) {
  const { buildWorkflowGalaxy } = await import('../scripts/workflow-galaxy-build.mjs');
  try {
    return { status: 200, body: buildWorkflowGalaxy({ root: workspaceRoot }) };
  } catch (err) {
    return {
      status: 500,
      body: { error: `The workflow map could not be built (${err.message}). Run \`node scripts/workflow-galaxy-build.mjs --check\` in the workspace to see why.` },
    };
  }
}
