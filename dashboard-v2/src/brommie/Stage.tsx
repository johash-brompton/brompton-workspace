import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { PALETTE, RENDER_TIERS, cappedPixelRatio, pointerNearness, type Agent, type TierName } from './model';
import { RobotMesh, type Pointer } from './RobotMesh';

export interface StageProps {
  agent: Agent;
  accent: string;
  prop: string;
  theme: 'dark' | 'light';
  tier: TierName;
  quiet: boolean;
  startFold: number;
  leaving: boolean;
  wave: number;
  ack: number;
  neighbourDir: number;
  width: number;
  height: number;
  /** The tier that applies once the robot is drawing again; `static` stops the loop. */
  onClick?: () => void;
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

/** Calls `invalidate()` at the tier's frame target. Static tier draws only when something changed. */
function Driver({ tier }: { tier: TierName }) {
  const invalidate = useThree((s) => s.invalidate);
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
  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = PALETTE[theme].exposure;
  }, [gl, theme]);
  return null;
}

/** One transparent WebGL canvas for one robot. Disposed by R3F when it unmounts. */
export function Stage(props: StageProps) {
  const { agent, tier, theme, quiet, width, height } = props;
  const wrap = useRef<HTMLDivElement>(null);
  const pointer = useRef<Pointer>({ x: 0, y: 0, near: 0 });

  const colors = useMemo(
    () => ({
      accent: new THREE.Color(props.accent),
      amber: token('--amber', PALETTE.amber),
      red: token('--red', PALETTE.red),
      green: token('--green', PALETTE.green),
    }),
    // Tokens change with the theme.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [props.accent, theme],
  );

  useEffect(() => {
    if (quiet) return;
    const on = (e: PointerEvent) => {
      const el = wrap.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      pointer.current = {
        x: Math.max(-1, Math.min(1, dx / (r.width * 1.5))),
        y: Math.max(-1, Math.min(1, dy / (r.height * 1.5))),
        near: pointerNearness(dx, dy, r.width),
      };
    };
    window.addEventListener('pointermove', on, { passive: true });
    return () => window.removeEventListener('pointermove', on);
  }, [quiet]);

  const dpr = cappedPixelRatio(typeof window === 'undefined' ? 1 : window.devicePixelRatio, tier);

  return (
    <div ref={wrap} style={{ width, height }} onClick={props.onClick} className="cursor-pointer">
      <Canvas
        frameloop="demand"
        dpr={dpr}
        gl={{ alpha: true, antialias: true, powerPreference: 'low-power', preserveDrawingBuffer: false }}
        camera={{ position: [0, 1.15, 4.1], fov: 34, near: 0.1, far: 30 }}
        onCreated={({ camera, gl }) => {
          camera.lookAt(0, 1.0, 0);
          gl.setClearColor(0x000000, 0);
        }}
        style={{ background: 'transparent' }}
      >
        <Exposure theme={theme} />
        <Driver tier={tier} />
        <RobotMesh
          agent={agent}
          prop={props.prop}
          theme={theme}
          tier={tier}
          colors={colors}
          quiet={quiet}
          startFold={props.startFold}
          leaving={props.leaving}
          wave={props.wave}
          ack={props.ack}
          neighbourDir={props.neighbourDir}
          pointer={pointer}
          onDraw={() => undefined}
        />
      </Canvas>
    </div>
  );
}
