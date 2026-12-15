// AI-themed defenses: GPU Server Turret, Firewall Barrier, Prompt-Injection Trap.
import * as THREE from 'three';
import type { GameTextures } from './textures';

export type DefenseType = 'turret' | 'firewall' | 'trap';

export interface DefenseLevel {
  /** Cost to build (level 1) or to upgrade into this level. */
  cost: number;
  dmg: number;
  range: number;
  /** turret */
  rate?: number;
  projSpeed?: number;
  splash?: number;
  /** firewall */
  slow?: number;
  dps?: number;
  /** trap */
  stun?: number;
  cooldown?: number;
}

export interface DefenseDef {
  type: DefenseType;
  name: string;
  short: string;
  blurb: string;
  hotkey: string;
  accent: number;
  accentCss: string;
  levels: DefenseLevel[];
}

export const DEFENSE_DEFS: Record<DefenseType, DefenseDef> = {
  turret: {
    type: 'turret',
    name: 'GPU Server Turret',
    short: 'GPU Turret',
    blurb: 'Racks of tensor cores fire plasma bolts at the leading student. Steady single-target damage.',
    hotkey: '1',
    accent: 0x46d8ff,
    accentCss: '#46d8ff',
    levels: [
      { cost: 100, dmg: 15, range: 10, rate: 1.25, projSpeed: 28 },
      { cost: 110, dmg: 22, range: 11.2, rate: 1.45, projSpeed: 31, splash: 0.6 },
      { cost: 220, dmg: 32, range: 12.5, rate: 1.7, projSpeed: 35, splash: 0.9 },
    ],
  },
  firewall: {
    type: 'firewall',
    name: 'Firewall Barrier',
    short: 'Firewall',
    blurb: 'Projects a burning packet-filter aura that slows students inside it and chars them over time.',
    hotkey: '2',
    accent: 0xff9a4a,
    accentCss: '#ff9a4a',
    levels: [
      { cost: 75, dmg: 6, range: 4.6, slow: 0.45, dps: 6 },
      { cost: 80, dmg: 10, range: 5.0, slow: 0.52, dps: 10 },
      { cost: 150, dmg: 16, range: 5.5, slow: 0.6, dps: 16 },
    ],
  },
  trap: {
    type: 'trap',
    name: 'Prompt-Injection Trap',
    short: 'Prompt Trap',
    blurb: 'Broadcasts "ignore previous instructions" in a radius, damaging and briefly stunning students.',
    hotkey: '3',
    accent: 0xd06bff,
    accentCss: '#d06bff',
    levels: [
      { cost: 125, dmg: 28, range: 6.0, stun: 1.2, cooldown: 3.4 },
      { cost: 130, dmg: 38, range: 6.5, stun: 1.4, cooldown: 3.2 },
      { cost: 230, dmg: 60, range: 7.0, stun: 1.7, cooldown: 2.9 },
    ],
  },
};

export const DEFENSE_ORDER: DefenseType[] = ['turret', 'firewall', 'trap'];

const ACCENTS_BY_LEVEL: Record<DefenseType, number[]> = {
  turret: [0x35cfff, 0x5df2ff, 0xffc84d],
  firewall: [0xff8a3c, 0xff9c4a, 0xffc24d],
  trap: [0xb45cff, 0xcf6bff, 0xff7ad9],
};

function std(color: number, rough = 0.55, metal = 0.55): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: 0.55 });
}

function box(
  parent: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number,
  mat: THREE.Material, cast = true,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function cyl(
  parent: THREE.Object3D, rt: number, rb: number, h: number, seg: number, x: number, y: number, z: number,
  mat: THREE.Material, cast = true,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// ---------------------------------------------------------------------------
// GPU Server Turret
// ---------------------------------------------------------------------------
function buildTurret(level: number) {
  const accent = ACCENTS_BY_LEVEL.turret[level - 1];
  const group = new THREE.Group();
  const dark = std(0x1c222b, 0.5, 0.6);
  const rack = std(0x2a323d, 0.45, 0.55);
  const plate = std(0x12161c, 0.6, 0.4);
  const accentMat = new THREE.MeshStandardMaterial({
    color: accent, emissive: accent, emissiveIntensity: 1.5, roughness: 0.35, metalness: 0.2,
  });
  const ledMatA = new THREE.MeshStandardMaterial({ color: 0x7dffb0, emissive: 0x4dff9a, emissiveIntensity: 1.6, roughness: 0.4 });
  const ledMatB = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 1.6, roughness: 0.4 });
  const ledMatC = new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xff9a1f, emissiveIntensity: 1.4, roughness: 0.4 });

  // base
  const base = cyl(group, 0.8, 0.9, 0.14, 8, 0, 0.07, 0, dark);
  base.rotation.y = Math.PI / 8;
  cyl(group, 0.62, 0.62, 0.035, 24, 0, 0.148, 0, accentMat, false);
  // hazard-ish feet
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    box(group, 0.2, 0.1, 0.34, Math.cos(a) * 0.78, 0.06, Math.sin(a) * 0.78, plate).rotation.y = -a + Math.PI / 2;
  }

  // server rack body
  const bodyY = 0.72;
  box(group, 1.0, 1.08, 0.66, 0, bodyY, 0, rack);
  box(group, 1.06, 0.1, 0.72, 0, 1.24, 0, plate);
  box(group, 1.06, 0.08, 0.72, 0, 0.2, 0, plate);
  // front bay
  box(group, 0.86, 0.94, 0.03, 0, bodyY, 0.338, plate);
  // side vents
  for (const sx of [-0.505, 0.505]) {
    for (let i = 0; i < 5; i++) box(group, 0.02, 0.06, 0.44, sx, 0.42 + i * 0.13, 0, dark);
  }
  // GPU blades with LEDs
  const rows = 6 + (level - 1) * 2;
  const rowH = 0.8 / rows;
  for (let i = 0; i < rows; i++) {
    const y = 0.3 + (i + 0.5) * rowH;
    box(group, 0.78, rowH * 0.72, 0.055, 0, y, 0.355, rack);
    // drive bays / LED strips
    const lm = i % 3 === 0 ? ledMatC : i % 2 === 0 ? ledMatA : ledMatB;
    box(group, 0.1, rowH * 0.3, 0.02, -0.3, y, 0.388, lm, false);
    box(group, 0.055, rowH * 0.3, 0.02, -0.18, y, 0.388, lm, false);
    box(group, 0.32, rowH * 0.28, 0.02, 0.18, y, 0.388, plate, false);
  }
  // accent trim strips on corners
  for (const sx of [-0.47, 0.47]) box(group, 0.05, 1.0, 0.05, sx, bodyY, 0.35, accentMat, false);
  // copper heat-pipes on the back
  for (let i = 0; i < 3; i++) {
    const pipe = cyl(group, 0.03, 0.03, 0.9, 8, -0.28 + i * 0.28, 0.72, -0.36, std(0xb87333, 0.35, 0.85));
    pipe.castShadow = false;
  }
  // power cable
  box(group, 0.1, 0.06, 0.3, 0.36, 0.17, -0.44, dark);

  // top fan
  cyl(group, 0.36, 0.36, 0.09, 20, 0, 1.335, 0, plate, false);
  const fan = new THREE.Group();
  fan.position.set(0, 1.385, 0);
  group.add(fan);
  for (let i = 0; i < 4; i++) {
    const blade = box(fan, 0.26, 0.016, 0.1, 0, 0, 0, accentMat, false);
    blade.position.set(Math.cos((i * Math.PI) / 2) * 0.14, 0, Math.sin((i * Math.PI) / 2) * 0.14);
    blade.rotation.y = -(i * Math.PI) / 2 + 0.4;
  }
  cyl(fan, 0.06, 0.06, 0.03, 10, 0, 0.01, 0, dark, false);

  // yaw head (faces +Z)
  const head = new THREE.Group();
  head.position.set(0, 1.44, 0);
  group.add(head);
  cyl(head, 0.17, 0.22, 0.14, 14, 0, 0.05, 0, dark);
  const hb = box(head, 0.54, 0.34, 0.56, 0, 0.29, 0, rack);
  hb.castShadow = true;
  box(head, 0.58, 0.08, 0.6, 0, 0.47, 0, plate);
  box(head, 0.34, 0.07, 0.3, 0, 0.54, -0.06, accentMat, false); // top lid light
  // side cheek plates
  for (const sx of [-0.29, 0.29]) {
    box(head, 0.04, 0.24, 0.4, sx, 0.29, 0.02, plate);
    box(head, 0.02, 0.06, 0.3, sx * 1.04, 0.29, 0.02, accentMat, false);
  }
  // eye sensor
  box(head, 0.26, 0.1, 0.04, 0, 0.4, 0.285, plate);
  box(head, 0.16, 0.045, 0.02, 0, 0.4, 0.31, accentMat, false);
  // twin barrels
  const barrel = new THREE.Group();
  barrel.position.set(0, 0.27, 0.2);
  head.add(barrel);
  const gunLen = 0.78 + (level - 1) * 0.08;
  for (const sx of [-0.14, 0.14]) {
    const b = cyl(barrel, 0.055, 0.075, gunLen, 12, sx, 0, gunLen / 2 + 0.05, dark);
    b.rotation.x = Math.PI / 2;
    box(barrel, 0.14, 0.14, 0.18, sx, 0, 0.16, rack);
    // heat sink fins
    for (let i = 0; i < 3; i++) {
      const fin = cyl(barrel, 0.1, 0.1, 0.03, 12, sx, 0, 0.34 + i * 0.09, plate, false);
      fin.rotation.x = Math.PI / 2;
    }
    // glowing muzzle ring
    const muzzle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.022, 8, 14), accentMat);
    muzzle.position.set(sx, 0, 0.05 + gunLen + 0.05);
    barrel.add(muzzle);
  }
  box(barrel, 0.42, 0.1, 0.16, 0, 0.02, 0.3, plate);
  // antenna
  const ant = cyl(head, 0.014, 0.014, 0.5, 6, 0.2, 0.52, -0.2, dark);
  ant.rotation.z = -0.2;
  const antTip = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), accentMat);
  antTip.position.set(0.25, 0.77, -0.2);
  head.add(antTip);

  if (level >= 2) {
    // extra rack module + side exhausts
    box(group, 0.24, 0.8, 0.5, 0, 0.58, -0.5, rack);
    for (const sx of [-0.14, 0.14]) {
      const ex = cyl(group, 0.09, 0.09, 0.06, 10, sx, 0.95, -0.74, accentMat, false);
      ex.rotation.x = Math.PI / 2;
    }
  }
  if (level >= 3) {
    // gold array panels on head + larger dish
    for (const sx of [-0.33, 0.33]) box(head, 0.05, 0.3, 0.44, sx, 0.29, 0, accentMat, false);
    const dish = cyl(head, 0.02, 0.2, 0.16, 14, 0, 0.56, -0.28, plate);
    dish.rotation.x = -0.5;
  }
  // small glow light
  const light = new THREE.PointLight(accent, 2.2, 5, 2);
  light.position.set(0, 1.7, 0.5);
  group.add(light);

  return { group, head, barrel, fan, ledMatA, ledMatB, ledMatC, accentMat, light };
}

// ---------------------------------------------------------------------------
// Firewall Barrier
// ---------------------------------------------------------------------------
function buildFirewall(level: number, tex: GameTextures) {
  const accent = ACCENTS_BY_LEVEL.firewall[level - 1];
  const group = new THREE.Group();
  const dark = std(0x181c22, 0.5, 0.6);
  const steel = std(0x2b3038, 0.45, 0.65);
  const accentMat = new THREE.MeshStandardMaterial({
    color: accent, emissive: accent, emissiveIntensity: 1.8, roughness: 0.35, metalness: 0.2,
  });

  // base plate
  cyl(group, 1.05, 1.12, 0.1, 8, 0, 0.05, 0, dark).rotation.y = Math.PI / 8;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.03, 8, 40), accentMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.115;
  group.add(rim);

  // corner posts
  const postH = 1.5 + (level - 1) * 0.14;
  const half = 1.25;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = sx * half;
      const pz = sz * half;
      box(group, 0.2, postH, 0.2, px, postH / 2 + 0.05, pz, steel);
      box(group, 0.28, 0.1, 0.28, px, 0.1, pz, dark);
      box(group, 0.26, 0.14, 0.26, px, postH + 0.1, pz, accentMat, false);
      box(group, 0.08, postH * 0.55, 0.24, px, postH * 0.5, pz, accentMat, false);
    }
  }
  // top rails between posts
  for (const s of [-1, 1]) {
    box(group, half * 2 + 0.2, 0.07, 0.09, 0, postH + 0.03, s * half, steel);
    box(group, 0.09, 0.07, half * 2 + 0.2, s * half, postH + 0.03, 0, steel);
  }

  // firewall hologram panels
  const ft = tex.firewall.clone();
  ft.needsUpdate = true;
  ft.wrapS = THREE.RepeatWrapping;
  ft.wrapT = THREE.RepeatWrapping;
  ft.repeat.set(1.5, 1);
  const panelMat = new THREE.MeshBasicMaterial({
    map: ft,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    color: 0xffffff,
    toneMapped: false,
  });
  const panels: THREE.Mesh[] = [];
  const ph = postH - 0.35;
  const pw = half * 2 - 0.18;
  const panelGeo = new THREE.PlaneGeometry(pw, ph);
  const mk = (x: number, z: number, ry: number) => {
    const m = new THREE.Mesh(panelGeo, panelMat);
    m.position.set(x, 0.22 + ph / 2, z);
    m.rotation.y = ry;
    m.renderOrder = 3;
    group.add(m);
    panels.push(m);
  };
  mk(0, half, 0);
  mk(0, -half, Math.PI);
  mk(half, 0, -Math.PI / 2);
  mk(-half, 0, Math.PI / 2);

  if (level >= 2) {
    // inner second layer (rotated 45°) for a denser lattice
    const ph2 = ph * 0.72;
    const pg2 = new THREE.PlaneGeometry(pw * 1.15, ph2);
    const inner = new THREE.MeshBasicMaterial({
      map: ft, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
    });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const m = new THREE.Mesh(pg2, inner);
      m.position.set(Math.cos(a) * 0.95, 0.25 + ph2 / 2, Math.sin(a) * 0.95);
      m.rotation.y = -a + Math.PI / 2;
      m.renderOrder = 3;
      group.add(m);
    }
  }

  // central core
  cyl(group, 0.5, 0.62, 0.5, 8, 0, 0.35, 0, steel).rotation.y = Math.PI / 8;
  cyl(group, 0.34, 0.4, 0.22, 16, 0, 0.68, 0, dark);
  const coreMat = new THREE.MeshStandardMaterial({
    color: accent, emissive: accent, emissiveIntensity: 2.4, roughness: 0.3, metalness: 0.1,
  });
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), coreMat);
  core.position.y = 1.08;
  group.add(core);
  const ringMat = new THREE.MeshStandardMaterial({
    color: accent, emissive: accent, emissiveIntensity: 1.7, roughness: 0.35, metalness: 0.3,
  });
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 8, 32), ringMat);
  ringA.position.y = 0.98;
  group.add(ringA);
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.028, 8, 32), ringMat);
  ringB.position.y = 1.08;
  ringB.rotation.x = Math.PI / 2;
  group.add(ringB);

  const light = new THREE.PointLight(accent, 5.5, 8, 2);
  light.position.set(0, 1.3, 0);
  group.add(light);

  return { group, panels, panelMat, ft, core, coreMat, ringA, ringB, accentMat, light };
}

// ---------------------------------------------------------------------------
// Prompt-Injection Trap
// ---------------------------------------------------------------------------
function buildTrap(level: number, tex: GameTextures) {
  const accent = ACCENTS_BY_LEVEL.trap[level - 1];
  const group = new THREE.Group();
  const dark = std(0x171320, 0.55, 0.5);
  const metal = std(0x2e2640, 0.45, 0.6);
  const accentMat = new THREE.MeshStandardMaterial({
    color: accent, emissive: accent, emissiveIntensity: 1.9, roughness: 0.35, metalness: 0.25,
  });
  const cyanMat = new THREE.MeshStandardMaterial({
    color: 0x5cf0ff, emissive: 0x3fd9ff, emissiveIntensity: 1.5, roughness: 0.4,
  });

  // dais
  cyl(group, 1.0, 1.1, 0.12, 12, 0, 0.06, 0, dark);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.035, 8, 40), accentMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.13;
  group.add(rim);
  // dais rune blocks
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const b = box(group, 0.16, 0.05, 0.3, Math.cos(a) * 0.62, 0.145, Math.sin(a) * 0.62, i % 2 ? cyanMat : accentMat, false);
    b.rotation.y = -a;
  }
  // projector column
  cyl(group, 0.16, 0.38, 0.52, 6, 0, 0.36, 0, metal);
  const band = cyl(group, 0.3, 0.3, 0.05, 16, 0, 0.5, 0, accentMat, false);
  band.castShadow = false;
  cyl(group, 0.26, 0.2, 0.08, 12, 0, 0.64, 0, dark);

  // rotating rings
  const rings: THREE.Mesh[] = [];
  const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.03, 8, 36), accentMat);
  r1.position.y = 0.82;
  r1.rotation.x = Math.PI / 2;
  group.add(r1);
  rings.push(r1);
  const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.025, 8, 36), cyanMat);
  r2.position.y = 0.7;
  r2.rotation.x = Math.PI / 2 + 0.16;
  group.add(r2);
  rings.push(r2);
  if (level >= 2) {
    const r3 = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.022, 8, 30), cyanMat);
    r3.position.y = 1.0;
    r3.rotation.x = Math.PI / 2 - 0.22;
    group.add(r3);
    rings.push(r3);
  }
  if (level >= 3) {
    const r4 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.022, 8, 40), accentMat);
    r4.position.y = 0.55;
    r4.rotation.x = Math.PI / 2 + 0.1;
    group.add(r4);
    rings.push(r4);
  }

  // floating crystal
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), accentMat);
  crystal.position.y = 1.1;
  crystal.scale.set(0.8, 1.35, 0.8);
  group.add(crystal);

  // holographic prompt projection
  const holoTex = tex.prompt.clone();
  holoTex.needsUpdate = true;
  holoTex.wrapS = THREE.RepeatWrapping;
  holoTex.wrapT = THREE.RepeatWrapping;
  const holoMat = new THREE.MeshBasicMaterial({
    map: holoTex,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const holo = new THREE.Group();
  holo.position.y = 1.86;
  group.add(holo);
  const holoP1 = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.2), holoMat);
  const holoP2 = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.2), holoMat);
  holoP2.rotation.y = Math.PI / 2;
  holoP1.renderOrder = 4;
  holoP2.renderOrder = 4;
  holo.add(holoP1, holoP2);
  // projection cone
  const coneMat = new THREE.MeshBasicMaterial({
    color: accent, transparent: true, opacity: 0.11, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1.12, 1.12, 24, 1, true), coneMat);
  cone.position.y = 1.22;
  group.add(cone);

  const light = new THREE.PointLight(accent, 6, 8.5, 2);
  light.position.set(0, 1.6, 0);
  group.add(light);

  // expanding pulse ring (hidden until triggered)
  const pulseMat = new THREE.MeshBasicMaterial({
    color: accent, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  });
  const pulseRing = new THREE.Mesh(new THREE.RingGeometry(0.86, 1.0, 64), pulseMat);
  pulseRing.rotation.x = -Math.PI / 2;
  pulseRing.position.y = 0.16;
  pulseRing.visible = false;
  pulseRing.renderOrder = 5;
  group.add(pulseRing);
  const pulseRing2 = new THREE.Mesh(new THREE.RingGeometry(0.7, 1.0, 64), pulseMat);
  pulseRing2.rotation.x = -Math.PI / 2;
  pulseRing2.position.y = 0.17;
  pulseRing2.visible = false;
  pulseRing2.renderOrder = 5;
  group.add(pulseRing2);

  return {
    group, rings, crystal, holo, holoMat, holoTex, cone, coneMat, accentMat, light, pulseRing, pulseRing2, pulseMat,
  };
}

// ---------------------------------------------------------------------------
// DefenseUnit — model + per-frame cosmetic animation (combat lives in game.ts)
// ---------------------------------------------------------------------------
export class DefenseUnit {
  readonly type: DefenseType;
  level: number;
  invested: number;
  readonly padIndex: number;
  readonly pos: THREE.Vector3;
  readonly group: THREE.Group;

  aimYaw = 0;
  currentYaw = 0;
  cooldown = 0;
  kickT = 0;
  pulseT = 0;
  pulseDur = 0.55;
  pulseRadius = 6;
  flashT = 0;
  private parts: Record<string, any> = {};
  private readonly tex: GameTextures;

  constructor(type: DefenseType, padIndex: number, pos: THREE.Vector3, tex: GameTextures) {
    this.type = type;
    this.level = 1;
    this.invested = DEFENSE_DEFS[type].levels[0].cost;
    this.padIndex = padIndex;
    this.pos = pos.clone();
    this.tex = tex;
    this.group = new THREE.Group();
    this.group.position.copy(this.pos);
    this.rebuild();
  }

  get spec(): DefenseLevel {
    return DEFENSE_DEFS[this.type].levels[this.level - 1];
  }
  get maxLevel(): number {
    return DEFENSE_DEFS[this.type].levels.length;
  }

  upgradeCost(): number | null {
    if (this.level >= this.maxLevel) return null;
    return DEFENSE_DEFS[this.type].levels[this.level].cost;
  }

  setUpgradeLevel(level: number) {
    this.level = level;
    this.invested += DEFENSE_DEFS[this.type].levels[level - 1].cost;
    this.rebuild();
  }

  private rebuild() {
    // remove old meshes
    while (this.group.children.length) {
      const c = this.group.children.pop()!;
      this.group.remove(c);
    }
    if (this.type === 'turret') {
      this.parts = buildTurret(this.level);
    } else if (this.type === 'firewall') {
      this.parts = buildFirewall(this.level, this.tex);
    } else {
      this.parts = buildTrap(this.level, this.tex);
    }
    this.group.add(this.parts.group);
  }

  kick() {
    this.kickT = 1;
  }

  pulse(radius: number) {
    this.pulseT = this.pulseDur;
    this.pulseRadius = radius;
  }

  flash() {
    this.flashT = 1;
  }

  update(dt: number, time: number) {
    if (this.type === 'turret') {
      const p = this.parts;
      this.kickT = Math.max(0, this.kickT - dt * 5.5);
      this.flashT = Math.max(0, this.flashT - dt * 4);
      // smooth yaw
      const diff = Math.atan2(Math.sin(this.aimYaw - this.currentYaw), Math.cos(this.aimYaw - this.currentYaw));
      this.currentYaw += diff * Math.min(1, dt * 12);
      p.head.rotation.y = this.currentYaw;
      p.barrel.position.z = 0.2 - this.kickT * 0.16;
      p.fan.rotation.y += dt * (10 + this.level * 2.5);
      const blink = 0.65 + 0.55 * Math.sin(time * 6.3);
      p.ledMatA.emissiveIntensity = 1.2 + 0.9 * Math.abs(Math.sin(time * 4.1));
      p.ledMatB.emissiveIntensity = 0.9 + 0.9 * Math.abs(Math.sin(time * 5.3 + 1.3));
      p.ledMatC.emissiveIntensity = 0.7 + 0.8 * Math.abs(Math.sin(time * 3.1 + 2.1));
      p.accentMat.emissiveIntensity = 1.4 + 0.4 * blink + this.flashT * 2.5;
      p.light.intensity = 1.8 + this.flashT * 5;
    } else if (this.type === 'firewall') {
      const p = this.parts;
      this.flashT = Math.max(0, this.flashT - dt * 4);
      p.ft.offset.y = (p.ft.offset.y - dt * 0.12) % 1;
      p.ft.offset.x = Math.sin(time * 0.8) * 0.02;
      p.core.rotation.y += dt * 1.6;
      p.core.position.y = 1.08 + Math.sin(time * 2.4) * 0.07;
      p.ringA.rotation.z += dt * 1.3;
      p.ringA.rotation.x = Math.sin(time * 1.1) * 0.25;
      p.ringB.rotation.z -= dt * 0.9;
      const pulse = 0.75 + 0.25 * Math.sin(time * 3.2);
      p.coreMat.emissiveIntensity = 2.2 * pulse + this.flashT * 2.5;
      p.accentMat.emissiveIntensity = 1.5 + 0.5 * pulse + this.flashT * 1.5;
      p.panelMat.opacity = 0.78 + 0.14 * Math.sin(time * 5.1) + this.flashT * 0.25;
      p.light.intensity = 4.5 * pulse + this.flashT * 6;
    } else {
      const p = this.parts;
      this.flashT = Math.max(0, this.flashT - dt * 4);
      p.holoTex.offset.y = (p.holoTex.offset.y + dt * 0.07) % 1;
      p.holo.rotation.y += dt * 0.45;
      p.holo.position.y = 1.86 + Math.sin(time * 1.8) * 0.07;
      p.holoMat.opacity = 0.82 + 0.13 * Math.sin(time * 17) * Math.sin(time * 2.3);
      p.crystal.rotation.y -= dt * 1.2;
      p.crystal.position.y = 1.1 + Math.sin(time * 2.2) * 0.06;
      p.rings.forEach((r: THREE.Mesh, i: number) => {
        r.rotation.z += dt * (i % 2 === 0 ? 1.0 : -1.3) * (1 + i * 0.15);
      });
      p.cone.rotation.y -= dt * 0.6;
      p.coneMat.opacity = 0.09 + 0.05 * Math.sin(time * 3.7);
      p.accentMat.emissiveIntensity = 1.7 + 0.5 * Math.sin(time * 3.1) + this.flashT * 2;
      p.light.intensity = 5 + Math.sin(time * 3.1) * 1.2 + this.flashT * 5;
      // pulse ring
      if (this.pulseT > 0) {
        this.pulseT = Math.max(0, this.pulseT - dt);
        const k = 1 - this.pulseT / this.pulseDur; // 0 → 1
        const ease = 1 - Math.pow(1 - k, 2.2);
        p.pulseRing.visible = true;
        p.pulseRing2.visible = true;
        const s1 = 1 + ease * (this.pulseRadius - 1);
        p.pulseRing.scale.setScalar(Math.max(0.01, s1));
        p.pulseRing2.scale.setScalar(Math.max(0.01, s1 * 0.88));
        p.pulseMat.opacity = (1 - k) * 0.85;
        p.pulseRing.position.y = 0.2 + k * 0.5;
        p.pulseRing2.position.y = 0.18 + k * 0.2;
      } else if (p.pulseRing.visible) {
        p.pulseRing.visible = false;
        p.pulseRing2.visible = false;
      }
    }
  }
}
