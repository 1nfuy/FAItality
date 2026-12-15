// Campus-defense gameplay: waves, economy, placement, combat, HUD and overlays.
import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { WORLD, LANES, PAD_POSITIONS, buildLanePath, walkHeight, type LaneId } from './layout';
import { createStudentVisual, STUDENT_LOOKS, type StudentKind, type StudentVisual } from './students';
import { DEFENSE_DEFS, DEFENSE_ORDER, DefenseUnit, type DefenseType, type DefenseLevel } from './defenses';
import type { GameTextures } from './textures';
import type { Sfx } from './audio';

// ---------------------------------------------------------------------------
// Tunables
// ---------------------------------------------------------------------------
const TOTAL_WAVES = 12;
const START_COMPUTE = 300;
const MAX_INTEGRITY = 20;
const EARLY_BONUS = 10;
const FIRST_PREP = 12;
const INTERMISSION = 8;
const SELL_RATE = 0.7;

interface BaseStats {
  hp: number;
  speed: number;
  reward: number;
  leak: number;
  radius: number;
}
const BASE_STATS: Record<StudentKind, BaseStats> = {
  freshman: { hp: 44, speed: 1.55, reward: 11, leak: 1, radius: 0.42 },
  sophomore: { hp: 72, speed: 1.42, reward: 15, leak: 1, radius: 0.44 },
  grad: { hp: 118, speed: 1.22, reward: 24, leak: 2, radius: 0.46 },
  professor: { hp: 660, speed: 0.92, reward: 110, leak: 5, radius: 0.68 },
};
const KIND_LABEL: Record<StudentKind, string> = {
  freshman: 'Freshman',
  sophomore: 'Sophomore',
  grad: 'Grad Student',
  professor: 'Dean of Humanities',
};
const KIND_PLURAL: Record<StudentKind, string> = {
  freshman: 'Freshmen',
  sophomore: 'Sophomores',
  grad: 'Grad students',
  professor: 'Deans of Humanities',
};

interface WaveGroupDef {
  kind: StudentKind;
  count: number;
  gap: number;
  delay: number;
}
const WAVE_PLAN: WaveGroupDef[][] = [
  [{ kind: 'freshman', count: 8, gap: 1.15, delay: 0 }],
  [
    { kind: 'freshman', count: 8, gap: 1.0, delay: 0 },
    { kind: 'sophomore', count: 3, gap: 1.5, delay: 3.5 },
  ],
  [
    { kind: 'freshman', count: 10, gap: 0.9, delay: 0 },
    { kind: 'sophomore', count: 5, gap: 1.3, delay: 2.5 },
  ],
  [
    { kind: 'freshman', count: 8, gap: 0.85, delay: 0 },
    { kind: 'sophomore', count: 6, gap: 1.2, delay: 2 },
    { kind: 'grad', count: 2, gap: 1.8, delay: 6 },
  ],
  [
    { kind: 'sophomore', count: 6, gap: 1.2, delay: 0 },
    { kind: 'professor', count: 1, gap: 1, delay: 3 },
    { kind: 'grad', count: 4, gap: 1.6, delay: 5 },
  ],
  [
    { kind: 'freshman', count: 6, gap: 0.8, delay: 0 },
    { kind: 'sophomore', count: 10, gap: 0.95, delay: 1.5 },
    { kind: 'grad', count: 6, gap: 1.3, delay: 5 },
  ],
  [
    { kind: 'freshman', count: 10, gap: 0.65, delay: 0 },
    { kind: 'sophomore', count: 10, gap: 0.8, delay: 1.5 },
    { kind: 'grad', count: 8, gap: 1.0, delay: 4.5 },
  ],
  [
    { kind: 'sophomore', count: 16, gap: 0.7, delay: 0 },
    { kind: 'grad', count: 12, gap: 1.0, delay: 4 },
  ],
  [
    { kind: 'freshman', count: 12, gap: 0.6, delay: 0 },
    { kind: 'sophomore', count: 14, gap: 0.75, delay: 1.5 },
    { kind: 'grad', count: 12, gap: 0.95, delay: 4.5 },
  ],
  [
    { kind: 'grad', count: 12, gap: 0.9, delay: 0 },
    { kind: 'sophomore', count: 12, gap: 0.85, delay: 3 },
    { kind: 'professor', count: 2, gap: 1, delay: 3 },
  ],
  [
    { kind: 'sophomore', count: 18, gap: 0.65, delay: 0 },
    { kind: 'grad', count: 14, gap: 0.8, delay: 4 },
    { kind: 'freshman', count: 6, gap: 0.7, delay: 7.5 },
  ],
  [
    { kind: 'freshman', count: 12, gap: 0.6, delay: 0 },
    { kind: 'sophomore', count: 16, gap: 0.65, delay: 1.5 },
    { kind: 'grad', count: 14, gap: 0.8, delay: 4 },
    { kind: 'professor', count: 3, gap: 4, delay: 7 },
  ],
];
const WAVE_NAMES = [
  'Orientation Week',
  'First Lectures',
  'Reading List',
  'Midterms Approach',
  'The Dean Arrives',
  'Essay Season',
  'Library Rush',
  'Group Projects',
  'Grad Seminar',
  'The Dean Returns',
  'Finals Week',
  'The Last Lecture',
];

interface SpawnEntry {
  t: number;
  kind: StudentKind;
  lane: LaneId;
  offset: number;
}

function buildWave(n: number): SpawnEntry[] {
  const out: SpawnEntry[] = [];
  const lanes: LaneId[] = ['west', 'east', 'south'];
  let laneIdx = (n - 1) % 3;
  for (const g of WAVE_PLAN[n - 1]) {
    for (let i = 0; i < g.count; i++) {
      const t = g.delay + i * g.gap;
      const lane =
        g.kind === 'professor' ? lanes[(laneIdx + i * 2) % 3] : lanes[(laneIdx + i) % 3];
      const offset = ((i % 3) - 1) * 0.95 + ((((i * 37) % 11) / 11) - 0.5) * 0.34;
      out.push({ t, kind: g.kind, lane, offset });
    }
    laneIdx = (laneIdx + 1) % 3;
  }
  out.sort((a, b) => a.t - b.t);
  return out;
}

function waveSummary(n: number): string {
  const counts = new Map<StudentKind, number>();
  for (const g of WAVE_PLAN[n - 1]) counts.set(g.kind, (counts.get(g.kind) ?? 0) + g.count);
  const parts: string[] = [];
  for (const kind of ['professor', 'grad', 'sophomore', 'freshman'] as StudentKind[]) {
    const c = counts.get(kind) ?? 0;
    if (c > 0) parts.push(`${c} ${c === 1 ? KIND_LABEL[kind] : KIND_PLURAL[kind]}`);
  }
  return parts.join(', ');
}

// ---------------------------------------------------------------------------
// SVG icons
// ---------------------------------------------------------------------------
const ICONS: Record<DefenseType, string> = {
  turret: `<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="15" width="24" height="19" rx="3"/><path d="M8 21.5h24M8 27.5h24"/><circle cx="13" cy="18.3" r="1.1" fill="currentColor" stroke="none"/><circle cx="13" cy="24.5" r="1.1" fill="currentColor" stroke="none"/><circle cx="13" cy="30.7" r="1.1" fill="currentColor" stroke="none"/><path d="M18 15V8h5v4"/><path d="M31 5l-3 5h4l-3 5"/></svg>`,
  firewall: `<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 32V16l4-5 4 5v-3l5-5 5 5v3l4-5 4 5v16H7z"/><path d="M7 21.5h26M7 26.5h26M15 21.5v5M25 21.5v5M20 26.5v5.5"/></svg>`,
  trap: `<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 5l6 8-6 8-6-8 6-8z"/><path d="M11.5 29.5a9 9 0 0 0 0-5M28.5 29.5a9 9 0 0 1 0-5"/><path d="M6.5 33a14 14 0 0 0 0-11M33.5 33a14 14 0 0 1 0-11"/><circle cx="20" cy="13" r="1.4" fill="currentColor" stroke="none"/></svg>`,
};
const CHIP_SVG = `<svg class="chip" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="5.2" y="5.2" width="9.6" height="9.6" rx="2"/><path d="M8 2.2v3M12 2.2v3M8 14.8v3M12 14.8v3M2.2 8h3M2.2 12h3M14.8 8h3M14.8 12h3"/></svg>`;

function cardDesc(type: DefenseType): string {
  const l = DEFENSE_DEFS[type].levels[0];
  if (type === 'turret') return `${l.dmg} dmg · single target`;
  if (type === 'firewall') return `Slows ${Math.round((l.slow ?? 0) * 100)}% · ${l.dps} dps`;
  return `${l.dmg} dmg · ${(l.stun ?? 0).toFixed(2)}s stun`;
}

function unitStatHtml(u: DefenseUnit): string {
  const s = u.spec;
  const stat = (label: string, value: string) => `<div class="unit-stat"><span>${label}</span><b>${value}</b></div>`;
  if (u.type === 'turret') {
    return [
      stat('Damage', String(s.dmg)),
      stat('Range', `${s.range.toFixed(1)} m`),
      stat('Fire rate', `${(s.rate ?? 0).toFixed(2)}/s`),
      stat('DPS', String(Math.round(s.dmg * (s.rate ?? 0)))),
    ].join('');
  }
  if (u.type === 'firewall') {
    return [
      stat('Slow', `${Math.round((s.slow ?? 0) * 100)}%`),
      stat('Burn', `${s.dps} dps`),
      stat('Radius', `${s.range.toFixed(1)} m`),
    ].join('');
  }
  return [
    stat('Damage', String(s.dmg)),
    stat('Stun', `${(s.stun ?? 0).toFixed(2)} s`),
    stat('Cooldown', `${(s.cooldown ?? 0).toFixed(1)} s`),
    stat('Radius', `${s.range.toFixed(1)} m`),
  ].join('');
}

function upgradeDelta(cur: DefenseLevel, next: DefenseLevel, type: DefenseType): string {
  if (type === 'turret') {
    return `+${next.dmg - cur.dmg} dmg · +${(next.range - cur.range).toFixed(1)} m · +${((next.rate ?? 0) - (cur.rate ?? 0)).toFixed(2)}/s`;
  }
  if (type === 'firewall') {
    return `+${Math.round(((next.slow ?? 0) - (cur.slow ?? 0)) * 100)}% slow · +${(next.dps ?? 0) - (cur.dps ?? 0)} dps · +${(next.range - cur.range).toFixed(1)} m`;
  }
  return `+${next.dmg - cur.dmg} dmg · +${((next.stun ?? 0) - (cur.stun ?? 0)).toFixed(2)}s stun · −${((cur.cooldown ?? 0) - (next.cooldown ?? 0)).toFixed(2)}s cd`;
}

// ---------------------------------------------------------------------------
// Runtime entity types
// ---------------------------------------------------------------------------
interface PathPt {
  x: number;
  z: number;
}

interface Student {
  id: number;
  kind: StudentKind;
  visual: StudentVisual;
  x: number;
  z: number;
  yaw: number;
  pts: PathPt[];
  segLen: number[];
  cum: number[];
  total: number;
  seg: number;
  segT: number;
  dist: number;
  remaining: number;
  hp: number;
  maxHp: number;
  speed: number;
  reward: number;
  leak: number;
  radius: number;
  slowFactor: number;
  stunTimer: number;
  walkPhase: number;
  dead: boolean;
  entered: boolean;
}

interface Pad {
  index: number;
  pos: THREE.Vector3;
  unit: DefenseUnit | null;
  ringMat: THREE.MeshBasicMaterial;
  dotMat: THREE.MeshBasicMaterial;
  base: THREE.Mesh;
}

interface Bolt {
  group: THREE.Group;
  glowMat: THREE.MeshBasicMaterial;
  inUse: boolean;
  target: Student | null;
  dmg: number;
  speed: number;
  splash: number;
  color: number;
  life: number;
  lastX: number;
  lastY: number;
  lastZ: number;
}

type ParticleKind = 'box' | 'paper' | 'spark';
interface Particle {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  rx: number;
  ry: number;
  grav: number;
  active: boolean;
}

interface DyingVisual {
  visual: StudentVisual;
  t: number;
  dur: number;
}

export type GameState = 'menu' | 'playing' | 'over';
type OverlayMode = 'start' | 'help' | 'end' | null;

export interface GameDeps {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  dom: HTMLElement;
  controls: OrbitControls;
  tex: GameTextures;
  sfx: Sfx;
}

const BOOK_PARTICLE_COLORS = [0xb5452f, 0x2f5f8a, 0xd1a13d, 0x3f7a52, 0x8a4a78, 0xc9b28e, 0x2e4a6b, 0x9c3f3a];

export class Game {
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly dom: HTMLElement;
  private readonly controls: OrbitControls;
  private readonly tex: GameTextures;
  private readonly sfx: Sfx;

  private state: GameState = 'menu';
  private paused = false;
  private speed: 1 | 2 = 1;
  private overlay: OverlayMode = 'start';
  private ended: 'won' | 'lost' | null = null;

  private realTime = 0;
  private simTime = 0;

  // economy / progress
  private compute = START_COMPUTE;
  private integrity = MAX_INTEGRITY;
  private wave = 0;
  private wavesCleared = 0;
  private waveActive = false;
  private intermission = 0;
  private waveTime = 0;
  private spawnQueue: SpawnEntry[] = [];
  private spawnIdx = 0;
  private stats = { kills: 0, leaks: 0, earned: 0, spent: 0 };

  // world objects
  private readonly pads: Pad[] = [];
  private readonly defenses: DefenseUnit[] = [];
  private readonly students: Student[] = [];
  private readonly dying: DyingVisual[] = [];
  private readonly bolts: Bolt[] = [];
  private readonly particles: Particle[] = [];
  private particleCursor = 0;
  private nextStudentId = 1;
  private nextSeed = 1;
  private nextPulse = 0;

  private defGroup: THREE.Group;
  private studentGroup: THREE.Group;
  private fxGroup: THREE.Group;
  private dyingGroup: THREE.Group;

  // range hint
  private rangeGroup: THREE.Group;
  private rangeRingMat: THREE.MeshBasicMaterial;
  private rangeFillMat: THREE.MeshBasicMaterial;

  // placement / selection / pointer
  private placing: DefenseType | null = null;
  private selected: DefenseUnit | null = null;
  private hoverPad: Pad | null = null;
  private pointerInside = false;
  private pointerDown = false;
  private didDrag = false;
  private downX = 0;
  private downY = 0;
  private readonly ndc = new THREE.Vector2();
  private readonly raycaster = new THREE.Raycaster();
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.1);
  private readonly tmpV = new THREE.Vector3();
  private readonly tmpV2 = new THREE.Vector3();
  private readonly tmpQ = new THREE.Quaternion();

  // HUD caches
  private hudCache: Record<string, string> = {};
  private panelKey = '';
  private lastComputeShown = START_COMPUTE;
  private cardEls: HTMLButtonElement[] = [];
  private damageTimer = 0;

  // shared resources
  private boltCoreGeo = new THREE.SphereGeometry(0.11, 8, 6);
  private boltGlowGeo = new THREE.SphereGeometry(0.3, 10, 8);
  private partBoxGeo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
  private partPaperGeo = new THREE.PlaneGeometry(0.16, 0.2);
  private partSparkGeo = new THREE.SphereGeometry(0.07, 6, 4);
  private lastSfx: Record<string, number> = {};

  constructor(deps: GameDeps) {
    this.scene = deps.scene;
    this.camera = deps.camera;
    this.dom = deps.dom;
    this.controls = deps.controls;
    this.tex = deps.tex;
    this.sfx = deps.sfx;

    this.defGroup = new THREE.Group();
    this.studentGroup = new THREE.Group();
    this.fxGroup = new THREE.Group();
    this.dyingGroup = new THREE.Group();
    this.scene.add(this.defGroup, this.studentGroup, this.fxGroup, this.dyingGroup);

    // range hint ring
    this.rangeGroup = new THREE.Group();
    this.rangeRingMat = new THREE.MeshBasicMaterial({
      color: 0x7fd6ff, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    });
    this.rangeFillMat = new THREE.MeshBasicMaterial({
      color: 0x7fd6ff, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    });
    const rRing = new THREE.Mesh(new THREE.RingGeometry(0.985, 1.0, 96), this.rangeRingMat);
    rRing.rotation.x = -Math.PI / 2;
    rRing.renderOrder = 2;
    const rFill = new THREE.Mesh(new THREE.CircleGeometry(0.985, 64), this.rangeFillMat);
    rFill.rotation.x = -Math.PI / 2;
    rFill.renderOrder = 1;
    this.rangeGroup.add(rFill, rRing);
    this.rangeGroup.visible = false;
    this.scene.add(this.rangeGroup);

    this.buildPads();
    this.buildParticles();
    this.buildCardsUI();
    this.wireHud();
    this.wirePointer();

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('pointerup', this.onWindowPointerUp);

    this.resetRun();
    this.showOverlay('start');
  }

  // -------------------------------------------------------------------------
  // Setup helpers
  // -------------------------------------------------------------------------
  private buildPads() {
    const padBaseMat = new THREE.MeshStandardMaterial({
      color: 0x2b313a, roughness: 0.55, metalness: 0.5, envMapIntensity: 0.5,
    });
    const baseGeo = new THREE.CylinderGeometry(1.32, 1.42, 0.07, 8);
    const plateGeo = new THREE.CylinderGeometry(1.12, 1.12, 0.03, 8);
    const plateMat = new THREE.MeshStandardMaterial({
      color: 0x3a414c, roughness: 0.5, metalness: 0.55, envMapIntensity: 0.55,
    });
    const ringGeo = new THREE.RingGeometry(1.46, 1.62, 48);
    const dotGeo = new THREE.RingGeometry(0.16, 0.26, 20);
    const tickGeo = new THREE.PlaneGeometry(0.07, 0.38);

    for (let i = 0; i < PAD_POSITIONS.length; i++) {
      const p = PAD_POSITIONS[i];
      const g = new THREE.Group();
      g.position.set(p.x, 0, p.z);
      const base = new THREE.Mesh(baseGeo, padBaseMat);
      base.position.y = 0.035;
      base.rotation.y = Math.PI / 8;
      base.receiveShadow = true;
      base.castShadow = false;
      g.add(base);
      const plate = new THREE.Mesh(plateGeo, plateMat);
      plate.position.y = 0.075;
      plate.rotation.y = Math.PI / 8;
      plate.receiveShadow = true;
      g.add(plate);

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x7fd6ff, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.092;
      ring.renderOrder = 2;
      g.add(ring);

      const dotMat = new THREE.MeshBasicMaterial({
        color: 0x7fd6ff, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      });
      const dot = new THREE.Mesh(dotGeo, dotMat);
      dot.rotation.x = -Math.PI / 2;
      dot.position.y = 0.093;
      dot.renderOrder = 2;
      g.add(dot);

      const tickMat = new THREE.MeshBasicMaterial({
        color: 0x7fd6ff, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
      });
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
        const tick = new THREE.Mesh(tickGeo, tickMat);
        tick.rotation.x = -Math.PI / 2;
        tick.rotation.z = -a + Math.PI / 2;
        tick.position.set(Math.cos(a) * 0.92, 0.094, Math.sin(a) * 0.92);
        tick.renderOrder = 2;
        g.add(tick);
      }

      this.scene.add(g);
      this.pads.push({ index: i, pos: new THREE.Vector3(p.x, 0, p.z), unit: null, ringMat, dotMat, base });
    }
  }

  private buildParticles() {
    for (let i = 0; i < 150; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const mesh = new THREE.Mesh(this.partBoxGeo, mat);
      mesh.visible = false;
      this.fxGroup.add(mesh);
      this.particles.push({
        mesh, mat, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, rx: 0, ry: 0, grav: -9, active: false,
      });
    }
  }

  private spawnParticle(
    kind: ParticleKind, x: number, y: number, z: number, color: number,
    vx: number, vy: number, vz: number, life: number, grav: number,
  ) {
    let p: Particle | null = null;
    for (let i = 0; i < this.particles.length; i++) {
      const cand = this.particles[(this.particleCursor + i) % this.particles.length];
      if (!cand.active) {
        p = cand;
        this.particleCursor = (this.particleCursor + i + 1) % this.particles.length;
        break;
      }
    }
    if (!p) {
      p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particles.length;
    }
    p.mesh.geometry = kind === 'box' ? this.partBoxGeo : kind === 'paper' ? this.partPaperGeo : this.partSparkGeo;
    p.mat.color.setHex(color);
    p.mat.transparent = kind === 'spark';
    p.mat.opacity = 1;
    p.mat.blending = kind === 'spark' ? THREE.AdditiveBlending : THREE.NormalBlending;
    p.mat.depthWrite = kind !== 'spark';
    p.mat.side = THREE.DoubleSide;
    p.mesh.position.set(x, y, z);
    p.mesh.rotation.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
    const s = kind === 'paper' ? 0.8 + Math.random() * 0.5 : kind === 'spark' ? 0.5 + Math.random() * 0.4 : 0.8 + Math.random() * 0.6;
    p.mesh.scale.setScalar(s);
    p.mesh.visible = true;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.life = life; p.maxLife = life;
    p.rx = (Math.random() - 0.5) * 14;
    p.ry = (Math.random() - 0.5) * 14;
    p.grav = grav;
    p.active = true;
  }

  private burstBooks(x: number, y: number, z: number, big: boolean) {
    const n = big ? 14 : 8;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 1.2 + Math.random() * 2.4;
      const isPaper = i % 3 === 0;
      this.spawnParticle(
        isPaper ? 'paper' : 'box',
        x + (Math.random() - 0.5) * 0.4, y + 0.7 + Math.random() * 0.7, z + (Math.random() - 0.5) * 0.4,
        isPaper ? 0xf2ecdc : BOOK_PARTICLE_COLORS[(Math.random() * BOOK_PARTICLE_COLORS.length) | 0],
        Math.cos(a) * sp, 2.2 + Math.random() * 2.6, Math.sin(a) * sp,
        0.55 + Math.random() * 0.35, -9.5,
      );
    }
  }

  private burstSparks(x: number, y: number, z: number, color: number, n: number, power = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (1.2 + Math.random() * 2.4) * power;
      this.spawnParticle(
        'spark',
        x, y, z, color,
        Math.cos(a) * sp, 0.8 + Math.random() * 2.2 * power, Math.sin(a) * sp,
        0.16 + Math.random() * 0.16, -5,
      );
    }
  }

  private burstRing(x: number, z: number, color: number, radius: number, n = 12) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.spawnParticle(
        'spark',
        x + Math.cos(a) * radius * 0.6, 0.25, z + Math.sin(a) * radius * 0.6, color,
        Math.cos(a) * 2.2 * radius, 1.6, Math.sin(a) * 2.2 * radius,
        0.32, -3.5,
      );
    }
  }

  // -------------------------------------------------------------------------
  // HUD construction & wiring
  // -------------------------------------------------------------------------
  private buildCardsUI() {
    const host = document.getElementById('build-cards');
    if (!host) return;
    host.innerHTML = DEFENSE_ORDER.map((type) => {
      const d = DEFENSE_DEFS[type];
      return `<button class="card" data-type="${type}" title="${d.blurb}">
        <span class="card-key">${d.hotkey}</span>
        <span class="card-icon">${ICONS[type]}</span>
        <span class="card-body">
          <span class="card-name">${d.name}</span>
          <span class="card-desc">${cardDesc(type)}</span>
        </span>
        <span class="card-cost" data-cost="${type}">${CHIP_SVG}<b>${d.levels[0].cost}</b></span>
      </button>`;
    }).join('');
    this.cardEls = Array.from(host.querySelectorAll<HTMLButtonElement>('.card'));
    for (const btn of this.cardEls) {
      btn.addEventListener('click', () => {
        this.sfx.unlock();
        btn.blur();
        const t = btn.dataset.type as DefenseType;
        this.togglePlacing(t);
      });
    }
  }

  private wireHud() {
    const blurAfter = (id: string, fn: () => void) => {
      const el = document.getElementById(id) as HTMLButtonElement | null;
      el?.addEventListener('click', () => {
        el.blur();
        fn();
      });
    };
    blurAfter('btn-speed', () => this.toggleSpeed());
    blurAfter('btn-pause', () => this.togglePause());
    blurAfter('btn-sound', () => this.toggleMute());
    blurAfter('btn-help', () => this.openHelp());
    blurAfter('btn-start-wave', () => {
      this.sfx.unlock();
      this.launchNextWave();
    });
    const panel = document.getElementById('unit-panel');
    panel?.addEventListener('click', (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
      if (!el) return;
      const action = el.dataset.action;
      if (action === 'close') this.selectUnit(null);
      else if (action === 'upgrade') this.upgradeSelected();
      else if (action === 'sell') this.sellSelected();
    });
  }

  private wirePointer() {
    this.dom.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this.pointerDown = true;
      this.didDrag = false;
      this.downX = e.clientX;
      this.downY = e.clientY;
    });
    this.dom.addEventListener('pointermove', (e) => {
      this.updateNdc(e);
      this.pointerInside = true;
      if (this.pointerDown && Math.hypot(e.clientX - this.downX, e.clientY - this.downY) > 6) {
        this.didDrag = true;
      }
    });
    this.dom.addEventListener('pointerup', (e) => {
      if (e.button !== 0) return;
      if (!this.pointerDown) return;
      this.pointerDown = false;
      const moved = Math.hypot(e.clientX - this.downX, e.clientY - this.downY);
      if (!this.didDrag && moved <= 6) {
        this.updateNdc(e);
        this.handleClick();
      }
    });
    this.dom.addEventListener('pointerleave', () => {
      this.pointerInside = false;
    });
    // prevent OrbitControls from swallowing context clicks is handled by OrbitControls
  }

  private onWindowPointerUp = (e: PointerEvent) => {
    if (e.button === 0) this.pointerDown = false;
  };

  private updateNdc(e: PointerEvent) {
    const r = this.dom.getBoundingClientRect();
    this.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }

  // -------------------------------------------------------------------------
  // Overlay
  // -------------------------------------------------------------------------
  private showOverlay(mode: OverlayMode) {
    this.overlay = mode;
    const root = document.getElementById('overlay');
    if (!root) return;
    if (!mode) {
      root.classList.remove('open');
      root.innerHTML = '';
      return;
    }
    root.classList.add('open');
    const defRows = DEFENSE_ORDER.map((type) => {
      const d = DEFENSE_DEFS[type];
      return `<div class="ov-def" style="--accent:${d.accentCss}">
        <span class="ov-def-icon">${ICONS[type]}</span>
        <div><div class="ov-def-name">${d.name}</div><div class="ov-def-blurb">${d.blurb}</div></div>
      </div>`;
    }).join('');
    const controlsHtml = `<div class="ov-controls">
      <span><kbd>Left-drag</kbd> orbit</span><span><kbd>Right-drag</kbd> pan</span><span><kbd>Scroll</kbd> zoom</span>
      <span><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> build</span><span><kbd>U</kbd> upgrade</span><span><kbd>X</kbd> sell</span>
      <span><kbd>Space</kbd> launch wave</span><span><kbd>F</kbd> speed</span><span><kbd>P</kbd> pause</span><span><kbd>Esc</kbd> cancel</span>
    </div>`;

    if (mode === 'start' || mode === 'help') {
      const isStart = mode === 'start';
      root.innerHTML = `<div class="overlay-card">
        <div class="overlay-kicker">${isStart ? 'Campus Defense · Autumn Semester' : 'Briefing'}</div>
        <h1>${isStart ? 'FAItality' : 'How to Play'}</h1>
        <p class="overlay-lede">${
          isStart
            ? 'The Humanities students are on their way to the main entrance — armed with berets, towering book stacks, and lukewarm coffee. Deploy AI defenses on the plaza pads, hold all 12 waves, and keep the doors of Humanities Hall shut.'
            : 'Students walk three lanes toward the main entrance. Every student that reaches the doors costs building integrity. Place defenses on the glowing plaza pads, upgrade them between waves, and survive all 12 waves.'
        }</p>
        <div class="ov-defs">${defRows}</div>
        ${controlsHtml}
        <div class="overlay-actions">
          <button id="btn-begin" class="primary-btn big">${isStart ? 'Begin Defense' : 'Resume'}</button>
        </div>
      </div>`;
      document.getElementById('btn-begin')?.addEventListener('click', () => {
        this.sfx.unlock();
        if (isStart) this.beginDefense();
        else {
          this.sfx.ui();
          this.showOverlay(null);
        }
      });
    } else if (mode === 'end') {
      const won = this.ended === 'won';
      root.innerHTML = `<div class="overlay-card end-card ${won ? 'won' : 'lost'}">
        <div class="overlay-kicker">${won ? 'Semester Complete' : 'Semester Suspended'}</div>
        <h1>${won ? 'Campus Secured' : 'The Doors Are Open'}</h1>
        <p class="overlay-lede">${
          won
            ? 'Every wave repelled. The book stacks never made it past the plaza, the coffee went cold, and Humanities Hall stands quiet for the evening.'
            : `The students slipped through after wave ${Math.max(1, this.wave)}. The lecture halls are full and someone has already claimed the good seat in the library.`
        }</p>
        <div class="end-stats">
          <div><span>Waves cleared</span><b>${this.wavesCleared} / ${TOTAL_WAVES}</b></div>
          <div><span>Students stopped</span><b>${this.stats.kills}</b></div>
          <div><span>Compute earned</span><b>${this.stats.earned}</b></div>
          <div><span>Integrity left</span><b>${this.integrity} / ${MAX_INTEGRITY}</b></div>
        </div>
        <div class="overlay-actions">
          <button id="btn-restart" class="primary-btn big">Play Again</button>
        </div>
      </div>`;
      document.getElementById('btn-restart')?.addEventListener('click', () => this.restart());
    }
  }

  private openHelp() {
    if (this.state !== 'playing') return;
    if (this.overlay) return;
    this.sfx.ui();
    this.showOverlay('help');
  }

  private beginDefense() {
    this.resetRun();
    this.state = 'playing';
    this.showOverlay(null);
    this.intermission = FIRST_PREP;
    this.sfx.unlock();
    this.sfx.ui();
    this.toast('Deploy defenses on the glowing plaza pads', 'info', 3400);
    this.toast('Press Space to launch Wave 1 early for bonus compute', 'info', 4200);
  }

  private restart() {
    this.sfx.unlock();
    this.resetRun();
    this.state = 'playing';
    this.showOverlay(null);
    this.intermission = FIRST_PREP;
    this.sfx.ui();
    this.toast('Deploy defenses on the glowing plaza pads', 'info', 3000);
  }

  private resetRun() {
    for (const d of this.defenses) this.defGroup.remove(d.group);
    this.defenses.length = 0;
    for (const pad of this.pads) pad.unit = null;
    for (const s of this.students) this.studentGroup.remove(s.visual.group);
    this.students.length = 0;
    for (const d of this.dying) this.dyingGroup.remove(d.visual.group);
    this.dying.length = 0;
    for (const b of this.bolts) {
      b.inUse = false;
      b.group.visible = false;
      b.target = null;
    }
    for (const p of this.particles) {
      p.active = false;
      p.mesh.visible = false;
    }
    this.compute = START_COMPUTE;
    this.integrity = MAX_INTEGRITY;
    this.wave = 0;
    this.wavesCleared = 0;
    this.waveActive = false;
    this.intermission = 0;
    this.waveTime = 0;
    this.spawnQueue = [];
    this.spawnIdx = 0;
    this.stats = { kills: 0, leaks: 0, earned: 0, spent: 0 };
    this.selected = null;
    this.placing = null;
    this.hoverPad = null;
    this.speed = 1;
    this.paused = false;
    this.ended = null;
    this.state = 'menu';
    this.simTime = 0;
    this.lastSfx = {};
    this.sfx.setHum(0);
    this.hudCache = {};
    this.panelKey = '';
    this.updateControlButtons();
    this.syncHudNow();
  }

  // -------------------------------------------------------------------------
  // Controls / keys
  // -------------------------------------------------------------------------
  private onKeyDown = (e: KeyboardEvent) => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (this.overlay) {
      if (k === 'escape' && this.overlay === 'help') this.showOverlay(null);
      else if ((k === 'enter' || k === ' ') && (this.overlay === 'start' || this.overlay === 'end')) {
        e.preventDefault();
        if (this.overlay === 'start') this.beginDefense();
        else this.restart();
      }
      return;
    }
    if (this.state !== 'playing') return;
    if (k === '1' || k === '2' || k === '3') {
      this.sfx.unlock();
      this.togglePlacing(DEFENSE_ORDER[Number(k) - 1]);
    } else if (k === 'escape') {
      if (this.placing) this.setPlacing(null);
      else this.selectUnit(null);
    } else if (k === 'p') {
      this.togglePause();
    } else if (k === 'f') {
      this.toggleSpeed();
    } else if (k === 'm') {
      this.toggleMute();
    } else if (k === 'u') {
      this.upgradeSelected();
    } else if (k === 'x' || k === 'delete' || k === 'backspace') {
      this.sellSelected();
    } else if (k === ' ') {
      e.preventDefault();
      if (!this.waveActive && this.wave < TOTAL_WAVES && this.intermission > 0) this.launchNextWave();
    }
  };

  private toggleSpeed() {
    if (this.state !== 'playing') return;
    this.speed = this.speed === 1 ? 2 : 1;
    this.sfx.ui();
    this.updateControlButtons();
  }

  private togglePause() {
    if (this.state !== 'playing') return;
    this.paused = !this.paused;
    this.sfx.ui();
    this.updateControlButtons();
  }

  private toggleMute() {
    this.sfx.setMuted(!this.sfx.muted);
    if (!this.sfx.muted) this.sfx.ui();
    this.updateControlButtons();
  }

  private updateControlButtons() {
    const sp = document.getElementById('btn-speed');
    if (sp) {
      sp.textContent = `${this.speed}×`;
      sp.classList.toggle('active', this.speed === 2);
    }
    const pa = document.getElementById('btn-pause');
    if (pa) {
      pa.textContent = this.paused ? '▶' : '❚❚';
      pa.classList.toggle('active', this.paused);
    }
    const mu = document.getElementById('btn-sound');
    if (mu) {
      mu.innerHTML = this.sfx.muted
        ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9l4 6M21 9l-4 6"/></svg>`
        : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>`;
      mu.classList.toggle('off', this.sfx.muted);
    }
  }

  // -------------------------------------------------------------------------
  // Placement / selection
  // -------------------------------------------------------------------------
  private togglePlacing(type: DefenseType) {
    if (this.state !== 'playing' || this.overlay) return;
    if (this.placing === type) {
      this.setPlacing(null);
      return;
    }
    this.setPlacing(type);
    this.selectUnit(null);
    this.sfx.select();
  }

  private setPlacing(type: DefenseType | null) {
    this.placing = type;
    if (type) this.selected = null;
    // refresh card states next HUD pass
  }

  private selectUnit(u: DefenseUnit | null) {
    this.selected = u;
    if (u) this.placing = null;
    this.panelKey = '';
  }

  private pickPad(point: THREE.Vector3): Pad | null {
    let best: Pad | null = null;
    let bestD = 1.75;
    for (const pad of this.pads) {
      const d = Math.hypot(pad.pos.x - point.x, pad.pos.z - point.z);
      if (d < bestD) {
        bestD = d;
        best = pad;
      }
    }
    return best;
  }

  private pickPadAtNdc(): Pad | null {
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, this.tmpV);
    if (!hit) return null;
    return this.pickPad(hit);
  }

  private handleClick() {
    if (this.state !== 'playing' || this.overlay) return;
    if (this.paused) return;
    // Ray-pick from the click position itself instead of the frame's hover state:
    // hoverPad is cleared while the pointer is held down, so relying on it missed
    // every real (multi-frame) click.
    const pad = this.pickPadAtNdc();
    if (this.placing) {
      if (pad) {
        if (pad.unit) {
          this.selectUnit(pad.unit);
          this.sfx.select();
        } else {
          this.tryPlace(pad, this.placing);
        }
      } else {
        this.setPlacing(null);
        this.selectUnit(null);
      }
      return;
    }
    if (pad && pad.unit) {
      this.selectUnit(pad.unit);
      this.sfx.select();
    } else {
      this.selectUnit(null);
    }
  }

  private tryPlace(pad: Pad, type: DefenseType) {
    if (pad.unit) return;
    const def = DEFENSE_DEFS[type];
    const cost = def.levels[0].cost;
    if (this.compute < cost) {
      this.sfx.deny();
      this.toast(`Not enough compute for ${def.name}`, 'warn', 1800);
      return;
    }
    this.compute -= cost;
    this.stats.spent += cost;
    const unit = new DefenseUnit(type, pad.index, pad.pos, this.tex);
    pad.unit = unit;
    this.defenses.push(unit);
    this.defGroup.add(unit.group);
    this.sfx.place();
    this.burstRing(pad.pos.x, pad.pos.z, def.accent, 1.3);
    this.burstSparks(pad.pos.x, 0.6, pad.pos.z, def.accent, 8);
    this.toast(`${def.name} deployed`, 'info', 1400);
    if (this.compute < cost) this.setPlacing(null);
    this.updateHum();
  }

  private upgradeSelected() {
    const u = this.selected;
    if (!u || this.state !== 'playing' || this.overlay) return;
    const cost = u.upgradeCost();
    if (cost === null) return;
    if (this.compute < cost) {
      this.sfx.deny();
      this.toast('Not enough compute to upgrade', 'warn', 1600);
      return;
    }
    this.compute -= cost;
    this.stats.spent += cost;
    u.setUpgradeLevel(u.level + 1);
    const def = DEFENSE_DEFS[u.type];
    this.sfx.upgrade();
    this.burstRing(u.pos.x, u.pos.z, def.accent, 1.5);
    this.burstSparks(u.pos.x, 1.0, u.pos.z, def.accent, 12, 1.2);
    this.toast(`${def.name} upgraded to Level ${u.level}`, 'good', 1600);
    this.panelKey = '';
    this.updateHum();
  }

  private sellSelected() {
    const u = this.selected;
    if (!u || this.state !== 'playing' || this.overlay) return;
    const pad = this.pads[u.padIndex];
    const refund = Math.floor(u.invested * SELL_RATE);
    this.compute += refund;
    this.stats.earned += refund;
    pad.unit = null;
    const idx = this.defenses.indexOf(u);
    if (idx >= 0) this.defenses.splice(idx, 1);
    this.defGroup.remove(u.group);
    this.burstRing(u.pos.x, u.pos.z, 0xc9d3dd, 1.2);
    this.sfx.sell();
    this.toast(`${DEFENSE_DEFS[u.type].name} sold · +${refund} compute`, 'info', 1500);
    this.selectUnit(null);
    this.updateHum();
  }

  private updateHum() {
    const count = this.defenses.filter((d) => d.type === 'firewall').length;
    this.sfx.setHum(count);
  }

  // -------------------------------------------------------------------------
  // Waves
  // -------------------------------------------------------------------------
  private launchNextWave() {
    if (this.state !== 'playing' || this.overlay || this.paused) return;
    if (this.waveActive || this.wave >= TOTAL_WAVES) return;
    const bonus = EARLY_BONUS;
    this.compute += bonus;
    this.stats.earned += bonus;
    this.toast(`Early launch bonus · +${bonus} compute`, 'good', 1600);
    this.startWave(this.wave + 1);
  }

  private startWave(n: number) {
    this.wave = n;
    this.waveTime = 0;
    this.waveActive = true;
    this.intermission = 0;
    this.spawnQueue = buildWave(n);
    this.spawnIdx = 0;
    const hasBoss = WAVE_PLAN[n - 1].some((g) => g.kind === 'professor');
    this.sfx.waveStart();
    this.toast(`Wave ${n} · ${WAVE_NAMES[n - 1]} — ${waveSummary(n)}`, hasBoss ? 'boss' : 'wave', 3600);
  }

  private endWave() {
    if (this.state !== 'playing') return;
    this.waveActive = false;
    this.wavesCleared = this.wave;
    const bonus = 45 + this.wave * 5;
    this.compute += bonus;
    this.stats.earned += bonus;
    this.sfx.waveClear();
    if (this.wave >= TOTAL_WAVES) {
      this.toast(`Wave ${this.wave} cleared · +${bonus} compute`, 'good', 2600);
      this.win();
      return;
    }
    this.intermission = INTERMISSION;
    this.toast(`Wave ${this.wave} cleared · +${bonus} compute`, 'good', 2800);
  }

  private win() {
    this.state = 'over';
    this.ended = 'won';
    this.placing = null;
    this.selected = null;
    this.sfx.win();
    this.showOverlay('end');
  }

  private lose() {
    if (this.state !== 'playing') return;
    this.state = 'over';
    this.ended = 'lost';
    this.placing = null;
    this.selected = null;
    this.sfx.lose();
    this.showOverlay('end');
  }

  // -------------------------------------------------------------------------
  // Spawning students
  // -------------------------------------------------------------------------
  private spawnStudent(kind: StudentKind, laneId: LaneId, offset: number, waveN: number) {
    const lane = LANES.find((l) => l.id === laneId) ?? LANES[0];
    const pts = buildLanePath(lane, offset);
    const segLen: number[] = [];
    const cum: number[] = [0];
    for (let i = 0; i < pts.length - 1; i++) {
      const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z);
      segLen.push(l);
      cum.push(cum[i] + l);
    }
    const total = cum[cum.length - 1];
    const base = BASE_STATS[kind];
    const hpMul = 1 + (waveN - 1) * 0.2 + Math.max(0, waveN - 6) * 0.22 + Math.max(0, waveN - 10) * 0.35;
    const spMul = 1 + (waveN - 1) * 0.012;
    const maxHp = Math.round(base.hp * hpMul);
    const reward = Math.round(base.reward * (1 + (waveN - 1) * 0.035));
    const jitter = 0.94 + Math.random() * 0.12;
    const visual = createStudentVisual(kind, this.nextSeed++);
    const yaw0 = Math.atan2(pts[1].x - pts[0].x, pts[1].z - pts[0].z);
    visual.group.position.set(pts[0].x, walkHeight(pts[0].z), pts[0].z);
    visual.group.rotation.y = yaw0;
    this.studentGroup.add(visual.group);
    if (kind === 'professor') visual.setHealth(1, true);
    const s: Student = {
      id: this.nextStudentId++,
      kind,
      visual,
      x: pts[0].x,
      z: pts[0].z,
      yaw: yaw0,
      pts,
      segLen,
      cum,
      total,
      seg: 0,
      segT: 0,
      dist: 0,
      remaining: total,
      hp: maxHp,
      maxHp,
      speed: base.speed * spMul * jitter,
      reward,
      leak: base.leak,
      radius: base.radius,
      slowFactor: 1,
      stunTimer: 0,
      walkPhase: Math.random() * 6.28,
      dead: false,
      entered: false,
    };
    // spread initial walking phase per lane so they don't march in lockstep
    s.walkPhase = (pts[0].x * 0.7 + pts[0].z * 1.3 + this.nextStudentId * 1.9) % 6.28;
    this.students.push(s);
    if (kind === 'professor') {
      this.sfx.bossSpawn();
      this.toast('The Dean of Humanities approaches', 'boss', 3400);
      this.burstRing(pts[0].x, pts[0].z, 0xff7a6b, 2.2, 16);
    }
  }

  // -------------------------------------------------------------------------
  // Combat helpers
  // -------------------------------------------------------------------------
  private canSfx(key: string, gap: number): boolean {
    const last = this.lastSfx[key] ?? -99;
    if (this.simTime - last >= gap) {
      this.lastSfx[key] = this.simTime;
      return true;
    }
    return false;
  }

  private damageStudent(s: Student, dmg: number) {
    if (s.dead || s.entered) return;
    s.hp -= dmg;
    if (s.hp <= 0) {
      this.killStudent(s);
    } else {
      s.visual.setHealth(s.hp / s.maxHp, s.kind === 'professor' || s.hp < s.maxHp);
    }
  }

  private killStudent(s: Student) {
    if (s.dead) return;
    s.dead = true;
    s.hp = 0;
    const boss = s.kind === 'professor';
    this.compute += s.reward;
    this.stats.kills++;
    this.stats.earned += s.reward;
    const y = walkHeight(s.z);
    this.burstBooks(s.x, y, s.z, boss);
    s.visual.hpBar.visible = false;
    this.studentGroup.remove(s.visual.group);
    s.visual.group.scale.setScalar(1);
    this.dyingGroup.add(s.visual.group);
    this.dying.push({ visual: s.visual, t: 0.22, dur: 0.22 });
    if (boss) {
      this.sfx.bossKill();
      this.toast(`Dean repelled! +${s.reward} compute`, 'good', 2600);
    } else if (this.canSfx('kill', 0.06)) {
      this.sfx.kill();
    }
  }

  private breach(s: Student) {
    if (s.dead || s.entered) return;
    s.entered = true;
    this.integrity = Math.max(0, this.integrity - s.leak);
    this.stats.leaks++;
    this.sfx.breach();
    const ex = WORLD.entranceX;
    const ez = WORLD.entranceZ + 0.3;
    const ey = walkHeight(s.z) + 1;
    if (s.kind === 'professor') {
      this.toast(`The Dean of Humanities walked in · −${s.leak} integrity`, 'bad', 2800);
      this.burstSparks(ex, ey, ez, 0xff6b6b, 16, 1.5);
    } else {
      this.toast(`${KIND_LABEL[s.kind]} entered the hall · −${s.leak} integrity`, 'bad', 2200);
      this.burstSparks(ex, ey, ez, 0xff6b6b, 6);
    }
    this.flashDamage();
    this.studentGroup.remove(s.visual.group);
    if (this.integrity <= 0) this.lose();
  }

  private flashDamage() {
    const el = document.getElementById('damage-flash');
    if (!el) return;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    window.clearTimeout(this.damageTimer);
    this.damageTimer = window.setTimeout(() => el.classList.remove('show'), 420);
  }

  private findTurretTarget(unit: DefenseUnit, range: number): Student | null {
    let best: Student | null = null;
    let bestRem = Infinity;
    const r2 = range * range;
    for (const s of this.students) {
      if (s.dead || s.entered) continue;
      const dx = s.x - unit.pos.x;
      const dz = s.z - unit.pos.z;
      if (dx * dx + dz * dz > r2) continue;
      if (s.remaining < bestRem) {
        bestRem = s.remaining;
        best = s;
      }
    }
    return best;
  }

  private acquireBolt(): Bolt {
    for (const b of this.bolts) {
      if (!b.inUse) return b;
    }
    const group = new THREE.Group();
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0x49d8ff, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    });
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const glow = new THREE.Mesh(this.boltGlowGeo, glowMat);
    const core = new THREE.Mesh(this.boltCoreGeo, coreMat);
    core.scale.set(1, 1, 2.2);
    group.add(glow, core);
    group.visible = false;
    this.fxGroup.add(group);
    const b: Bolt = {
      group, glowMat, inUse: false, target: null, dmg: 0, speed: 0, splash: 0, color: 0x49d8ff, life: 0,
      lastX: 0, lastY: 0, lastZ: 0,
    };
    this.bolts.push(b);
    return b;
  }

  private fireBolt(unit: DefenseUnit, target: Student, spec: DefenseLevel, accent: number) {
    // muzzle position: turret head height, barrel tips
    const yaw = unit.currentYaw;
    const fx = unit.pos.x + Math.sin(yaw) * 1.0;
    const fz = unit.pos.z + Math.cos(yaw) * 1.0;
    const fy = 1.78;
    const b = this.acquireBolt();
    b.inUse = true;
    b.group.visible = true;
    b.group.position.set(fx, fy, fz);
    b.glowMat.color.setHex(accent);
    b.target = target;
    b.dmg = spec.dmg;
    b.speed = spec.projSpeed ?? 28;
    b.splash = spec.splash ?? 0;
    b.color = accent;
    b.life = 2.2;
    b.lastX = target.x;
    b.lastY = walkHeight(target.z) + 1.0;
    b.lastZ = target.z;
    b.group.lookAt(target.x, b.lastY, target.z);
    unit.kick();
    this.burstSparks(fx, fy, fz, accent, 2, 0.7);
    if (this.canSfx('shot', 0.05)) this.sfx.shot();
  }

  private impactBolt(b: Bolt, hitTarget: boolean) {
    const x = b.group.position.x;
    const y = b.group.position.y;
    const z = b.group.position.z;
    this.burstSparks(x, y, z, b.color, b.splash > 0 ? 8 : 4, b.splash > 0 ? 1.2 : 1);
    if (this.canSfx('hit', 0.045)) this.sfx.hit();
    if (b.splash > 0) {
      const r2 = b.splash * b.splash;
      for (const s of this.students) {
        if (s.dead || s.entered) continue;
        if (hitTarget && s === b.target) continue;
        const dx = s.x - x;
        const dz = s.z - z;
        if (dx * dx + dz * dz <= r2) this.damageStudent(s, b.dmg * 0.55);
      }
    }
    b.target = null;
  }

  // -------------------------------------------------------------------------
  // Simulation step
  // -------------------------------------------------------------------------
  private step(dt: number) {
    // 1. wave scheduling
    if (this.waveActive) {
      this.waveTime += dt;
      while (this.spawnIdx < this.spawnQueue.length && this.spawnQueue[this.spawnIdx].t <= this.waveTime) {
        const e = this.spawnQueue[this.spawnIdx++];
        this.spawnStudent(e.kind, e.lane, e.offset, this.wave);
      }
    } else if (this.intermission > 0 && this.wave < TOTAL_WAVES) {
      this.intermission -= dt;
      if (this.intermission <= 0) {
        this.intermission = 0;
        this.startWave(this.wave + 1);
      }
    }

    // 2. reset slow factors
    for (const s of this.students) s.slowFactor = 1;

    // 3. firewall auras (slow + burn)
    for (const u of this.defenses) {
      if (u.type !== 'firewall') continue;
      const spec = u.spec;
      const slow = spec.slow ?? 0;
      const dps = spec.dps ?? 0;
      const r2 = spec.range * spec.range;
      let touched = false;
      for (const s of this.students) {
        if (s.dead || s.entered) continue;
        const dx = s.x - u.pos.x;
        const dz = s.z - u.pos.z;
        if (dx * dx + dz * dz > r2) continue;
        touched = true;
        const slowMult = s.kind === 'professor' ? 0.5 : 1;
        const f = 1 - slow * slowMult;
        if (f < s.slowFactor) s.slowFactor = f;
        this.damageStudent(s, dps * dt);
        if (this.state !== 'playing') return;
      }
      if (touched) {
        u.flash();
        if (this.canSfx('zap', 0.3)) this.sfx.zap();
        // occasional ember particles
        if (Math.random() < dt * 6) {
          const a = Math.random() * Math.PI * 2;
          const rr = Math.sqrt(Math.random()) * spec.range;
          this.spawnParticle('spark', u.pos.x + Math.cos(a) * rr, 0.4 + Math.random() * 0.8, u.pos.z + Math.sin(a) * rr, 0xff9a4a, 0, 1.2, 0, 0.4, 1);
        }
      }
    }

    // 4. traps
    for (const u of this.defenses) {
      if (u.type !== 'trap') continue;
      u.cooldown -= dt;
      if (u.cooldown > 0) continue;
      const spec = u.spec;
      const r2 = spec.range * spec.range;
      const hits: Student[] = [];
      for (const s of this.students) {
        if (s.dead || s.entered) continue;
        const dx = s.x - u.pos.x;
        const dz = s.z - u.pos.z;
        if (dx * dx + dz * dz <= r2) hits.push(s);
      }
      if (hits.length === 0) {
        u.cooldown = 0.12;
        continue;
      }
      u.cooldown = spec.cooldown ?? 3.4;
      u.pulse(spec.range);
      u.flash();
      this.sfx.pulse();
      for (const s of hits) {
        const stunDur = (spec.stun ?? 0) * (s.kind === 'professor' ? 0.4 : 1);
        s.stunTimer = Math.max(s.stunTimer, stunDur);
        this.damageStudent(s, spec.dmg);
        if (this.state !== 'playing') return;
      }
      if (this.canSfx('trapZap', 0.12)) this.sfx.zap();
    }

    // 5. turrets
    for (const u of this.defenses) {
      if (u.type !== 'turret') continue;
      const spec = u.spec;
      const target = this.findTurretTarget(u, spec.range);
      if (target) {
        const desired = Math.atan2(target.x - u.pos.x, target.z - u.pos.z);
        const diff = Math.atan2(Math.sin(desired - u.aimYaw), Math.cos(desired - u.aimYaw));
        u.aimYaw += diff * Math.min(1, dt * 14 + 0.25);
      }
      u.cooldown -= dt;
      if (u.cooldown <= 0 && target) {
        u.cooldown = 1 / (spec.rate ?? 1);
        const accent = u.level === 3 ? 0xffc95c : u.level === 2 ? 0x7df3ff : 0x49d8ff;
        this.fireBolt(u, target, spec, accent);
      }
      if (u.cooldown < -0.5) u.cooldown = 0;
    }

    // 6. bolts
    for (const b of this.bolts) {
      if (!b.inUse) continue;
      b.life -= dt;
      let tx: number, ty: number, tz: number;
      const t = b.target;
      let hit = false;
      if (t && !t.dead && !t.entered) {
        tx = t.x;
        tz = t.z;
        ty = walkHeight(tz) + (t.kind === 'professor' ? 1.25 : 1.05);
        b.lastX = tx; b.lastY = ty; b.lastZ = tz;
      } else {
        tx = b.lastX; ty = b.lastY; tz = b.lastZ;
        // target gone: detonate if splash, else fizzle
        if (b.splash > 0) {
          this.impactBolt(b, false);
        }
        b.inUse = false;
        b.group.visible = false;
        b.target = null;
        continue;
      }
      const px = b.group.position.x, py = b.group.position.y, pz = b.group.position.z;
      const dx = tx - px, dy = ty - py, dz = tz - pz;
      const dist = Math.hypot(dx, dy, dz);
      const travel = b.speed * dt;
      if (dist <= travel + 0.25) {
        b.group.position.set(tx, ty, tz);
        hit = true;
      } else {
        b.group.position.set(px + (dx / dist) * travel, py + (dy / dist) * travel, pz + (dz / dist) * travel);
        b.group.lookAt(tx, ty, tz);
      }
      if (hit) {
        this.impactBolt(b, true);
        if (t && !t.dead && !t.entered) this.damageStudent(t, b.dmg);
        b.inUse = false;
        b.group.visible = false;
        b.target = null;
        if (this.state !== 'playing') return;
      } else if (b.life <= 0) {
        b.inUse = false;
        b.group.visible = false;
        b.target = null;
      }
    }

    // 7. students walk
    for (const s of this.students) {
      if (s.dead || s.entered) continue;
      if (s.stunTimer > 0) {
        s.stunTimer -= dt;
        s.visual.animate(s.walkPhase, 0, dt, 0.01, false, this.simTime);
        continue;
      }
      const beforeX = s.x, beforeZ = s.z;
      const move = s.speed * s.slowFactor * dt;
      const moved = this.advanceStudent(s, move);
      const movedDist = Math.hypot(s.x - beforeX, s.z - beforeZ);
      s.walkPhase += movedDist * (s.kind === 'professor' ? 2.6 : 3.6) + 0.001;
      const v = s.visual;
      v.group.position.set(s.x, walkHeight(s.z), s.z);
      const desiredYaw = Math.atan2(s.x - beforeX, s.z - beforeZ);
      if (movedDist > 1e-4) {
        const diff = Math.atan2(Math.sin(desiredYaw - s.yaw), Math.cos(desiredYaw - s.yaw));
        s.yaw += diff * Math.min(1, dt * 9 + 0.1);
        v.group.rotation.y = s.yaw;
      }
      v.animate(s.walkPhase, 1, dt, 0, s.slowFactor < 0.995, this.simTime);
      if (moved) {
        this.breach(s);
        if (this.state !== 'playing') return;
      }
    }

    // 8. particles & cleanup
    this.updateParticles(dt);
    this.cleanupStudents();

    // 9. wave cleared?
    if (this.state === 'playing' && this.waveActive && this.spawnIdx >= this.spawnQueue.length && this.students.length === 0) {
      this.endWave();
    }
  }

  private advanceStudent(s: Student, dist: number): boolean {
    let rem = dist;
    const pts = s.pts;
    while (rem > 0) {
      if (s.seg >= pts.length - 1) return true;
      const segLen = s.segLen[s.seg];
      const avail = segLen - s.segT;
      if (rem < avail) {
        s.segT += rem;
        rem = 0;
      } else {
        rem -= avail;
        s.seg++;
        s.segT = 0;
      }
    }
    if (s.seg >= pts.length - 1) return true;
    const a = pts[s.seg];
    const b = pts[s.seg + 1];
    const t = s.segLen[s.seg] > 0 ? s.segT / s.segLen[s.seg] : 0;
    s.x = a.x + (b.x - a.x) * t;
    s.z = a.z + (b.z - a.z) * t;
    s.dist = s.cum[s.seg] + s.segT;
    s.remaining = s.total - s.dist;
    return false;
  }

  private cleanupStudents() {
    for (let i = this.students.length - 1; i >= 0; i--) {
      const s = this.students[i];
      if (s.dead || s.entered) this.students.splice(i, 1);
    }
  }

  private updateParticles(dt: number) {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy += p.grav * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.mesh.position.y < 0.06) {
        p.mesh.position.y = 0.06;
        p.vy = -p.vy * 0.3;
        p.vx *= 0.6;
        p.vz *= 0.6;
      }
      p.mesh.rotation.x += p.rx * dt;
      p.mesh.rotation.y += p.ry * dt;
      const k = p.life / p.maxLife;
      if (p.mat.transparent) p.mat.opacity = Math.min(1, k * 1.6);
      else p.mesh.scale.setScalar(Math.max(0.05, Math.min(1, k * 2.2)) * (p.mesh.geometry === this.partPaperGeo ? 1 : 1));
    }
  }

  // -------------------------------------------------------------------------
  // Per-frame visual updates
  // -------------------------------------------------------------------------
  private updateHover() {
    const active = this.state === 'playing' && !this.overlay && !this.paused && this.pointerInside && !this.pointerDown;
    if (!active) {
      this.hoverPad = null;
      return;
    }
    this.hoverPad = this.pickPadAtNdc();
  }

  private updateVisuals(dt: number) {
    const time = this.realTime;

    // defense cosmetic animation
    for (const u of this.defenses) u.update(dt, time);

    // dying students shrink & spin away
    for (let i = this.dying.length - 1; i >= 0; i--) {
      const d = this.dying[i];
      d.t -= dt;
      if (d.t <= 0) {
        this.dyingGroup.remove(d.visual.group);
        this.dying.splice(i, 1);
        continue;
      }
      const k = Math.max(0.001, d.t / d.dur);
      d.visual.group.scale.setScalar(k);
      d.visual.group.rotation.y += dt * 16;
      d.visual.group.rotation.z = (1 - k) * 0.8;
    }

    // health bars face the camera
    for (const s of this.students) {
      if (s.dead) continue;
      if (s.visual.hpBar.visible) {
        s.visual.root.getWorldQuaternion(this.tmpQ);
        this.tmpQ.invert();
        s.visual.billboard(this.tmpQ.multiply(this.camera.quaternion));
      }
    }

    // pad rings + range hint
    this.updatePadVisuals(time);
  }

  private updatePadVisuals(time: number) {
    for (const pad of this.pads) {
      let color = 0x7fd0ff;
      let opacity = 0.4 + 0.1 * Math.sin(time * 2.2 + pad.index * 1.7);
      let lift = 0;
      if (pad.unit) {
        color = 0x8090a0;
        opacity = 0.2;
        if (this.hoverPad === pad) {
          color = 0xffc46b;
          opacity = 0.8;
        }
        if (this.selected && this.selected.padIndex === pad.index) {
          color = 0xffc46b;
          opacity = 0.95;
        }
      } else if (this.placing) {
        const def = DEFENSE_DEFS[this.placing];
        color = def.accent;
        opacity = 0.6 + 0.25 * Math.sin(time * 4.2 + pad.index * 0.9);
        lift = 0.02;
        if (this.hoverPad === pad) {
          color = 0xffffff;
          opacity = 1;
          lift = 0.05;
        }
      } else if (this.hoverPad === pad) {
        color = 0xc9efff;
        opacity = 0.8;
      }
      pad.ringMat.color.setHex(color);
      pad.ringMat.opacity = opacity;
      pad.dotMat.color.setHex(color);
      pad.dotMat.opacity = opacity * 0.85;
      pad.base.position.y = lift;
    }

    // range hint
    if (this.state === 'playing' && !this.overlay) {
      if (this.placing && this.hoverPad && !this.hoverPad.unit) {
        const def = DEFENSE_DEFS[this.placing];
        const spec = def.levels[0];
        this.rangeGroup.visible = true;
        this.rangeGroup.position.set(this.hoverPad.pos.x, 0.1, this.hoverPad.pos.z);
        this.rangeGroup.scale.setScalar(spec.range);
        this.rangeRingMat.color.setHex(def.accent);
        this.rangeFillMat.color.setHex(def.accent);
        this.rangeRingMat.opacity = 0.75;
        this.rangeFillMat.opacity = 0.07;
      } else if (this.selected) {
        const def = DEFENSE_DEFS[this.selected.type];
        const spec = this.selected.spec;
        this.rangeGroup.visible = true;
        this.rangeGroup.position.set(this.selected.pos.x, 0.1, this.selected.pos.z);
        this.rangeGroup.scale.setScalar(spec.range);
        this.rangeRingMat.color.setHex(def.accent);
        this.rangeFillMat.color.setHex(def.accent);
        this.rangeRingMat.opacity = 0.8;
        this.rangeFillMat.opacity = 0.07;
      } else {
        this.rangeGroup.visible = false;
      }
    } else {
      this.rangeGroup.visible = false;
    }
  }

  // -------------------------------------------------------------------------
  // HUD
  // -------------------------------------------------------------------------
  private setText(id: string, text: string) {
    if (this.hudCache[id] === text) return;
    this.hudCache[id] = text;
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  private syncHudNow() {
    // force refresh of cached values after a reset
    this.lastComputeShown = -1;
    this.panelKey = '';
  }

  private updateHud() {
    const alive = this.students.length;
    const pending = this.waveActive ? this.spawnQueue.length - this.spawnIdx : 0;

    // wave label
    const waveLabel = this.wave <= 0 ? 'PREP' : `WAVE ${String(Math.min(this.wave, TOTAL_WAVES)).padStart(2, '0')} / ${TOTAL_WAVES}`;
    this.setText('wave-label', waveLabel);

    let sub: string;
    if (this.waveActive) {
      const parts: string[] = [];
      parts.push(`${alive} on the plaza`);
      if (pending > 0) parts.push(`${pending} incoming`);
      sub = `Wave ${this.wave} · ${WAVE_NAMES[this.wave - 1]} — ${parts.join(' · ')}`;
    } else if (this.wave >= TOTAL_WAVES && this.wavesCleared >= TOTAL_WAVES) {
      sub = 'All waves cleared';
    } else if (this.intermission > 0) {
      sub = `Next wave in ${Math.ceil(this.intermission)}s`;
    } else {
      sub = 'Prepare your defenses';
    }
    this.setText('wave-sub', sub);

    // integrity
    this.setText('integrity-val', `${this.integrity} / ${MAX_INTEGRITY}`);
    const frac = Math.max(0, Math.min(1, this.integrity / MAX_INTEGRITY));
    const fill = document.getElementById('integrity-fill');
    if (fill) {
      const w = `${(frac * 100).toFixed(1)}%`;
      if (this.hudCache['integrity-w'] !== w) {
        this.hudCache['integrity-w'] = w;
        fill.style.width = w;
      }
    }
    const stat = document.getElementById('stat-integrity');
    if (stat) {
      const cls = frac > 0.55 ? 'ok' : frac > 0.28 ? 'warn' : 'danger';
      if (this.hudCache['integrity-cls'] !== cls) {
        this.hudCache['integrity-cls'] = cls;
        stat.classList.remove('ok', 'warn', 'danger');
        stat.classList.add(cls);
      }
    }

    // compute
    const compStr = String(Math.floor(this.compute));
    if (this.hudCache['compute-val'] !== compStr) {
      this.setText('compute-val', compStr);
      if (this.lastComputeShown !== -1 && this.lastComputeShown !== this.compute) {
        const pill = document.getElementById('compute-pill');
        if (pill) {
          pill.classList.remove('bump');
          void pill.offsetWidth;
          pill.classList.add('bump');
        }
      }
      this.lastComputeShown = this.compute;
    }

    // cards
    for (const btn of this.cardEls) {
      const type = btn.dataset.type as DefenseType;
      const cost = DEFENSE_DEFS[type].levels[0].cost;
      const active = this.placing === type;
      const afford = this.compute >= cost;
      const key = `${active}_${afford}`;
      if (btn.dataset.state !== key) {
        btn.dataset.state = key;
        btn.classList.toggle('active', active);
        btn.classList.toggle('unaffordable', !afford && !active);
      }
    }

    // start wave button
    const startBtn = document.getElementById('btn-start-wave');
    const ctaText = document.getElementById('wave-cta-text');
    if (startBtn && ctaText) {
      const canLaunch = this.state === 'playing' && !this.waveActive && this.wave < TOTAL_WAVES;
      const show = canLaunch && !this.overlay;
      if (this.hudCache['cta-show'] !== String(show)) {
        this.hudCache['cta-show'] = String(show);
        startBtn.classList.toggle('hidden', !show);
        ctaText.classList.toggle('hidden', !show);
      }
      if (show) {
        const next = this.wave + 1;
        this.setText('btn-start-wave', `Launch Wave ${next} · +${EARLY_BONUS}`);
        const prep = this.wave === 0 ? 'Deploy your defenses, then launch when ready' : `Next wave: ${waveSummary(next)}`;
        this.setText('wave-cta-text', prep);
      }
    }

    // pause banner
    const pauseBanner = document.getElementById('pause-banner');
    if (pauseBanner) {
      const showPause = this.paused && this.state === 'playing' && !this.overlay;
      if (this.hudCache['pause-show'] !== String(showPause)) {
        this.hudCache['pause-show'] = String(showPause);
        pauseBanner.classList.toggle('hidden', !showPause);
      }
    }

    // placement hint
    const hintEl = document.getElementById('hint');
    if (hintEl) {
      let hint: string;
      if (this.placing) {
        const def = DEFENSE_DEFS[this.placing];
        hint = `${def.name} selected — click a glowing pad to deploy (Esc to cancel)`;
      } else if (this.selected) {
        const def = DEFENSE_DEFS[this.selected.type];
        hint = `${def.name} · Level ${this.selected.level} — U to upgrade, X to sell, Esc to deselect`;
      } else {
        hint = 'Select a defense below, then click a glowing plaza pad to deploy it';
      }
      this.setText('hint', hint);
    }

    // unit panel
    this.updateUnitPanel();
  }

  private updateUnitPanel() {
    const panel = document.getElementById('unit-panel');
    if (!panel) return;
    const u = this.selected;
    const cta = document.getElementById('wave-cta');
    if (cta) cta.classList.toggle('hidden', !!u);
    if (!u) {
      if (this.panelKey !== '') {
        this.panelKey = '';
        panel.classList.add('hidden');
        panel.innerHTML = '';
      }
      return;
    }
    const def = DEFENSE_DEFS[u.type];
    const cur = u.spec;
    const nextCost = u.upgradeCost();
    const canUpgrade = nextCost !== null && this.compute >= nextCost;
    const key = `${u.padIndex}_${u.type}_${u.level}_${canUpgrade}_${Math.floor(u.invested)}_${nextCost}`;
    if (key === this.panelKey) return;
    this.panelKey = key;
    panel.classList.remove('hidden');
    const dots = Array.from({ length: u.maxLevel }, (_, i) =>
      `<i class="${i < u.level ? 'on' : ''}"></i>`).join('');
    const next = nextCost !== null ? def.levels[u.level] : null;
    const refund = Math.floor(u.invested * SELL_RATE);
    panel.innerHTML = `<div class="unit-head">
        <span class="unit-icon" style="color:${def.accentCss}">${ICONS[u.type]}</span>
        <div class="unit-title">
          <div class="unit-name">${def.name}</div>
          <div class="unit-level"><span>Level ${u.level}</span><span class="lvl-dots">${dots}</span></div>
        </div>
        <button class="unit-close" data-action="close" title="Deselect (Esc)">×</button>
      </div>
      <div class="unit-stats">${unitStatHtml(u)}</div>
      <div class="unit-actions">
        ${
          next !== null
            ? `<button class="upgrade-btn ${canUpgrade ? '' : 'cant'}" data-action="upgrade" ${canUpgrade ? '' : 'disabled'}>
                <span>Upgrade · ${nextCost}</span><small>${upgradeDelta(cur, next, u.type)}</small>
              </button>`
            : `<button class="upgrade-btn maxed" disabled><span>Max Level</span><small>Fully upgraded</small></button>`
        }
        <button class="sell-btn" data-action="sell"><span>Sell · +${refund}</span><small>70% refund</small></button>
      </div>`;
  }

  private toast(text: string, kind: 'info' | 'good' | 'warn' | 'bad' | 'wave' | 'boss' = 'info', ms = 2400) {
    const host = document.getElementById('toasts');
    if (!host) return;
    const el = document.createElement('div');
    el.className = `toast toast-${kind}`;
    el.textContent = text;
    host.appendChild(el);
    while (host.children.length > 4) host.removeChild(host.firstElementChild!);
    window.setTimeout(() => {
      el.classList.add('out');
      window.setTimeout(() => el.remove(), 320);
    }, ms);
  }

  // -------------------------------------------------------------------------
  // Public API called by main loop
  // -------------------------------------------------------------------------
  update(dt: number) {
    this.realTime += dt;
    if (this.state === 'playing' && !this.paused && !this.overlay) {
      let rem = Math.min(dt, 0.1) * this.speed;
      let guard = 0;
      while (rem > 1e-4 && guard++ < 8) {
        const step = Math.min(rem, 1 / 30);
        this.step(step);
        this.simTime += step;
        rem -= step;
        if (this.state !== 'playing') break;
      }
    }
    this.updateHover();
    this.updateVisuals(dt);
    this.updateHud();
  }
}
