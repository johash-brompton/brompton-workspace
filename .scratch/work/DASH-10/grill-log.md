# DASH-10 grill log

Source: the chat on 2026-12-17. The developer picked ideas 1-5 from the "Blender for the Galaxy" suggestions, and the open decisions in `plan.md` (D1-D6) were then asked one per turn with a recommended answer. The recon was done at `brompton-workspace` @ `ab6b381` (HEAD = `origin/main`). D-numbers match `plan.md`.

## Open

| D | Topic | Why it is open | Status |
| :-- | :-- | :-- | :-- |
| D1 | What each stage looks like | Today every stage is the same shaded sphere (`Scene.tsx:796-869`). Two mockup styles were tried | settled |
| D2 | Do stages keep their glow? | `Body` draws a corona sprite behind each star (`Scene.tsx:806-815`, `:847-849`) | settled |
| D3 | Where the Blender master lives | Same question as DASH-9 G6 | settled |
| D4 | Mockup before code | The developer likes a mockup first for visual work | settled |
| D5 | Tour camera moves from Blender | Tour stops frame data positions (`Scene.tsx:248-314`) | settled |
| D6 | System-mode planets in this ticket | The plan's step 5 | settled |

## Settled

### D1: the stage look (2026-12-17)

Question (restated in plain words after "I did not understand the question or your suggestion at all"): should each stage's model be a bike part, or a simple glowing shape? Both were then modelled in Blender for all six stages and composited onto the approved map (`mockup/compare-workflow-map.png`). The developer rejected both and asked for research. A `sparring-researcher` run (`research/stage-shapes.md`) recommended a "workshop bench" family, and the developer said "The research results are good". The bench set was modelled (`mockup/compare-workshop-bench.png`).

Developer's answer: "Happy, carry on".

Confirmed reading: each of the six stages, keyed by its id in `.wiki/workflow.json` (`orient`, `refine`, `design`, `build`, `review`, `compound`), becomes one tool on a shared round base. The tools are compass, upright clipboard with a glowing tick, set square plus blueprint roll, hammer, loupe with a long handle, and open book. The base has a glowing rim in the stage colour and chainring-tooth edging, which is the only bike detail. Small-size rules from the research hold: the compass is a disc with a needle, the loupe has a long diagonal handle, the clipboard stands upright and the book lies open, and the tick appears only on the clipboard.

### D2: glow behind each tool (2026-12-17)

Question: keep a soft coloured halo behind each tool, or solid tools only?

Developer's answer: "Keep the glow".

Confirmed reading: `Body` keeps its existing glow sprite (`corona` for stars, `Scene.tsx:809`, scale and opacity at `:847-849`). Only the `core` sphere mesh (`:861`) is swapped for the tool. The halo stays in code, so it still fades with focus, and it is not baked into the `.glb`.

### D3: where the master lives (2026-12-17)

Question: keep the Blender master in `C:\Users\johash.perera\Galaxy-Blender\`, outside the workspace, or inside it?

Developer's answer: "Yes, Galaxy-Blender".

Confirmed reading: the master stays in `Galaxy-Blender\` (not in OneDrive), with dated copies as versions, as in DASH-9 G6. The workspace gets only the `.glb` exports, a README naming the master's location and Blender version, and an export script with a name check.

### D4: mockup first (2026-12-17)

No separate question. It was settled in practice: the developer asked to "show me both in Blender" and judged the composites before any code.

### D5: tours (2026-12-17)

Question: leave guided-tour camera moves in code, or take easing curves from Blender?

Developer's answer: "Leave tours in code".

Confirmed reading: the tour director in `Scene.tsx` (`rt.tour.frame`, camera lerp at `:300-314`) is unchanged. Blender makes no camera paths or curves.

### D6: planets (2026-12-17)

Question: should the System-mode repo planets wait until steps 1-4 have been lived with?

Developer's answer: "Yes, planets later".

Confirmed reading: planets leave DASH-10 and become a separate ticket, decided after steps 1-4. DASH-10 covers four steps: stage tools, guardrail gates, baked shading and painted sky.

### R1 and R3 recommendations (2026-12-17)

Question: are the two refinement recommendations OK? Only the six stages get tools (other stations stay spheres), and the tools use the Galaxy's own fake-light shader instead of scene lights.

Developer's answer: "Both are fine".
