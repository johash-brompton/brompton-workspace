// Draws the Office's procedural surface maps off the main thread (DASH-1 Phase 3), so the view keeps
// its frame rate while the textures are made. Posts one recipe at a time, buffers transferred.
import { drawMaps, RECIPES } from './office-materials.js';

self.onmessage = ({ data }) => {
  const size = data?.size || 512;
  for (const name of Object.keys(RECIPES)) {
    const gen = drawMaps(name, size, Number.MAX_SAFE_INTEGER);
    let step;
    do { step = gen.next(); } while (!step.done);
    const { albedo, normal, rough } = step.value;
    self.postMessage({ name, albedo, normal, rough }, [albedo.buffer, normal.buffer, rough.buffer]);
  }
  self.postMessage({ done: true });
};
