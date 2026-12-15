// Stylised low-poly "Humanities Students" — berets, stacks of books, coffee cups.
import * as THREE from 'three';
import { makeRng } from './textures';

export type StudentKind = 'freshman' | 'sophomore' | 'grad' | 'professor';

export interface StudentLook {
  kind: StudentKind;
  scale: number;
  bodyColor: number;
  pantsColor: number;
  beretColor: number;
  backpackColor?: number;
  scarfColor?: number;
  bookCount: number;
  glasses: boolean;
  boss?: boolean;
}

export const STUDENT_LOOKS: Record<StudentKind, StudentLook> = {
  freshman: {
    kind: 'freshman', scale: 0.92, bodyColor: 0xd9a441, pantsColor: 0x2f3d5c, beretColor: 0x23262c,
    backpackColor: 0x8c4a3d, bookCount: 2, glasses: false,
  },
  sophomore: {
    kind: 'sophomore', scale: 1.0, bodyColor: 0x3f7f8c, pantsColor: 0x3b3a44, beretColor: 0x7c2f3a,
    backpackColor: 0x3d5a45, bookCount: 3, glasses: false,
  },
  grad: {
    kind: 'grad', scale: 1.04, bodyColor: 0x5c4a7d, pantsColor: 0x2a2a30, beretColor: 0x1d2026,
    scarfColor: 0xd9c27a, bookCount: 4, glasses: true,
  },
  professor: {
    kind: 'professor', scale: 1.2, bodyColor: 0x6b5a45, pantsColor: 0x3a342e, beretColor: 0x14161a,
    scarfColor: 0xa33f32, bookCount: 6, glasses: true, boss: true,
  },
};

const SKIN_TONES = [0xf0c9a0, 0xe2b48a, 0xc99a72, 0x9d7350, 0xf5d6b8, 0x7d5a3d];

const matCache = new Map<string, THREE.MeshStandardMaterial>();
function stdMat(color: number, rough = 0.78, metal = 0.0, flat = false): THREE.MeshStandardMaterial {
  const key = `${color}_${rough}_${metal}_${flat}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, flatShading: flat, envMapIntensity: 0.35 });
    matCache.set(key, m);
  }
  return m;
}

const BOOK_COLORS = [0xb5452f, 0x2f5f8a, 0xd1a13d, 0x3f7a52, 0x8a4a78, 0xc9b28e, 0x2e4a6b, 0x9c3f3a, 0x567a86];

// shared geometries
const geoCache = new Map<string, THREE.BufferGeometry>();
function sharedGeo(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geoCache.get(key);
  if (!g) {
    g = make();
    geoCache.set(key, g);
  }
  return g;
}

function part(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}

export interface StudentVisual {
  group: THREE.Group;
  root: THREE.Group;
  height: number;
  look: StudentLook;
  bodyMat: THREE.MeshStandardMaterial;
  hpBar: THREE.Group;
  hpFill: THREE.Mesh;
  setHealth(frac: number, show: boolean): void;
  animate(phase: number, moving: number, dt: number, stunned: number, slowed: boolean, time: number): void;
  billboard(q: THREE.Quaternion): void;
}

export function createStudentVisual(kind: StudentKind, seed: number): StudentVisual {
  const look = STUDENT_LOOKS[kind];
  const rng = makeRng(seed * 977 + 31);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: look.bodyColor,
    roughness: 0.82,
    metalness: 0,
    envMapIntensity: 0.3,
  });
  const pantsMat = stdMat(look.pantsColor, 0.85);
  const beretMat = stdMat(look.beretColor, 0.8);
  const skinMat = stdMat(SKIN_TONES[(rng() * SKIN_TONES.length) | 0], 0.7);
  const shoeMat = stdMat(0x2a2522, 0.7);
  const hairMat = stdMat([0x2b1f18, 0x4b3320, 0x6e5632, 0x1c1a1a, 0x8c6b3f][(rng() * 5) | 0], 0.85);
  const cupMat = stdMat(0xf2efe8, 0.6);
  const sleeveMat = stdMat(0xb08557, 0.85);
  const lidMat = stdMat(0x3c3a38, 0.5);

  const group = new THREE.Group();
  const root = new THREE.Group();
  group.add(root);
  root.scale.setScalar(look.scale);

  // ---- legs (pivot at hips) ----
  const legGeo = sharedGeo('leg', () => new THREE.BoxGeometry(0.145, 0.5, 0.16));
  const shoeGeo = sharedGeo('shoe', () => new THREE.BoxGeometry(0.16, 0.09, 0.25));
  const mkLeg = (x: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.56, 0);
    const leg = part(pivot, legGeo, pantsMat, 0, -0.25, 0);
    part(pivot, shoeGeo, shoeMat, 0, -0.52, 0.04);
    leg.castShadow = true;
    root.add(pivot);
    return pivot;
  };
  const legL = mkLeg(-0.105);
  const legR = mkLeg(0.105);

  // ---- torso ----
  const torsoGeo = sharedGeo('torso', () => new THREE.BoxGeometry(0.44, 0.58, 0.26));
  const torso = part(root, torsoGeo, bodyMat, 0, 0.87, 0);
  torso.castShadow = true;
  // collar / hood detail
  const collar = part(root, sharedGeo('collar', () => new THREE.BoxGeometry(0.3, 0.07, 0.22)), stdMat(look.bodyColor, 0.7).clone(), 0, 1.135, 0);
  (collar.material as THREE.MeshStandardMaterial).color.multiplyScalar(0.82);

  // backpack for undergrads
  if (look.backpackColor !== undefined) {
    const packMat = stdMat(look.backpackColor, 0.85);
    part(root, sharedGeo('pack', () => new THREE.BoxGeometry(0.33, 0.4, 0.14)), packMat, 0, 0.88, -0.2);
    part(root, sharedGeo('packPocket', () => new THREE.BoxGeometry(0.22, 0.16, 0.05)), packMat, 0, 0.78, -0.29);
    for (const sx of [-0.13, 0.13]) {
      part(root, sharedGeo('strap', () => new THREE.BoxGeometry(0.045, 0.5, 0.3)), packMat, sx, 0.9, -0.02);
    }
  }
  // scarf for grads / professors
  if (look.scarfColor !== undefined) {
    const scarfMat = stdMat(look.scarfColor, 0.85);
    part(root, sharedGeo('scarf', () => new THREE.BoxGeometry(0.36, 0.09, 0.3)), scarfMat, 0, 1.12, 0.01);
    part(root, sharedGeo('scarfTail', () => new THREE.BoxGeometry(0.1, 0.34, 0.05)), scarfMat, 0.1, 0.95, 0.16);
  }
  if (look.boss) {
    // tweed blazer lapels + buttons
    const lapelMat = stdMat(0x4c3f30, 0.9);
    for (const sx of [-0.1, 0.1]) {
      const lap = part(root, sharedGeo('lapel', () => new THREE.BoxGeometry(0.09, 0.3, 0.02)), lapelMat, sx, 0.98, 0.135);
      lap.rotation.z = sx > 0 ? -0.22 : 0.22;
    }
  }

  // ---- head (pivot for subtle nod) ----
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.42, 0);
  root.add(headPivot);
  const head = part(headPivot, sharedGeo('head', () => new THREE.SphereGeometry(0.175, 14, 12)), skinMat, 0, 0, 0);
  head.scale.set(1, 1.04, 0.96);
  // ears
  for (const sx of [-0.17, 0.17]) {
    part(headPivot, sharedGeo('ear', () => new THREE.SphereGeometry(0.035, 8, 6)), skinMat, sx, 0, 0);
  }
  // hair back
  const hair = part(headPivot, sharedGeo('hair', () => new THREE.SphereGeometry(0.183, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)), hairMat, 0, 0.005, -0.018);
  hair.rotation.x = -0.32;
  // eyes
  const eyeMat = stdMat(0x191b1f, 0.35);
  for (const sx of [-0.062, 0.062]) {
    part(headPivot, sharedGeo('eye', () => new THREE.SphereGeometry(0.021, 8, 6)), eyeMat, sx, 0.015, 0.155);
  }
  // glasses
  if (look.glasses) {
    const rimGeo = sharedGeo('rim', () => new THREE.TorusGeometry(0.05, 0.009, 6, 14));
    for (const sx of [-0.065, 0.065]) {
      const rim = part(headPivot, rimGeo, eyeMat, sx, 0.015, 0.168);
      rim.scale.set(1, 0.9, 1);
    }
    part(headPivot, sharedGeo('bridge', () => new THREE.BoxGeometry(0.035, 0.008, 0.008)), eyeMat, 0, 0.02, 0.17);
  }
  // beret (tilted, with a little stem) — every Humanities student wears one
  const beret = new THREE.Group();
  beret.position.set(0.02, 0.155, -0.01);
  beret.rotation.z = -0.2;
  beret.rotation.x = -0.08;
  part(beret, sharedGeo('beret', () => new THREE.CylinderGeometry(0.175, 0.195, 0.075, 16)), beretMat, 0, 0.02, 0);
  const beretTop = part(beret, sharedGeo('beretTop', () => new THREE.SphereGeometry(0.184, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5)), beretMat, 0, 0.03, 0);
  beretTop.scale.set(1, 0.42, 1);
  part(beret, sharedGeo('beretStem', () => new THREE.CylinderGeometry(0.012, 0.012, 0.05, 6)), beretMat, 0.02, 0.11, 0);
  headPivot.add(beret);

  // ---- right arm holding a coffee cup ----
  const cupArm = new THREE.Group();
  cupArm.position.set(0.27, 1.08, 0.02);
  root.add(cupArm);
  part(cupArm, sharedGeo('armUp', () => new THREE.BoxGeometry(0.115, 0.34, 0.13)), bodyMat, 0.02, -0.16, 0);
  const foreCup = new THREE.Group();
  foreCup.position.set(0.02, -0.32, 0);
  foreCup.rotation.x = -1.15;
  cupArm.add(foreCup);
  part(foreCup, sharedGeo('armFore', () => new THREE.BoxGeometry(0.105, 0.3, 0.115)), bodyMat, 0, -0.14, 0);
  part(foreCup, sharedGeo('hand', () => new THREE.SphereGeometry(0.06, 10, 8)), skinMat, 0, -0.3, 0);
  // cup (held upright in local arm-frame, counter-rotated)
  const cup = new THREE.Group();
  cup.position.set(0, -0.33, 0.04);
  cup.rotation.x = 1.15;
  foreCup.add(cup);
  const cupR = 0.058 * (look.boss ? 1.35 : 1);
  part(cup, sharedGeo('cup', () => new THREE.CylinderGeometry(0.06, 0.045, 0.15, 12)), cupMat, 0, 0.045, 0).scale.set(cupR / 0.06, 1, cupR / 0.06);
  part(cup, sharedGeo('sleeve', () => new THREE.CylinderGeometry(0.062, 0.055, 0.06, 12)), sleeveMat, 0, 0.04, 0).scale.set(cupR / 0.06, 1, cupR / 0.06);
  part(cup, sharedGeo('lid', () => new THREE.CylinderGeometry(0.064, 0.064, 0.022, 12)), lidMat, 0, 0.132, 0).scale.set(cupR / 0.06, 1, cupR / 0.06);
  // steam wisps (two tiny spheres, animated in animate())
  const steamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false });
  const steam = new THREE.Group();
  cup.add(steam);
  for (let i = 0; i < 2; i++) {
    const wisp = new THREE.Mesh(sharedGeo('wisp', () => new THREE.SphereGeometry(0.022, 6, 5)), steamMat);
    wisp.position.set(0, 0.17 + i * 0.06, 0);
    steam.add(wisp);
  }
  cupArm.rotation.set(-0.25, 0, -0.28);

  // ---- left arm cradling a stack of books ----
  const bookArm = new THREE.Group();
  bookArm.position.set(-0.27, 1.08, 0.02);
  root.add(bookArm);
  part(bookArm, sharedGeo('armUp', () => new THREE.BoxGeometry(0.115, 0.34, 0.13)), bodyMat, -0.02, -0.16, 0);
  const foreBook = new THREE.Group();
  foreBook.position.set(-0.02, -0.32, 0);
  foreBook.rotation.x = -1.35;
  foreBook.rotation.z = -0.72;
  bookArm.add(foreBook);
  part(foreBook, sharedGeo('armFore', () => new THREE.BoxGeometry(0.105, 0.3, 0.115)), bodyMat, 0, -0.14, 0);
  part(foreBook, sharedGeo('hand', () => new THREE.SphereGeometry(0.06, 10, 8)), skinMat, 0, -0.3, 0);
  bookArm.rotation.set(-0.35, 0, 0.3);

  // stack of books held in front of the chest
  const booksGroup = new THREE.Group();
  booksGroup.position.set(0.02, 0.93, 0.245);
  root.add(booksGroup);
  const bookBaseGeo = sharedGeo('bookBase', () => new THREE.BoxGeometry(0.34, 0.05, 0.25));
  for (let i = 0; i < look.bookCount; i++) {
    const bw = 0.3 + rng() * 0.07;
    const bd = 0.22 + rng() * 0.04;
    const bm = stdMat(BOOK_COLORS[(rng() * BOOK_COLORS.length) | 0], 0.8);
    const b = new THREE.Mesh(bookBaseGeo, bm);
    b.scale.set(bw / 0.34, 1 + rng() * 0.35, bd / 0.25);
    b.position.set((rng() - 0.5) * 0.05, i * 0.058, (rng() - 0.5) * 0.03);
    b.rotation.y = (rng() - 0.5) * 0.42;
    b.castShadow = true;
    booksGroup.add(b);
    // pages stripe
    const pages = new THREE.Mesh(bookBaseGeo, stdMat(0xf0ead8, 0.9));
    pages.scale.set((bw - 0.04) / 0.34, 0.55, (bd - 0.03) / 0.25);
    pages.position.copy(b.position);
    pages.position.z -= 0.012;
    pages.rotation.y = b.rotation.y;
    booksGroup.add(pages);
  }
  // arms wrap: reposition book arm so hand sits at the front/side of the stack
  bookArm.position.set(-0.25, 1.08, 0.05);
  foreBook.rotation.set(-1.5, 0.55, 0.55);
  bookArm.rotation.set(-0.5, -0.5, 0.15);

  // ---- health bar (billboarded, hidden until damaged) ----
  const hpBar = new THREE.Group();
  hpBar.position.set(0, 1.95, 0);
  hpBar.visible = false;
  const barBg = new THREE.Mesh(
    sharedGeo('hpBg', () => new THREE.PlaneGeometry(0.78, 0.11)),
    new THREE.MeshBasicMaterial({ color: 0x16181c, transparent: true, opacity: 0.85, depthWrite: false }),
  );
  const hpFill = new THREE.Mesh(
    sharedGeo('hpFill', () => new THREE.PlaneGeometry(0.72, 0.065)),
    new THREE.MeshBasicMaterial({ color: 0x4ade80, depthWrite: false }),
  );
  hpFill.position.z = 0.002;
  hpBar.add(barBg, hpFill);
  hpBar.renderOrder = 10;
  root.add(hpBar);

  const height = 1.72 * look.scale;

  return {
    group,
    root,
    height,
    look,
    bodyMat,
    hpBar,
    hpFill,
    setHealth(frac: number, show: boolean) {
      hpBar.visible = show;
      const f = Math.max(0.001, Math.min(1, frac));
      hpFill.scale.x = f;
      hpFill.position.x = -0.36 * (1 - f);
      (hpFill.material as THREE.MeshBasicMaterial).color.setHex(f > 0.55 ? 0x4ade80 : f > 0.28 ? 0xfbbf24 : 0xf87171);
    },
    animate(phase: number, moving: number, dt: number, stunned: number, slowed: boolean, time: number) {
      if (stunned > 0) {
        // dizzy: spin & wobble, legs frozen
        root.rotation.y += dt * 9.5;
        root.rotation.z = Math.sin(time * 22) * 0.08;
        root.position.y = Math.abs(Math.sin(time * 9)) * 0.04;
        legL.rotation.x = 0;
        legR.rotation.x = 0;
        bookArm.rotation.x = -0.5 + Math.sin(time * 16) * 0.15;
        cupArm.rotation.z = -0.28 + Math.sin(time * 16 + 1) * 0.15;
        booksGroup.rotation.z = Math.sin(time * 16) * 0.12;
      } else {
        root.rotation.z = 0;
        const swing = Math.sin(phase) * 0.72 * moving;
        legL.rotation.x = swing;
        legR.rotation.x = -swing;
        root.position.y = Math.abs(Math.sin(phase)) * 0.045 * moving;
        root.rotation.x = 0.05 * moving;
        bookArm.rotation.x = -0.5 - Math.sin(phase * 2) * 0.05 * moving - (slowed ? 0.1 : 0);
        cupArm.rotation.z = -0.28 + Math.sin(phase) * 0.05 * moving;
        booksGroup.position.y = 0.93 + Math.abs(Math.sin(phase)) * 0.02 * moving;
        booksGroup.rotation.z = Math.sin(phase) * 0.045 * moving;
        booksGroup.rotation.x = slowed ? 0.12 : 0;
        headPivot.rotation.x = Math.sin(phase * 2) * 0.03 * moving;
      }
      // steam drift
      steam.position.y = (time * 0.25) % 0.1;
      steam.children.forEach((w, i) => {
        (w as THREE.Mesh).position.x = Math.sin(time * 3 + i * 1.7) * 0.02;
      });
    },
    billboard(q: THREE.Quaternion) {
      hpBar.quaternion.copy(q);
      // hpBar is a child of root which is scaled; cancel the root's tilt roughly
    },
  };
}
