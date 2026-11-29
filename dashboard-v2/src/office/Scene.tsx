import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { CORRIDOR, DOOR_HALF, ENTRANCE, FLOOR, ROOMS, ROOM_LIST, routePoints, slotPoint, type Pt, type Room } from './layout';
import type { CastEntry } from './crew';
import type { SceneColors } from './useTokens';

export interface RoomBadge { text: string; tone: 'accent' | 'amber' | 'green' | 'red' | 'muted' }

/* ------------------------------------------------------------------ walls and furniture */

function Wall({ x0, z0, x1, z1, color, h = 1.5 }: { x0: number; z0: number; x1: number; z1: number; color: string; h?: number }) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  if (len < 0.01) return null;
  return (
    <mesh position={[(x0 + x1) / 2, h / 2, (z0 + z1) / 2]} rotation={[0, Math.atan2(-(z1 - z0), x1 - x0), 0]}>
      <boxGeometry args={[len, h, 0.12]} />
      <meshStandardMaterial color={color} transparent opacity={0.55} roughness={0.8} />
    </mesh>
  );
}

function RoomShell({ room, colors, selected, badge, onSelect, hovered, setHovered }: {
  room: Room; colors: SceneColors; selected: boolean; badge?: RoomBadge;
  onSelect: (id: string) => void; hovered: boolean; setHovered: (id: string | null) => void;
}) {
  const d = DOOR_HALF;
  const doorEdge = room.doorZ;
  const outerZ = room.door === 'back' ? room.z0 : room.z1;
  const tone = badge ? colors[badge.tone === 'muted' ? 'muted' : badge.tone] : colors.muted;
  const f = room.stations;
  return (
    <group>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[room.cx, 0.01, room.cz]}
        onClick={(e) => { e.stopPropagation(); onSelect(room.id); }}
        onPointerOver={(e) => { e.stopPropagation(); setHovered(room.id); }}
        onPointerOut={() => setHovered(null)}
      >
        <planeGeometry args={[room.x1 - room.x0 - 0.1, room.z1 - room.z0 - 0.1]} />
        <meshStandardMaterial color={selected ? colors.accent : hovered ? colors.floor2 : colors.floor} transparent opacity={selected ? 0.35 : 0.9} />
      </mesh>
      <Wall x0={room.x0} z0={room.z0} x1={room.x0} z1={room.z1} color={colors.wall} />
      <Wall x0={room.x1} z0={room.z0} x1={room.x1} z1={room.z1} color={colors.wall} />
      <Wall x0={room.x0} z0={outerZ} x1={room.x1} z1={outerZ} color={colors.wall} h={2.2} />
      <Wall x0={room.x0} z0={doorEdge} x1={room.doorX - d} z1={doorEdge} color={colors.wall} />
      <Wall x0={room.doorX + d} z0={doorEdge} x1={room.x1} z1={doorEdge} color={colors.wall} />
      {/* shelf */}
      <mesh position={[f.shelf.face.x, 0.6, f.shelf.face.z]}>
        <boxGeometry args={[0.9, 1.2, 0.4]} />
        <meshStandardMaterial color={colors.muted} roughness={0.9} />
      </mesh>
      {/* board */}
      <mesh position={[f.board.face.x, 1.6, f.board.face.z]}>
        <boxGeometry args={[1.8, 1.0, 0.08]} />
        <meshStandardMaterial color={colors.blue} emissive={colors.blue} emissiveIntensity={0.25} />
      </mesh>
      {/* desk */}
      <mesh position={[f.surface.face.x, 0.38, f.surface.face.z]}>
        <boxGeometry args={[1.5, 0.76, 0.8]} />
        <meshStandardMaterial color={colors.floor2} roughness={0.7} />
      </mesh>
      {/* console */}
      <mesh position={[f.console.face.x, 0.5, f.console.face.z]}>
        <boxGeometry args={[0.6, 1.0, 0.6]} />
        <meshStandardMaterial color={colors.wall} roughness={0.6} />
      </mesh>
      <Html position={[room.cx, 2.3, room.z0 + (room.door === 'back' ? 0.6 : (room.z1 - room.z0) - 0.6)]} center zIndexRange={[4, 0]} style={{ pointerEvents: 'none' }}>
        <div className="glass-popover flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold text-fg">
          {room.short}
          {badge ? <span style={{ color: tone }} className="font-medium">{badge.text}</span> : null}
        </div>
      </Html>
    </group>
  );
}

/* ------------------------------------------------------------------ Brommies */

const SPEED = 2.6;
const roomAt = (p: Pt): Room | null =>
  ROOM_LIST.find((r) => p.x >= r.x0 && p.x <= r.x1 && p.z >= r.z0 && p.z <= r.z1) || null;

function Brommie({ entry, leaving, lane, colors, onGone }: {
  entry: CastEntry; leaving: boolean; lane: number; colors: SceneColors; onGone: (id: string) => void;
}) {
  const group = useRef<THREE.Group>(null);
  const move = useRef({
    pos: { x: ENTRANCE.x, z: ENTRANCE.z + lane } as Pt,
    path: [] as Pt[],
    yaw: Math.PI / 2,
    goalYaw: Math.PI / 2,
    face: null as Pt | null,
    t: Math.random() * 6,
  });

  useEffect(() => {
    const m = move.current;
    const from = roomAt(m.pos);
    if (leaving) {
      m.path = routePoints(from, null, { x: ENTRANCE.x, z: ENTRANCE.z + lane }, lane);
      m.face = null;
      return;
    }
    const to = ROOMS[entry.room] || ROOMS.general;
    const station = to.stations[entry.at];
    const end = slotPoint(to, station.stand, entry.slot);
    m.face = station.face;
    m.path = from === to ? [end] : routePoints(from, to, end, lane);
  }, [entry.room, entry.at, entry.slot, leaving, lane]);

  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const m = move.current;
    m.t += dt;
    const target = m.path[0];
    let walking = false;
    if (target) {
      const dx = target.x - m.pos.x, dz = target.z - m.pos.z;
      const dist = Math.hypot(dx, dz);
      const step = SPEED * dt;
      if (dist <= step) {
        m.pos = { x: target.x, z: target.z };
        m.path.shift();
        if (!m.path.length) {
          if (leaving) { onGone(entry.id); return; }
          if (m.face) m.goalYaw = Math.atan2(m.face.x - m.pos.x, m.face.z - m.pos.z);
        }
      } else {
        m.pos = { x: m.pos.x + (dx / dist) * step, z: m.pos.z + (dz / dist) * step };
        m.goalYaw = Math.atan2(dx, dz);
        walking = true;
      }
    }
    let dy = m.goalYaw - m.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    m.yaw += dy * Math.min(1, dt * 9);
    g.position.set(m.pos.x, walking ? Math.abs(Math.sin(m.t * 10)) * 0.05 : Math.sin(m.t * 2) * 0.015, m.pos.z);
    g.rotation.y = m.yaw;
  });

  const tint = entry.error ? colors.red : entry.waiting || entry.state === 'blocked' ? colors.amber : entry.state === 'celebrating' ? colors.green : colors.accent;
  return (
    <group ref={group} position={[ENTRANCE.x, 0, ENTRANCE.z + lane]} scale={entry.helper ? 0.75 : 1}>
      <mesh position={[0, 0.4, 0]}>
        <cylinderGeometry args={[0.2, 0.26, 0.55, 16]} />
        <meshStandardMaterial color={tint} roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.88, 0]}>
        <sphereGeometry args={[0.24, 20, 16]} />
        <meshStandardMaterial color="#f4f6fb" roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.9, 0.17]}>
        <boxGeometry args={[0.32, 0.12, 0.1]} />
        <meshStandardMaterial color="#10131a" emissive={tint} emissiveIntensity={0.7} />
      </mesh>
      <mesh position={[0, 1.2, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.16, 6]} />
        <meshStandardMaterial color={colors.muted} />
      </mesh>
      <mesh position={[0, 1.31, 0]}>
        <sphereGeometry args={[0.04, 8, 8]} />
        <meshStandardMaterial color={tint} emissive={tint} emissiveIntensity={0.9} />
      </mesh>
      {entry.label ? (
        <Html position={[0, 1.7, 0]} center zIndexRange={[6, 0]} style={{ pointerEvents: 'none' }}>
          <div className="glass-popover max-w-[160px] truncate whitespace-nowrap rounded-md px-2 py-0.5 text-[10.5px] text-fg">{entry.label}</div>
        </Html>
      ) : null}
    </group>
  );
}

/* ------------------------------------------------------------------ crew keeper */

interface CrewItem { entry: CastEntry; leaving: boolean }

function Crew({ cast, colors }: { cast: CastEntry[]; colors: SceneColors }) {
  const [crew, setCrew] = useState<Map<string, CrewItem>>(new Map());
  useEffect(() => {
    setCrew((prev) => {
      const next = new Map<string, CrewItem>();
      for (const e of cast) next.set(e.id, { entry: e, leaving: false });
      for (const [id, it] of prev) if (!next.has(id)) next.set(id, { entry: it.entry, leaving: true });
      return next;
    });
  }, [cast]);
  const gone = (id: string) => setCrew((prev) => {
    const it = prev.get(id);
    if (!it?.leaving) return prev;
    const next = new Map(prev);
    next.delete(id);
    return next;
  });
  const items = [...crew.values()];
  return (
    <>
      {items.map((it, i) => (
        <Brommie key={it.entry.id} entry={it.entry} leaving={it.leaving} lane={((i % 3) - 1) * 0.4} colors={colors} onGone={gone} />
      ))}
    </>
  );
}

/* ------------------------------------------------------------------ scene */

function useTabVisible() {
  const [visible, setVisible] = useState(!document.hidden);
  useEffect(() => {
    const on = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  return visible;
}

export function OfficeScene({ cast, colors, badges, selected, onSelect }: {
  cast: CastEntry[]; colors: SceneColors; badges: Record<string, RoomBadge>;
  selected: string | null; onSelect: (id: string | null) => void;
}) {
  const visible = useTabVisible();
  const [hovered, setHovered] = useState<string | null>(null);
  const corridorColor = useMemo(() => colors.floor2, [colors.floor2]);
  return (
    <Canvas
      className="!absolute inset-0"
      frameloop={visible ? 'always' : 'never'}
      dpr={[1, 2]}
      camera={{ position: [12, 20, 27], fov: 38, near: 0.5, far: 150 }}
      gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
      onPointerMissed={() => onSelect(null)}
    >
      <ambientLight intensity={colors.dark ? 0.9 : 1.1} />
      <directionalLight position={[10, 22, 12]} intensity={colors.dark ? 1.4 : 1.8} />
      <hemisphereLight args={[colors.blue, colors.floor, 0.35]} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[FLOOR.w / 2, 0, CORRIDOR.z]}>
        <planeGeometry args={[FLOOR.w, CORRIDOR.z1 - CORRIDOR.z0]} />
        <meshStandardMaterial color={corridorColor} transparent opacity={0.55} />
      </mesh>
      {/* entrance marker, in the outer wall at the left end of the corridor */}
      <mesh position={[0.05, 0.05, ENTRANCE.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.5, DOOR_HALF * 2]} />
        <meshStandardMaterial color={colors.green} emissive={colors.green} emissiveIntensity={0.5} />
      </mesh>
      {ROOM_LIST.map((r) => (
        <RoomShell
          key={r.id}
          room={r}
          colors={colors}
          badge={badges[r.id]}
          selected={selected === r.id}
          hovered={hovered === r.id}
          setHovered={setHovered}
          onSelect={onSelect}
        />
      ))}
      <Crew cast={cast} colors={colors} />
      <OrbitControls
        target={[12, 0, 8]}
        enablePan={false}
        enableDamping
        minDistance={12}
        maxDistance={48}
        minPolarAngle={0.2}
        maxPolarAngle={1.2}
      />
    </Canvas>
  );
}
