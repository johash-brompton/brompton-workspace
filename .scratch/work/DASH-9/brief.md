<!--
Dashboard parser contract: do not rename or renumber these headings or reorder these fences:
- `## 1.` (everything above it is the preamble), `## 2.`, `## 3.`, `## 4.`, and an optional `## 5.` for trailing sections
- `### 2.1`, `### 2.2`, `### 2.3` inside section 2
- `N. **Q:` question lines and the `- **Your Answer**:` prefix inside `### 2.3`
- The section 3 matrix: a header row, a separator row, then rows of at least 7 `|` cells with `GREEN` or `RED` in the Status cell
- `### Bucket A`, `### Bucket B`, `### Bucket C`, in this order, inside section 4, each holding `- ` bullets (a lone `- None` bullet counts as zero)
-->
# `DASH-9`: Brommie authored in Blender (Colleague Brief)

> **🎯 Model Fit**: `Tier Standard` | **Operating Mode**: `Workspace build (dashboard-v2/src/brommie, dashboard-v2/public/brommie, brommie-source/)`
> **Status**: `READY_TO_IMPLEMENT` (`9` GREEN / `0` RED Requirements)
> **Jira**: none, local workspace ticket | **Parent Epic**: none
> **Verified Codebase**: `brompton-workspace` @ `21e38333c1fd43a34a41f4bbeb839b58afcf19af` (HEAD = `origin/main`, `2026-12-15`)
> **Plan**: [`plan.md`](plan.md) has the four steps. **Source**: [the sparring notes](../_discussions/2026-12-15-brommie-in-blender/notes.md) (Q1-Q8) and [the grill log](grill-log.md) (G1-G8). **Decision**: [ADR-005](../../../.wiki/decisions/ADR-005-brommie-authored-in-blender.md).

---

## 1. Plain-English Colleague Walkthrough

### 1.1 What the Ticket Asks For

Brommie is the small 3D robot in Dashboard V2 that shows what each agent is doing. Today every piece of it is built in code, and the developer feels it doesn't look or move like something made in a real 3D tool. This ticket moves the making of Brommie into Blender, the free 3D modelling and animation program. Blender exports a `.glb` file (a single glTF file holding the meshes, materials and animations), and the dashboard plays it.

Blender makes the body as separate rigid parts on named pivots, so the head, arms, hands and wheel each turn on their own hinge. It also sets the finish of every material and authors the animations. There are 17 looping animations, one for each thing an agent can be busy with (coding and editing share one because their poses are identical), plus four short one-off moves: wave, cheer, error head-shake and dizzy. A separate fold-up animation is scrubbed like a video slider, which keeps today's behaviour where a finished robot rests 85% folded and unfolds smoothly if the agent wakes. The reading, searching and consulting animations are each exactly 3.2 seconds long, so the glowing packet that code draws still lands in Brommie's chest at the right moment.

Code keeps everything that reacts live. It chooses which animation plays and cross-fades between them in about 0.3 seconds. It also handles the head and eyes following the mouse, the lean when you drag Brommie, the antenna wobble, and the whole-body spins (backflip, twirl, party spin and spinning by mouse). The face, the floating displays and the colour of the shell, chest light and face stay in code too, because they change with theme, role and status. The build runs in four steps and each one leaves the dashboard working. The code-built Brommie stays until step 3 is finished.

### 1.2 How the Dashboard Works Today (Codebase Reality)

`dashboard-v2/src/brommie/` is about 3,450 lines. The only outside caller is `src/app/AppShell.tsx:3`, which imports `Brommie`. Inside the folder the chain is `index.tsx` → `Pod` → `Stage` → `RobotMesh`. Each pod is its own React Three Fiber canvas (React Three Fiber is the React wrapper around Three.js that V2 uses for 3D), so each pod also has its own WebGL context.

`model.ts` holds the poses as static table rows: two arms, head angles, and rhythm amplitudes for tapping, panning, swinging and nodding. `poseFor` picks the action pose first, then the state pose, then idle:

```ts
// dashboard-v2/src/brommie/model.ts:104-106 @ 21e3833
export const STATES = ['idle', 'refining', 'scanning', 'coding', 'reviewing', 'stowing', 'blocked', 'celebrating'] as const;
export const ACTIONS = [
  'reading', 'searching', 'editing', 'testing', 'terminal', 'consulting', 'delegating', 'thinking', 'waiting', 'replying',
```

The fold is a spring value from 0 to 1, not an on/off switch, and every joint blends toward the folded pose by that value:

```ts
// dashboard-v2/src/brommie/RobotMesh.tsx:497-500 @ 21e3833
const foldTarget = p.leaving ? 1 : parkedFold;
if (quiet) { r.fold.x = foldTarget; r.fold.v = 0; } else springStep(r.fold, foldTarget, FOLD_OMEGA, 0.7, step);
```

The mouse follow only writes the `head` group, so it can sit on top of a played animation:

```ts
// dashboard-v2/src/brommie/RobotMesh.tsx:575-578 @ 21e3833
const follow = (rit || action === 'thinking' ? 0.14 : 0.45) * c.near;
hy += c.x * follow;
hp += c.y * follow * 0.6;
```

The eyes are painted on a 256×160 canvas in `face.ts`, not modelled, so eye gaze is already code. Render tiers (`model.ts:15-33`) run the selected Brommie at 60 fps, the lead at 30, helpers at 24 with simpler materials, and a static tier for hidden or reduced-motion views. Nothing in `dashboard-v2` loads a glTF yet. `dashboard-v2/public/` doesn't exist. drei (the helper library for React Three Fiber, `^9.122.0`) is installed and provides `useGLTF` and `useAnimations`, so no new dependency is needed. No tests cover `src/brommie`. The only `dashboard-v2` spec is `src/prs/model.test.mjs`.

```mermaid
flowchart LR
    Blend["Brommie-Blender master (.blend, outside workspace)"] -->|export script + name check| GLB["dashboard-v2/public/brommie/*.glb"]
    GLB -->|useGLTF| Mesh["Brommie mesh in each Pod"]
    State["agent state + action (useAgentState)"] --> Pick["clip choice and 0.3 s cross-fade"]
    Pick --> Mesh
    Fold["fold spring 0..1"] -->|scrubs fold clip| Mesh
    Ritual["ritual clock 3.2 s"] -->|sets clip time| Mesh
    Ritual --> Holo["code-drawn hologram, packet, beam"]
    Mouse["pointer x, y, near"] --> Head["head node + face canvas gaze"]
    Head --> Mesh
    Theme["theme, role, status"] --> Colour["shell, chest light, face colour"]
    Colour --> Mesh
```

---

## 2. How to Defend This in Refinement

### 2.1 Your 30-Second Pitch to the Team

- **Point 1 (What already exists)**: V2 Brommie is code-built geometry with pose tables and springs, and drei's glTF loader is already installed.
- **Point 2 (What we are changing surgically)**: Blender makes the body and the animations. Code stops building geometry, but it keeps the clocks it already has (the fold spring and the ritual timer) and uses them to drive the animations.
- **Point 3 (What is blocked or needs confirmation)**: Nothing. The design and the grill are settled, and the ADR is accepted.

### 2.2 Why This Design Is the Simplest Surgical Path (Ponytail Ladder)

- **What we reuse**: drei `useGLTF` and `useAnimations` and Three.js `AnimationMixer` (rung 5, already installed). `restingFold`, `springStep`, `ritualPhase` and the pointer handling in `Stage.tsx:132-152` stay as they are (rung 3).
- **Alternative we rejected & why**: A skinned mesh would turn Brommie into a soft character and hide the part names code needs. Fold and unfold as play-through animations would lose the 0.85 rest. Letting the ritual animation run freely would mean rewriting the packet timing.
- **System invariants protected**: the dashboard keeps working at every step. The code-built Brommie isn't removed until step 3. The `.blend` file never enters the workspace. The four render tiers and their frame-rate caps stay.

### 2.3 Likely Questions in Refinement & Your Ready Answers

1. **Q: *"What happens when we add a new agent activity?"***
   - **Your Answer**: *"It needs a Blender animation and a re-export. Until then it falls back to the idle animation, which is what `poseFor` already does for an unknown action."*
2. **Q: *"How do we stop a renamed part in Blender from quietly breaking the robot?"***
   - **Your Answer**: *"The export script checks the `.glb` against the name list in `brommie-source/README.md` and won't write a file that's missing a name."*
3. **Q: *"Is the Blender master backed up?"***
   - **Your Answer**: *"No, and that's deliberate. It lives in `C:\Users\johash.perera\Brommie-Blender\`. The exported `.glb` files are committed, so the dashboard never depends on the master."*

---

## 3. Requirements Feasibility & Blast-Radius Matrix

> **Epistemic Separation Rule**:
> - **Requested Behavior**: settled answers from the 2026-12-15 discussion (Q1-Q8) and the DASH-9 grill (G1-G8).
> - **Current Codebase Reality**: verified at `brompton-workspace` @ `21e3833`.
> - **Working Fallback / Colleague Recommendation**: the settled reading. Nothing in this table is provisional.

| # | Requested Behavior | Current Codebase Reality | Technical Feasibility | Blast Radius & Shared Callers | Working Fallback / Recommendation | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **R1** | Brommie's shape, finishes and rig come from a Blender `.glb` of rigid named parts. No skinned mesh (Q1, Q2). | `RobotMesh.tsx:388-418` builds and moves about 45-55 meshes by ref. No glTF is loaded anywhere in `dashboard-v2`. | Feasible: drei `useGLTF` is installed. | `src/brommie/` only. `AppShell.tsx:3` is the single caller and keeps its import. | Load once with the `useGLTF` cache and clone per pod, because each pod has its own canvas. | `GREEN` |
| **R2** | 17 looping clips (coding and editing share one) and 4 one-shots: wave, cheer, shake, dizzy (G1). | `STATE_POSES` and `ACTION_POSES` at `model.ts:295-317`. Gestures are timed in `RobotMesh.tsx`. | Feasible | `RobotMesh.tsx` and the clip choice. | Map state and action to a clip name with the same precedence as `poseFor` (`model.ts:319`). | `GREEN` |
| **R3** | Backflip, twirl, party spin and user spin stay as code rotations of the whole robot (G1). | They rotate the `rig` and `flip` groups today. | Feasible | `RobotMesh.tsx` rig root only. | Keep the code and point it at the glTF root. | `GREEN` |
| **R4** | One `fold` clip scrubbed by the fold spring: 0.85 rest when finished, 1 when leaving, smooth wake from any point (G2). | `RobotMesh.tsx:497-500` spring, `:538-542` arm blend, `restingFold` at `model.ts:254-258`. | Feasible: set the fold action's time from the spring value each frame. | `RobotMesh.tsx` | Fold layered additively over the activity clip. | `GREEN` |
| **R5** | Reading, searching and consulting clips are 3.2 s with the 0.5 / 1.8 / 0.55 / 0.35 beats, timed by code's ritual clock (G3). | `RITUAL_TIMING`, `ritualPhase` and `nextRitualStart` at `model.ts:207-226`. Packet, beam and hologram at `RobotMesh.tsx:763-864`. | Feasible | `RobotMesh.tsx` | Set the clip time from `ritualPhase`. Timing changes go to the code and the three clips together. | `GREEN` |
| **R6** | Code keeps the head-and-eyes mouse follow, drag lean, antenna spring and a 0.3 s cross-fade. Fidgets are baked into the loops (Q3, G5). | Head follow at `RobotMesh.tsx:575-578`. Antenna spring at `:600-608` reads head deltas. Drag bank at `:614-617`. Eye gaze is on the canvas face. | Feasible: write the head and antenna nodes after the mixer update. | `RobotMesh.tsx`, `face.ts` unchanged. | Order each frame: mixer update, then head offset, then springs. | `GREEN` |
| **R7** | Runtime colour only for the shell (theme), chest light (role and status) and face (Q4). The face and floating displays stay in code, and Blender provides the visor and screen shapes (Q6). | Theme palette `model.ts:167-170`. `lampForStatus` `:186`. Accent recolour per frame at `RobotMesh.tsx:726-730`. | Feasible | `RobotMesh.tsx`, `holograms.ts` | Find the named materials in the glTF and set `.color`. Every other finish is fixed in Blender. | `GREEN` |
| **R8** | `.blend` master in `C:\Users\johash.perera\Brommie-Blender\` with no backup. `.glb` files in `dashboard-v2/public/brommie/`. `brommie-source/README.md` with the name list. The export script refuses a `.glb` with a name missing (Q7, G4, G6). | `dashboard-v2/public/` and `brommie-source/` don't exist. | Feasible: Vite serves `public/` as-is. | New folders. One export script. | Full and light versions, about a couple of MB in total (Q5). Numbers are measured in step 1. | `GREEN` |
| **R9** | Four steps, each leaving the dashboard working. Done is the developer's call at each step, with dark and light screenshots as evidence and no automatic tests (Q8, G7). | No tests cover `src/brommie`. `dashboard-v2` has `dev`, `build` and `preview` scripts. | Feasible | None outside the folder. | `npm run build` in `dashboard-v2` still type-checks. The code-built Brommie goes only after step 3. | `GREEN` |

---

## 4. 3-Bucket Scenario Triage Summary

### Bucket A: Straightforward & Settled

- **Blender owns the look**: shape, finishes and a rig of rigid named parts. The dashboard plays the `.glb` and never calls Blender (Q1, Q2, Q3).
- **Clip list**: 17 loops and 4 one-shots. The whole-body spins stay in code. Decided by developer in grill, 2026-12-15 (G1).
- **Fold**: one clip scrubbed by the existing spring. Decided by developer in grill, 2026-12-15 (G2).
- **Ritual**: 3.2 s clips timed by code's clock. Decided by developer in grill, 2026-12-15 (G3).
- **Name contract**: a list in `brommie-source/README.md` plus a check in the export script. Decided by developer in grill, 2026-12-15 (G4).
- **Live layers**: fidgets go into Blender. Drag lean, antenna and mouse follow stay in code, with a 0.3 s cross-fade. Decided by developer in grill, 2026-12-15 (G5).
- **Master location**: `C:\Users\johash.perera\Brommie-Blender\`, no backup, no OneDrive. Decided by developer in grill, 2026-12-15 (G6).
- **Proof**: the developer judges each step from screenshots. No automatic tests. Decided by developer in grill, 2026-12-15 (G7).
- **ADR-005 accepted**: decided by developer in grill, 2026-12-15 (G8).

### Bucket B: Technical Feasibility Mismatches (Escalated in `po-questions.md`)

- None.

### Bucket C: True Business / Customer Contradictions (Escalated in `po-questions.md`)

- None.

---

## 5. Not Yet Known (measure in step 1)

- Triangle count, draw calls and file size for the full and light versions. The code-built robot is roughly 45-60 draw calls and 15-25k triangles, estimated from the geometry in `RobotMesh.tsx`, not measured.
- The exact node and material names. They are written into `brommie-source/README.md` in step 1, starting from the refs at `RobotMesh.tsx:388-418`.
- Which Blender version to use. It's recorded in the README when the master is created.
