import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html, OrbitControls, QuadraticBezierLine } from '@react-three/drei';
import * as THREE from 'three';
import { hash, place, type V3 } from './layout';
import type { GalaxyData, Selection } from './types';

export interface Palette {
  accent: THREE.Color;
  green: THREE.Color;
  blue: THREE.Color;
  violet: THREE.Color;
  amber: THREE.Color;
  muted: THREE.Color;
}

export function readPalette(): Palette {
  const cs = getComputedStyle(document.documentElement);
  const c = (name: string, fallback: string) => {
    const v = cs.getPropertyValue(name).trim();
    try {
      return new THREE.Color(v || fallback);
    } catch {
      return new THREE.Color(fallback);
    }
  };
  return {
    accent: c('--accent', '#0a84ff'),
    green: c('--green', '#30d158'),
    blue: c('--blue', '#64d2ff'),
    violet: c('--violet', '#bf5af2'),
    amber: c('--amber', '#ff9f0a'),
    muted: c('--muted', '#8e8e93'),
  };
}

const kindColor = (kind: string, p: Palette) => (kind === 'repo' ? p.accent : kind === 'client' ? p.blue : p.violet);

interface SceneProps {
  data: GalaxyData;
  palette: Palette;
  selection: Selection;
  showFiles: boolean;
  onSelect: (s: Selection) => void;
}

function Labelled({ text, pos, dim }: { text: string; pos: V3; dim?: boolean }) {
  return (
    <Html position={pos} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
      <span
        className={dim ? 'text-[10px] text-muted' : 'text-[12px] font-medium text-fg'}
        style={{ whiteSpace: 'nowrap', textShadow: '0 1px 6px var(--bg)', transform: 'translateY(-22px)', display: 'inline-block' }}
      >
        {text}
      </span>
    </Html>
  );
}

function Orb({
  pos,
  radius,
  color,
  active,
  faded,
  onClick,
  onHover,
}: {
  pos: V3;
  radius: number;
  color: THREE.Color;
  active: boolean;
  faded: boolean;
  onClick: () => void;
  onHover: (h: boolean) => void;
}) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (!ref.current) return;
    const target = active ? 1.35 : 1;
    const s = THREE.MathUtils.damp(ref.current.scale.x, target, 8, dt);
    ref.current.scale.setScalar(s);
  });
  return (
    <mesh
      ref={ref}
      position={pos}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        onHover(false);
        document.body.style.cursor = '';
      }}
    >
      <sphereGeometry args={[radius, 32, 24]} />
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={active ? 0.9 : 0.35}
        transparent
        opacity={faded ? 0.3 : 1}
        roughness={0.35}
      />
    </mesh>
  );
}

function Pulse({ a, b, mid, color, offset }: { a: V3; b: V3; mid: V3; color: THREE.Color; offset: number }) {
  const ref = useRef<THREE.Mesh>(null);
  const curve = useMemo(() => new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a), new THREE.Vector3(...mid), new THREE.Vector3(...b)), [a, b, mid]);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    curve.getPoint((clock.elapsedTime * 0.12 + offset) % 1, tmp);
    ref.current.position.copy(tmp);
  });
  return (
    <mesh ref={ref}>
      <sphereGeometry args={[0.07, 12, 8]} />
      <meshBasicMaterial color={color} />
    </mesh>
  );
}

function FilePoints({ points, color, dimmed }: { points: V3[]; color: THREE.Color; dimmed: boolean }) {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
    return g;
  }, [points]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <points geometry={geo}>
      <pointsMaterial color={color} size={0.07} sizeAttenuation transparent opacity={dimmed ? 0.25 : 0.75} depthWrite={false} />
    </points>
  );
}

function World({ data, palette, selection, showFiles, onSelect }: SceneProps) {
  const placed = useMemo(() => place(data), [data]);
  const [hover, setHover] = useState<string | null>(null);

  const selSystem = selection?.type === 'system' ? selection.id : selection ? data.domains.find((d) => d.id === selection.id)?.system ?? null : null;
  const related = useMemo(() => {
    const s = new Set<string>();
    if (selSystem) {
      s.add(selSystem);
      for (const e of data.edges) {
        if (e.from === selSystem) s.add(e.to);
        if (e.to === selSystem) s.add(e.from);
      }
    }
    return s;
  }, [data.edges, selSystem]);

  const filesBySystem = useMemo(() => {
    const out = new Map<string, V3[]>();
    const sysOfDomain = new Map(data.domains.map((d) => [d.id, d.system]));
    for (const f of placed.files) {
      const sid = sysOfDomain.get(f.domain) ?? '';
      const list = out.get(sid) ?? [];
      list.push(f.pos);
      out.set(sid, list);
    }
    return out;
  }, [data.domains, placed.files]);

  const sysById = useMemo(() => new Map(data.systems.map((s) => [s.id, s])), [data.systems]);

  return (
    <>
      <ambientLight intensity={0.9} />
      <pointLight position={[0, 14, 6]} intensity={60} />

      {data.edges.map((e, i) => {
        const a = placed.systems.get(e.from);
        const b = placed.systems.get(e.to);
        if (!a || !b) return null;
        const mid: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 1.2 + hash(`${e.from}${e.to}${i}`) * 1.4, (a[2] + b[2]) / 2];
        const on = !selSystem || e.from === selSystem || e.to === selSystem;
        const col = e.stale ? palette.amber : e.verified === false ? palette.muted : palette.accent;
        return (
          <group key={`${e.from}-${e.to}-${i}`}>
            <QuadraticBezierLine start={a} end={b} mid={mid} color={col} lineWidth={on ? 1.6 : 0.6} transparent opacity={on ? 0.7 : 0.15} />
            {on && <Pulse a={a} b={b} mid={mid} color={col} offset={hash(`${i}p`)} />}
          </group>
        );
      })}

      {showFiles &&
        [...filesBySystem].map(([sid, pts]) => (
          <FilePoints key={sid} points={pts} color={kindColor(sysById.get(sid)?.kind ?? 'repo', palette)} dimmed={!!selSystem && selSystem !== sid} />
        ))}

      {data.domains.map((d) => {
        const p = placed.domains.get(d.id);
        if (!p) return null;
        const active = selection?.type === 'domain' && selection.id === d.id;
        const faded = !!selSystem && selSystem !== d.system;
        return (
          <group key={d.id}>
            <Orb
              pos={p}
              radius={0.16 + Math.min(0.2, d.files.length * 0.004)}
              color={d.generated ? palette.muted : palette.green}
              active={active || hover === d.id}
              faded={faded}
              onClick={() => onSelect({ type: 'domain', id: d.id })}
              onHover={(h) => setHover(h ? d.id : null)}
            />
            {(active || hover === d.id || selSystem === d.system) && <Labelled text={d.name} pos={p} dim />}
          </group>
        );
      })}

      {data.systems.map((s) => {
        const p = placed.systems.get(s.id);
        if (!p) return null;
        const active = selection?.type === 'system' && selection.id === s.id;
        const faded = !!selSystem && !related.has(s.id);
        return (
          <group key={s.id}>
            <Orb
              pos={p}
              radius={s.kind === 'repo' ? 0.7 : 0.45}
              color={kindColor(s.kind, palette)}
              active={active || hover === s.id}
              faded={faded}
              onClick={() => onSelect({ type: 'system', id: s.id })}
              onHover={(h) => setHover(h ? s.id : null)}
            />
            <Labelled text={s.name} pos={p} />
          </group>
        );
      })}
    </>
  );
}

export default function Scene(props: SceneProps) {
  const [visible, setVisible] = useState(() => !document.hidden);
  useEffect(() => {
    const on = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);

  return (
    <Canvas
      frameloop={visible ? 'always' : 'never'}
      dpr={[1, 2]}
      camera={{ position: [0, 16, 20], fov: 45 }}
      gl={{ alpha: true, antialias: true }}
      onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
      onPointerMissed={() => props.onSelect(null)}
      style={{ background: 'transparent' }}
    >
      <World {...props} />
      <OrbitControls makeDefault enableDamping maxDistance={60} minDistance={4} />
    </Canvas>
  );
}
