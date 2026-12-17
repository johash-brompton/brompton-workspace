import { Component, forwardRef, memo, useEffect, useImperativeHandle, useMemo, useRef, type MutableRefObject, type ReactNode } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE, RENDER_TIERS, cappedPixelRatio, pointerNearness, type Agent, type TierName } from './model';
import { RobotMesh, type Control } from './RobotMesh';
import { GlbRobotMesh } from './GlbRobotMesh';
import { ROBOT_BODY } from './preview';

export interface StageProps {
  agent: Agent;
  accent: string;
  prop: string;
  theme: 'dark' | 'light';
  /** Frame rate and pixel ratio. `static` draws only when something changed. */
  tier: TierName;
  helper: boolean;
  quiet: boolean;
  startFold: number;
  leaving: boolean;
  neighbourDir: number;
  width: number;
  height: number;
  control: MutableRefObject<Control>;
  mood?: string;
}

export interface StageHandle {
  /** Draw one frame now. Needed after a gesture while the stage is static. */
  kick(): void;
}

function token(name: string, fallback: number): THREE.Color {
  try {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    if (v) return new THREE.Color(v);
  } catch {
    /* fall through */
  }
  return new THREE.Color(fallback);
}

function safeColor(value: string, fallback: string): THREE.Color {
  try {
    return new THREE.Color(/^#[0-9a-f]{3,8}$/i.test(value) ? value : fallback);
  } catch {
    return new THREE.Color(fallback);
  }
}

/** Calls `invalidate()` at the tier's frame target, and hands `invalidate` to the stage. */
function Driver({ tier, bridge }: { tier: TierName; bridge: MutableRefObject<(() => void) | null> }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    bridge.current = () => invalidate();
    return () => { bridge.current = null; };
  }, [bridge, invalidate]);
  useEffect(() => {
    const fps = RENDER_TIERS[tier].fps;
    if (!fps) { invalidate(); return; }
    let raf = 0;
    let last = 0;
    const gap = 1000 / fps - 2;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last >= gap) { last = now; invalidate(); }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [tier, invalidate]);
  return null;
}

/** Exposure follows the theme (the light theme is a little lower). */
function Exposure({ theme }: { theme: 'dark' | 'light' }) {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = PALETTE[theme].exposure;
    invalidate();
  }, [gl, theme, invalidate]);
  return null;
}

/** A flat Brommie for a browser that cannot start WebGL. Same colours, no canvas. */
function FlatBrommie({ accent, width, height }: { accent: string; width: number; height: number }) {
  const s = Math.min(width, height) / 216;
  return (
    <div style={{ width, height }} className="flex items-end justify-center pb-3" aria-hidden="true">
      <div className="flex flex-col items-center" style={{ transform: `scale(${s})`, transformOrigin: 'bottom center' }}>
        <span className="mb-[-2px] h-4 w-0.5 bg-line-strong" />
        <div className="glass-panel flex h-[74px] w-[104px] items-center justify-center rounded-[26px]">
          <div className="flex h-[46px] w-[82px] items-center justify-center gap-4 rounded-[16px] bg-fill-strong">
            <span className="h-5 w-4 rounded-md" style={{ background: accent }} />
            <span className="h-5 w-4 rounded-md" style={{ background: accent }} />
          </div>
        </div>
        <div className="glass-panel mt-1 flex h-[66px] w-[76px] items-center justify-center rounded-[30px]">
          <span className="size-4 rounded-full" style={{ background: accent }} />
        </div>
        <span className="mt-2 h-1.5 w-[120px] rounded-full bg-fill-strong" />
      </div>
    </div>
  );
}

/** A WebGL failure in one robot must never take the dashboard down: show the flat robot instead. */
class StageBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { /* the flat robot is the report */ }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

/** One transparent WebGL canvas for one robot. Disposed by R3F when it unmounts. */
const StageInner = forwardRef<StageHandle, StageProps>(function Stage(props, ref) {
  const { agent, tier, theme, quiet, width, height, control } = props;
  const wrap = useRef<HTMLDivElement>(null);
  const bridge = useRef<(() => void) | null>(null);
  useImperativeHandle(ref, () => ({ kick: () => bridge.current?.() }), []);

  const colors = useMemo(
    () => ({
      accent: safeColor(props.accent, '#3b82f6'),
      amber: token('--amber', PALETTE.amber),
      red: token('--red', PALETTE.red),
      green: token('--green', PALETTE.green),
    }),
    // Tokens change with the theme.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [props.accent, theme],
  );

  // The robot watches the pointer wherever it is on the page.
  useEffect(() => {
    if (quiet) {
      control.current.x = 0;
      control.current.y = 0;
      control.current.near = 0;
      return;
    }
    const on = (e: PointerEvent) => {
      const el = wrap.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height * 0.4);
      const c = control.current;
      c.x = Math.max(-1, Math.min(1, dx / (r.width * 1.5)));
      c.y = Math.max(-1, Math.min(1, dy / (r.height * 1.5)));
      c.near = pointerNearness(dx, dy, r.width);
    };
    window.addEventListener('pointermove', on, { passive: true });
    return () => window.removeEventListener('pointermove', on);
  }, [quiet, control]);

  // DASH-9: the Blender body is the default (helpers get the light file); ?robotBody=code brings back the code-built RobotMesh.
  const Body = ROBOT_BODY === 'glb' ? GlbRobotMesh : RobotMesh;
  // The Blender body (2026-12-17 redesign) stands about 2.65 tall with its antenna, so its camera sits a little further back and higher.
  const view = ROBOT_BODY === 'glb' ? { at: [0, 1.22, 5.6] as const, look: 1.2 } : { at: [0, 1.12, 5.15] as const, look: 1.08 };
  const dpr = cappedPixelRatio(typeof window === 'undefined' ? 1 : window.devicePixelRatio, tier);

  return (
    <div ref={wrap} style={{ width, height }} className="pointer-events-none">
      <StageBoundary fallback={<FlatBrommie accent={props.accent} width={width} height={height} />}>
        <Canvas
          frameloop="demand"
          dpr={dpr}
          resize={{ scroll: false }}
          gl={{ alpha: true, antialias: true, powerPreference: 'low-power', preserveDrawingBuffer: false }}
          camera={{ position: [...view.at], fov: 32, near: 1, far: 14 }}
          onCreated={({ camera, gl }) => {
            camera.lookAt(0, view.look, 0);
            gl.setClearColor(0x000000, 0);
          }}
          style={{ background: 'transparent', pointerEvents: 'none' }}
        >
          <Exposure theme={theme} />
          <Driver tier={tier} bridge={bridge} />
          <Body
            agent={agent}
            prop={props.prop}
            theme={theme}
            detail={props.helper ? 'simple' : 'full'}
            colors={colors}
            quiet={quiet}
            startFold={props.startFold}
            leaving={props.leaving}
            neighbourDir={props.neighbourDir}
            control={control}
            mood={props.mood}
          />
        </Canvas>
      </StageBoundary>
    </div>
  );
});

export const Stage = memo(StageInner);
