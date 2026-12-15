// Shared world layout for the campus-defence game (plaza, walk lanes, build pads).
export interface Pt {
  x: number;
  z: number;
}

export const WORLD = {
  entranceX: 13.05,
  entranceZ: 8.45,
  porchY: 0.75,
  stepsEndZ: 11.39,
  landingFront: 9.95,
  plazaX0: -45,
  plazaX1: 45,
  plazaZ0: 8,
  plazaZ1: 31,
  sidewalkZ0: 31,
  sidewalkZ1: 34.5,
  roadZ0: 34.8,
  roadZ1: 44.8,
  farSidewalkZ1: 47.8,
};

export type LaneId = 'west' | 'east' | 'south';

export interface Lane {
  id: LaneId;
  color: number;
  points: Pt[];
}

// Walk lanes all converge on the main entrance steps.
export const LANES: Lane[] = [
  {
    id: 'west',
    color: 0xf2b84b,
    points: [
      { x: -43.5, z: 27.8 },
      { x: -36.0, z: 25.8 },
      { x: -27.0, z: 22.6 },
      { x: -17.0, z: 19.4 },
      { x: -7.0, z: 16.8 },
      { x: 3.5, z: 14.6 },
      { x: 9.2, z: 13.2 },
      { x: 13.05, z: 12.6 },
      { x: 13.05, z: 9.95 },
      { x: 13.05, z: 8.45 },
    ],
  },
  {
    id: 'east',
    color: 0x5ec8e8,
    points: [
      { x: 44.0, z: 29.4 },
      { x: 36.5, z: 26.0 },
      { x: 28.5, z: 22.2 },
      { x: 21.5, z: 18.0 },
      { x: 17.2, z: 14.7 },
      { x: 13.05, z: 12.6 },
      { x: 13.05, z: 9.95 },
      { x: 13.05, z: 8.45 },
    ],
  },
  {
    id: 'south',
    color: 0xb48ef0,
    points: [
      { x: 2.6, z: 47.5 },
      { x: 2.8, z: 44.2 },
      { x: 3.0, z: 36.0 },
      { x: 3.0, z: 31.6 },
      { x: 4.6, z: 26.0 },
      { x: 8.2, z: 20.5 },
      { x: 11.6, z: 15.6 },
      { x: 13.05, z: 12.6 },
      { x: 13.05, z: 9.95 },
      { x: 13.05, z: 8.45 },
    ],
  },
];

// Build pads on the plaza (kept clear of walk lanes, planters and benches).
export const PAD_POSITIONS: Pt[] = [
  { x: -22.0, z: 17.6 },
  { x: -13.5, z: 22.6 },
  { x: -5.0, z: 19.8 },
  { x: 0.5, z: 26.4 },
  { x: -31.0, z: 20.8 },
  { x: 26.5, z: 16.5 },
  { x: 33.5, z: 20.5 },
  { x: 21.3, z: 13.8 },
  { x: 9.8, z: 24.6 },
  { x: -39.2, z: 23.2 },
  { x: 27.8, z: 27.2 },
  { x: -23.5, z: 26.4 },
  { x: 5.8, z: 18.6 },
  { x: 15.2, z: 17.3 },
  { x: -14.0, z: 14.2 },
  { x: 20.5, z: 22.3 },
];

// Height of the walkway surface along a lane as a function of z (0 on the plaza,
// climbing the entrance steps up to porch level).
export function walkHeight(z: number): number {
  if (z >= WORLD.stepsEndZ) return 0;
  if (z <= WORLD.landingFront) return WORLD.porchY;
  const t = (WORLD.stepsEndZ - z) / (WORLD.stepsEndZ - WORLD.landingFront);
  return WORLD.porchY * Math.min(1, Math.max(0, t));
}

export function buildLanePath(lane: Lane, lateralOffset: number): { x: number; z: number; y: number }[] {
  // offset each waypoint sideways perpendicular to local direction of travel
  const pts = lane.points;
  const out: { x: number; z: number; y: number }[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    let dx = next.x - prev.x;
    let dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    // fade the lateral offset out over the final approach to the door
    const remaining = pts.length - 1 - i;
    const fade = remaining <= 2 ? Math.max(0, remaining / 2) : 1;
    const off = lateralOffset * fade;
    out.push({ x: p.x - dz * off, z: p.z + dx * off, y: walkHeight(p.z) });
  }
  return out;
}
