// Agent Office render settings (DASH-1 Phase 3). Pure: no Three.js, no DOM, so the tests import it.
// The Office has one look, the former Low tier (plan.md decision D7): smoothness comes before detail,
// so there is no post-processing, no quality menu and no tier switching.

// pixelRatio: the canvas renders at 1 device pixel, keeping the canvas's own 4x MSAA for edges.
// shadow: one PCF sun map (three r186 removed PCFSoftShadowMap; PCF is soft via radius).
// botShadows: Brommies cast no sun shadow. Each full Brommie is about 120 meshes, so its shadow pass
// would be the single largest cost; the soft blob under each robot stands in.
export const OFFICE_RENDER = Object.freeze({
  pixelRatio: 1, shadowSize: 1024, shadowRadius: 4, shadowBias: -0.0004, botShadows: false,
});

// A 120 Hz display gives 8.3 ms a frame. The bench reports against this.
export const FRAME_BUDGET_MS = 1000 / 120;

export function percentile(values, p) {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
}

// Light culling for the 120 Hz budget. Measured with 3 Brommies at overview on the dev laptop, the eight
// room panels (RectAreaLight) were about half of each frame, because every lit pixel evaluates all eight
// even though a panel only lights its own room and the near side of its neighbours. `tuneLightsChunk`
// rewrites three's `lights_fragment_begin` shader chunk so that:
// - a panel fades out between `fadeFrom` and `fadeTo` metres from its centre and is skipped past that
//   (panels hang 3.35 m up over 6 m rooms, so a room's own floor is at most 5.4 m away);
// - a point light (the desk lamps) is skipped where three's own range cut-off already makes it black,
//   which changes no pixel;
// - with `panels: false` (the glass partitions) the panels are left out entirely.
// Returns null when the chunk does not look as expected (a three upgrade), so the caller keeps the stock one.
export const PANEL_FADE = Object.freeze({ from: 8, to: 11 });
const RECT_CALL = 'RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
const DIRECT_CALL = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';

export function tuneLightsChunk(chunk, { fadeFrom = PANEL_FADE.from, fadeTo = PANEL_FADE.to, panels = true } = {}) {
  if (typeof chunk !== 'string') return null;
  const p0 = chunk.indexOf('#if ( NUM_POINT_LIGHTS > 0 )');
  const p1 = p0 < 0 ? -1 : chunk.indexOf('#pragma unroll_loop_end', p0);
  const pc = p0 < 0 ? -1 : chunk.indexOf(DIRECT_CALL, p0);
  const r0 = chunk.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
  const r1 = r0 < 0 ? -1 : chunk.indexOf('#endif', r0);
  const rc = r0 < 0 ? -1 : chunk.indexOf(RECT_CALL, r0);
  if (p1 < 0 || pc < 0 || pc > p1 || r1 < 0 || rc < 0 || rc > r1 || !(fadeTo > fadeFrom)) return null;
  const f = (n) => Number(n).toFixed(2);
  const rect = panels
    ? chunk.slice(r0, rc) + `{
		float panelFade = 1.0 - smoothstep( ${f(fadeFrom)}, ${f(fadeTo)}, distance( geometryPosition, rectAreaLight.position ) );
		if ( panelFade > 0.0 ) {
			vec3 panelDiffuse = reflectedLight.directDiffuse, panelSpecular = reflectedLight.directSpecular;
			${RECT_CALL}
			reflectedLight.directDiffuse = mix( panelDiffuse, reflectedLight.directDiffuse, panelFade );
			reflectedLight.directSpecular = mix( panelSpecular, reflectedLight.directSpecular, panelFade );
		}
		}` + chunk.slice(rc + RECT_CALL.length, r1 + 6)
    : '';
  // Point block first (it comes before the rect block in the chunk), then the rect block.
  if (!(pc < r0)) return null;
  return chunk.slice(0, pc) + `if ( directLight.visible ) ${DIRECT_CALL}` + chunk.slice(pc + DIRECT_CALL.length, r0) + rect + chunk.slice(r1 + 6);
}
