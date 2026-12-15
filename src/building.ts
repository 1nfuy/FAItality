// Procedural 3D model of the two-storey sandstone Humanities Hall from reference-photos/.
// All textures come from ./textures (canvas-generated).
import * as THREE from 'three';
import { GameTextures, TILE } from './textures';

export interface CanopyInfo {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  hBack: number;
  hFront: number;
  postsX: number[];
}

export interface BuildingModel {
  group: THREE.Group;
  width: number;
  depth: number;
  height: number;
  frontZ: number;
  entranceX: number;
  entranceZ: number;
  secondaryDoorX: number;
  porchY: number;
  porches: { x0: number; x1: number; z0: number; z1: number; y: number };
  mainCanopy: CanopyInfo;
  secondaryCanopy: CanopyInfo;
  update(time: number): void;
}

// ---------------------------------------------------------------------------
// Layout constants derived from the reference photos
// ---------------------------------------------------------------------------
export const BLD = {
  bays: 10,
  bayW: 3.4,
  pierW: 0.9,
  slitW: 4.6,
  depth: 16,
  porchY: 0.75,
  glassBottom: 0.85,
  storefrontTop: 4.25,
  spandrelTop: 5.45,
  windowTop: 8.85,
  transomUpper: 6.5,
  transomLower: 3.45,
  corniceTop: 9.75,
  parapetTop: 10.9,
  capTop: 11.05,
  plinthTop: 0.55,
  landingZ: 8.0,
  landingFront: 9.95,
  stepCount: 4,
  stepRise: 0.15,
  stepTread: 0.36,
  mainBays: [6, 7, 8] as const,
  secondaryBays: [1, 2] as const,
  doorBay: 7,
  secondaryDoorBay: 2,
};
const MOD = BLD.bayW + BLD.pierW;
const WIDTH = BLD.slitW + BLD.bays * MOD + BLD.pierW;
const LEFT = -WIDTH / 2;
const RIGHT = WIDTH / 2;
const HALF_D = BLD.depth / 2;
const BAY0_X = LEFT + BLD.slitW + BLD.pierW;
const bayX0 = (i: number) => BAY0_X + i * MOD;
const bayCenter = (i: number) => bayX0(i) + BLD.bayW / 2;
const pierCenter = (j: number) => BAY0_X + j * MOD - BLD.pierW / 2;
const STEPS_END_Z = BLD.landingFront + BLD.stepCount * BLD.stepTread;

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------
function scaledBoxGeometry(w: number, h: number, d: number, tile: number): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  const dims: [number, number][] = [
    [d, h], [d, h], // +x, -x
    [w, d], [w, d], // +y, -y
    [w, h], [w, h], // +z, -z
  ];
  for (let f = 0; f < 6; f++) {
    const [du, dv] = dims[f];
    for (let i = 0; i < 4; i++) {
      const idx = f * 4 + i;
      uv.setXY(idx, (uv.getX(idx) * du) / tile, (uv.getY(idx) * dv) / tile);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

interface MeshOpts {
  cast?: boolean;
  receive?: boolean;
  name?: string;
}

function addBox(
  parent: THREE.Object3D,
  mat: THREE.Material,
  w: number, h: number, d: number,
  x: number, y: number, z: number,
  tile = 1,
  opts: MeshOpts = {},
): THREE.Mesh {
  const geo = tile > 0 ? scaledBoxGeometry(w, h, d, tile) : new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = opts.cast ?? true;
  m.receiveShadow = opts.receive ?? true;
  if (opts.name) m.name = opts.name;
  parent.add(m);
  return m;
}

function planeMat(map: THREE.Texture, extra: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map,
    roughness: 0.08,
    metalness: 0.5,
    envMapIntensity: 1.1,
    ...extra,
  });
}

// ---------------------------------------------------------------------------
// Main builder
// ---------------------------------------------------------------------------
export function createBuilding(tex: GameTextures): BuildingModel {
  const group = new THREE.Group();
  group.name = 'HumanitiesHall';

  // ---- shared materials ----
  const stoneMat = new THREE.MeshStandardMaterial({
    map: tex.stoneMap,
    bumpMap: tex.stoneBump,
    bumpScale: 0.7,
    roughness: 0.87,
    metalness: 0.0,
    envMapIntensity: 0.35,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    map: tex.creamMap,
    color: 0xfff7e8,
    bumpMap: tex.creamBump,
    bumpScale: 0.25,
    roughness: 0.78,
    metalness: 0.0,
    envMapIntensity: 0.4,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    map: tex.concreteMap,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.3,
  });
  const planterMat = new THREE.MeshStandardMaterial({
    map: tex.planterMap,
    bumpMap: tex.planterBump,
    bumpScale: 0.35,
    roughness: 0.92,
    envMapIntensity: 0.3,
  });
  const basaltMat = new THREE.MeshStandardMaterial({
    map: tex.basaltMap,
    roughness: 0.6,
    metalness: 0.15,
    envMapIntensity: 0.5,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x1c1e21,
    roughness: 0.46,
    metalness: 0.65,
    envMapIntensity: 0.9,
  });
  const steelLight = new THREE.MeshStandardMaterial({
    color: 0xb9bdc2,
    roughness: 0.25,
    metalness: 0.9,
    envMapIntensity: 1.2,
  });
  const spandrelMat = new THREE.MeshStandardMaterial({
    color: 0xe9dfc7,
    emissive: 0xf3deae,
    emissiveIntensity: 0.42,
    roughness: 0.62,
    metalness: 0.0,
    envMapIntensity: 0.3,
  });
  const spandrelAltMat = spandrelMat.clone();
  spandrelAltMat.color.set(0xe3d7bd);
  spandrelAltMat.emissiveIntensity = 0.34;

  const glassUpperMats = tex.glassUpperSet.map((t) => planeMat(t, {
    transparent: true,
    opacity: 0.56,
    side: THREE.DoubleSide,
    depthWrite: false,
  }));
  const glassLowerMats = tex.glassLowerSet.map((t) => planeMat(t, {
    transparent: true,
    opacity: 0.52,
    side: THREE.DoubleSide,
    depthWrite: false,
  }));
  const glassUpperMatBase = glassUpperMats[0];
  const glassLowerMatBase = glassLowerMats[0];
  const glassCanopyMat = new THREE.MeshStandardMaterial({
    map: tex.glassCanopy,
    color: 0xcfe6e6,
    transparent: true,
    opacity: 0.46,
    roughness: 0.06,
    metalness: 0.3,
    side: THREE.DoubleSide,
    depthWrite: false,
    envMapIntensity: 1.3,
  });
  const interiorMat = new THREE.MeshBasicMaterial({ map: tex.interiorBay, color: 0xa4a4a4 });
  const roofMat = new THREE.MeshStandardMaterial({ map: tex.roofMap, roughness: 0.95, metalness: 0.0, envMapIntensity: 0.2 });
  const stepTreadMat = new THREE.MeshStandardMaterial({
    map: tex.concreteMap,
    color: 0xb4b4b0,
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.3,
  });
  const riserMat = new THREE.MeshStandardMaterial({
    color: 0x34363a,
    roughness: 0.55,
    metalness: 0.1,
    envMapIntensity: 0.5,
  });
  const metalGrey = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.45, metalness: 0.7, envMapIntensity: 0.8 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x3f6b3a, roughness: 0.9, metalness: 0.0 });
  const foliageMat2 = new THREE.MeshStandardMaterial({ color: 0x4d7c42, roughness: 0.9, metalness: 0.0 });

  // =========================================================================
  // 1. Front facade: slit bay (left end), 10 glazing bays, 11 stone piers
  // =========================================================================

  // ---- slit bay (4 tall narrow slit windows set in stone) ----
  {
    const x0 = LEFT;
    const slitW = 0.46;
    const piersW = (BLD.slitW - 4 * slitW) / 5;
    // stone piers between / around slits
    for (let k = 0; k < 5; k++) {
      const cx = x0 + piersW / 2 + k * (piersW + slitW);
      addBox(group, stoneMat, piersW, BLD.windowTop - BLD.plinthTop, 0.5, cx, (BLD.windowTop + BLD.plinthTop) / 2, 7.75, TILE.stone);
    }
    // stone bands above & below the slits
    addBox(group, stoneMat, BLD.slitW, BLD.windowTop - 8.55, 0.5, x0 + BLD.slitW / 2, (BLD.windowTop + 8.55) / 2, 7.75, TILE.stone);
    addBox(group, stoneMat, BLD.slitW, BLD.glassBottom - BLD.plinthTop, 0.5, x0 + BLD.slitW / 2, (BLD.glassBottom + BLD.plinthTop) / 2, 7.75, TILE.stone);

    for (let k = 0; k < 4; k++) {
      const cx = x0 + piersW + slitW / 2 + k * (piersW + slitW);
      const z = 7.84;
      // dark recess backing
      addBox(group, steelMat, slitW, 8.55 - BLD.glassBottom, 0.06, cx, (8.55 + BLD.glassBottom) / 2, 7.92, 0, { cast: false });
      // lower glass
      const lower = new THREE.Mesh(
        new THREE.PlaneGeometry(slitW - 0.02, BLD.storefrontTop - BLD.glassBottom),
        new THREE.MeshBasicMaterial({ map: tex.windowCompLower }),
      );
      lower.position.set(cx, (BLD.storefrontTop + BLD.glassBottom) / 2, z);
      group.add(lower);
      // lit cream panel at spandrel height
      addBox(group, spandrelAltMat, slitW - 0.04, BLD.spandrelTop - BLD.storefrontTop, 0.04, cx, (BLD.spandrelTop + BLD.storefrontTop) / 2, z, 0, { cast: false });
      // upper glass
      const upper = new THREE.Mesh(
        new THREE.PlaneGeometry(slitW - 0.02, 8.55 - BLD.spandrelTop),
        new THREE.MeshBasicMaterial({ map: tex.windowCompUpper }),
      );
      upper.position.set(cx, (8.55 + BLD.spandrelTop) / 2, z);
      group.add(upper);
      // black frame: two jamb bars and transoms
      addBox(group, steelMat, 0.055, 8.55 - BLD.glassBottom, 0.1, cx - slitW / 2 + 0.028, (8.55 + BLD.glassBottom) / 2, 7.98, 0);
      addBox(group, steelMat, 0.055, 8.55 - BLD.glassBottom, 0.1, cx + slitW / 2 - 0.028, (8.55 + BLD.glassBottom) / 2, 7.98, 0);
      for (const ty of [BLD.storefrontTop, BLD.spandrelTop, 7.2]) {
        addBox(group, steelMat, slitW, 0.06, 0.1, cx, ty, 7.98, 0);
      }
    }
  }

  // ---- stone piers between glazing bays ----
  for (let j = 0; j <= BLD.bays; j++) {
    const cx = pierCenter(j);
    addBox(
      group, stoneMat, BLD.pierW, BLD.windowTop - BLD.plinthTop, 0.5,
      cx, (BLD.windowTop + BLD.plinthTop) / 2, 7.75, TILE.stone,
    );
  }

  // ---- glazing bays ----
  const frameDepth = 0.11;
  const frameZ = 7.96; // slightly in front of glass plane (7.84)
  function buildBay(i: number, door: boolean) {
    const cx = bayCenter(i);
    const w = BLD.bayW;
    const g = new THREE.Group();
    g.position.set(cx, 0, 0);
    group.add(g);

    // interior backdrop 2m behind the glass
    const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(w, BLD.windowTop - BLD.glassBottom), interiorMat);
    backdrop.position.set(0, (BLD.windowTop + BLD.glassBottom) / 2, 7.75 - 2.2);
    g.add(backdrop);
    // dark side returns so the interior reads as a room
    addBox(g, steelMat, 0.02, BLD.windowTop - BLD.glassBottom, 2.2, -w / 2 + 0.01, (BLD.windowTop + BLD.glassBottom) / 2, 7.75 - 1.1, 0, { cast: false });

    // ---- storefront glass ----
    const lowerGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(w, BLD.storefrontTop - BLD.glassBottom),
      glassLowerMats[i % glassLowerMats.length],
    );
    lowerGlass.position.set(0, (BLD.storefrontTop + BLD.glassBottom) / 2, 7.82);
    lowerGlass.renderOrder = 2;
    g.add(lowerGlass);

    // ---- spandrel cream band (4 lit panels) ----
    const spH = BLD.spandrelTop - BLD.storefrontTop;
    const spMidY = (BLD.spandrelTop + BLD.storefrontTop) / 2;
    for (let c = 0; c < 4; c++) {
      const px = -w / 2 + (c + 0.5) * (w / 4);
      addBox(g, c % 2 === 0 ? spandrelMat : spandrelAltMat, w / 4 - 0.075, spH - 0.13, 0.04, px, spMidY, 7.84, 0, { cast: false });
    }
    // spandrel black frame
    for (const x of [-w / 2 + 0.04, -w / 4 - 0.012, 0, w / 4 + 0.012, w / 2 - 0.04]) {
      addBox(g, steelMat, 0.06, spH, frameDepth, x, spMidY, frameZ, 0);
    }
    addBox(g, steelMat, w, 0.075, frameDepth, 0, BLD.storefrontTop + 0.03, frameZ, 0);
    addBox(g, steelMat, w, 0.075, frameDepth, 0, BLD.spandrelTop - 0.03, frameZ, 0);

    // ---- upper window glass ----
    const upperGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(w, BLD.windowTop - BLD.spandrelTop),
      glassUpperMats[(i + 1) % glassUpperMats.length],
    );
    upperGlass.position.set(0, (BLD.windowTop + BLD.spandrelTop) / 2, 7.82);
    upperGlass.renderOrder = 2;
    g.add(upperGlass);

    const upH = BLD.windowTop - BLD.spandrelTop;
    const upMidY = (BLD.windowTop + BLD.spandrelTop) / 2;
    // outer frame
    addBox(g, steelMat, 0.09, upH, frameDepth + 0.03, -w / 2 + 0.045, upMidY, frameZ + 0.01, 0);
    addBox(g, steelMat, 0.09, upH, frameDepth + 0.03, w / 2 - 0.045, upMidY, frameZ + 0.01, 0);
    addBox(g, steelMat, w, 0.1, frameDepth + 0.05, 0, BLD.windowTop - 0.05, frameZ + 0.03, 0);
    addBox(g, steelMat, w, 0.09, frameDepth + 0.06, 0, BLD.spandrelTop + 0.045, frameZ + 0.03, 0);
    // 3 vertical mullions -> 4 panes
    for (const x of [-w / 4, 0, w / 4]) {
      addBox(g, steelMat, 0.06, upH, frameDepth, x, upMidY, frameZ, 0);
    }
    // horizontal transom near the bottom (thick bar, as in the photos)
    addBox(g, steelMat, w, 0.08, frameDepth + 0.02, 0, BLD.transomUpper, frameZ + 0.01, 0);
    // slim secondary transom near the top
    addBox(g, steelMat, w, 0.035, frameDepth - 0.02, 0, BLD.windowTop - 0.95, frameZ, 0);

    // ---- storefront frame ----
    const sfH = BLD.storefrontTop - BLD.glassBottom;
    const sfMidY = (BLD.storefrontTop + BLD.glassBottom) / 2;
    addBox(g, steelMat, 0.085, sfH, frameDepth + 0.03, -w / 2 + 0.0425, sfMidY, frameZ + 0.01, 0);
    addBox(g, steelMat, 0.085, sfH, frameDepth + 0.03, w / 2 - 0.0425, sfMidY, frameZ + 0.01, 0);
    addBox(g, steelMat, w, 0.12, frameDepth + 0.03, 0, BLD.glassBottom + 0.06, frameZ + 0.01, 0);
    addBox(g, steelMat, w, 0.08, frameDepth, 0, BLD.storefrontTop - 0.04, frameZ, 0);
    // transom (top lights)
    addBox(g, steelMat, w, 0.06, frameDepth, 0, BLD.transomLower, frameZ, 0);

    if (!door) {
      for (const x of [-w / 4, 0, w / 4]) {
        addBox(g, steelMat, 0.055, sfH, frameDepth, x, sfMidY, frameZ, 0);
      }
      // lower rail (radiator grille line seen in photos)
      addBox(g, steelMat, w, 0.045, frameDepth - 0.02, 0, 1.78, frameZ, 0);
    } else {
      // ---- double entrance doors in the centre of the bay ----
      const doorW = 0.98; // per leaf
      const doorTop = 3.3;
      const doorX = doorW; // leaf centre offset = half leaf + tiny gap
      // side-light mullions
      addBox(g, steelMat, 0.075, sfH, frameDepth + 0.04, -w / 2 + 0.085, sfMidY, frameZ + 0.02, 0);
      addBox(g, steelMat, 0.075, sfH, frameDepth + 0.04, -doorW - 0.04, sfMidY, frameZ + 0.02, 0);
      addBox(g, steelMat, 0.075, sfH, frameDepth + 0.04, doorW + 0.04, sfMidY, frameZ + 0.02, 0);
      addBox(g, steelMat, 0.075, sfH, frameDepth + 0.04, w / 2 - 0.085, sfMidY, frameZ + 0.02, 0);
      // door head / transom over the doors
      addBox(g, steelMat, w, 0.1, frameDepth + 0.05, 0, doorTop + 0.05, frameZ + 0.02, 0);
      addBox(g, steelMat, w, 0.06, frameDepth, 0, BLD.transomLower, frameZ, 0);
      // transom mullions above the door
      for (const x of [-w / 4, 0, w / 4]) {
        addBox(g, steelMat, 0.05, BLD.storefrontTop - doorTop, frameDepth, x, (BLD.storefrontTop + doorTop) / 2, frameZ, 0);
      }
      // door leaves: perimeter rails + kick plates
      for (const s of [-1, 1]) {
        const lx = s * (doorX / 2 + 0.02);
        const leafW = doorW;
        const leafTop = doorTop - 0.08;
        const leafBot = BLD.porchY + 0.02;
        // stiles
        addBox(g, steelMat, 0.075, leafTop - leafBot, frameDepth + 0.02, lx - s * (leafW / 2 - 0.04), (leafTop + leafBot) / 2, frameZ + 0.015, 0);
        addBox(g, steelMat, 0.075, leafTop - leafBot, frameDepth + 0.02, lx + s * (leafW / 2 - 0.04), (leafTop + leafBot) / 2, frameZ + 0.015, 0);
        // top rail + mid rail + kick plate
        addBox(g, steelMat, leafW, 0.085, frameDepth + 0.02, lx, leafTop - 0.04, frameZ + 0.015, 0);
        addBox(g, steelMat, leafW, 0.16, frameDepth + 0.03, lx, leafBot + 0.08, frameZ + 0.02, 0);
        // handle: tall stainless pull bar
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.78, 10), steelLight);
        bar.position.set(s * 0.1, 1.95, frameZ + 0.12);
        bar.castShadow = true;
        g.add(bar);
        for (const hy of [1.65, 2.25]) {
          const st = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.1, 8), steelLight);
          st.rotation.x = Math.PI / 2;
          st.position.set(s * 0.1, hy, frameZ + 0.075);
          g.add(st);
        }
      }
      // door sign (notice) on the right leaf
      const notice = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), new THREE.MeshBasicMaterial({ map: tex.notice }));
      notice.position.set(0.42, 2.05, frameZ + 0.075);
      g.add(notice);
    }
  }
  for (let i = 0; i < BLD.bays; i++) {
    buildBay(i, i === BLD.doorBay || i === BLD.secondaryDoorBay);
  }

  // =========================================================================
  // 2. Other walls (end walls + back), plinths and window overlays
  // =========================================================================
  const wallH = BLD.windowTop - BLD.plinthTop;
  const wallMidY = (BLD.windowTop + BLD.plinthTop) / 2;
  // left end wall (-X): outer face x = LEFT
  addBox(group, stoneMat, 0.5, wallH, BLD.depth - 0.02, LEFT + 0.25, wallMidY, 0, TILE.stone);
  // right end wall (+X)
  addBox(group, stoneMat, 0.5, wallH, BLD.depth - 0.02, RIGHT - 0.25, wallMidY, 0, TILE.stone);
  // back wall (-Z)
  addBox(group, stoneMat, WIDTH - 1.0, wallH, 0.5, 0, wallMidY, -HALF_D + 0.25, TILE.stone);

  // overlay window assembly facing +Z, origin at its centre
  function makeOverlayWindow(w: number, h: number, upperTex: THREE.Texture, cols: number, rows: number, spandrelUnder = false) {
    const og = new THREE.Group();
    // composite glass plane
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: upperTex, color: 0xf4f6f8 }),
    );
    glass.position.z = 0.02;
    og.add(glass);
    // black frame bars
    const d = 0.08;
    addBox(og, steelMat, w + 0.12, 0.1, d, 0, h / 2 + 0.02, 0.03, 0);
    addBox(og, steelMat, w + 0.12, 0.1, d, 0, -h / 2 - 0.02, 0.03, 0);
    addBox(og, steelMat, 0.1, h + 0.12, d, -w / 2 - 0.02, 0, 0.03, 0);
    addBox(og, steelMat, 0.1, h + 0.12, d, w / 2 + 0.02, 0, 0.03, 0);
    for (let c = 1; c < cols; c++) {
      addBox(og, steelMat, 0.06, h, d - 0.02, -w / 2 + (c * w) / cols, 0, 0.03, 0);
    }
    for (let r = 1; r < rows; r++) {
      addBox(og, steelMat, w, 0.06, d - 0.02, 0, -h / 2 + (r * h) / rows, 0.03, 0);
    }
    if (spandrelUnder) {
      addBox(og, spandrelMat, w - 0.04, 1.2, 0.04, 0, -h / 2 - 0.1 - 0.6 - 0.05, 0.02, 0, { cast: false });
    }
    return og;
  }

  // left end wall: upper big window + lower window + lit cream band between (as in photo 3)
  {
    const upperW = 2.9, upperH = 2.55;
    const up = makeOverlayWindow(upperW, upperH, tex.windowCompUpper, 3, 3, false);
    up.position.set(LEFT - 0.015, 7.12, 1.75);
    up.rotation.y = -Math.PI / 2;
    group.add(up);
    // cream lit band directly under the upper window (spandrel height 4.25..5.45)
    addBox(group, spandrelMat, 0.05, 1.2, upperW, LEFT - 0.03, 4.85, 1.75, 0, { cast: false });
    // black frame around the band
    addBox(group, steelMat, 0.07, 0.06, upperW, LEFT - 0.03, 5.47, 1.75, 0);
    addBox(group, steelMat, 0.07, 0.06, upperW, LEFT - 0.03, 4.23, 1.75, 0);
    addBox(group, steelMat, 0.07, 1.2, 0.06, LEFT - 0.03, 4.85, 1.75 - upperW / 2, 0);
    addBox(group, steelMat, 0.07, 1.2, 0.06, LEFT - 0.03, 4.85, 1.75 + upperW / 2, 0);
    for (const q of [-0.48, 0.48]) {
      addBox(group, steelMat, 0.07, 1.2, 0.055, LEFT - 0.03, 4.85, 1.75 + q, 0);
    }
    addBox(group, steelMat, 0.07, 0.045, upperW, LEFT - 0.03, 4.85, 1.75, 0);
    // lower window
    const low = makeOverlayWindow(1.8, 2.05, tex.windowCompLower, 2, 2, false);
    low.position.set(LEFT - 0.015, 2.75, 1.1);
    low.rotation.y = -Math.PI / 2;
    group.add(low);
    // bronze plaque near the corner
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.475), new THREE.MeshBasicMaterial({ map: tex.plaque }));
    plaque.position.set(LEFT - 0.03, 1.85, 5.7);
    plaque.rotation.y = -Math.PI / 2;
    group.add(plaque);
    addBox(group, basaltMat, 0.05, 0.56, 1.03, LEFT - 0.015, 1.85, 5.7, 0, { cast: false });
  }

  // back wall: service door + a few windows
  {
    for (const wx of [-14, -4.5, 6]) {
      const win = makeOverlayWindow(2.2, 2.2, tex.windowCompUpper, 2, 2, false);
      win.position.set(wx, 7.1, -HALF_D - 0.015);
      win.rotation.y = Math.PI;
      group.add(win);
    }
    for (const dx of [-14.5, 13.5]) {
      addBox(group, steelMat, 2.6, 3.1, 0.1, dx, 0.55 + 1.55, -HALF_D - 0.03, 0);
      addBox(group, metalGrey, 0.06, 0.4, 0.06, dx - 0.3, 1.9, -HALF_D - 0.1, 0);
      addBox(group, metalGrey, 0.06, 0.4, 0.06, dx + 0.3, 1.9, -HALF_D - 0.1, 0);
    }
  }

  // right end wall: two blind slit windows to break up the stone
  {
    for (const wz of [-3.2, -1.6, 0, 1.6, 3.2]) {
      addBox(group, steelMat, 0.08, 5.6, 0.34, RIGHT + 0.0, 4.9, wz, 0);
      const slit = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 5.5), new THREE.MeshBasicMaterial({ map: tex.windowCompUpper }));
      slit.position.set(RIGHT + 0.045, 4.9, wz);
      slit.rotation.y = Math.PI / 2;
      group.add(slit);
    }
  }

  // ---- dark basalt plinth wrapping the building ----
  const pT = BLD.plinthTop;
  addBox(group, basaltMat, WIDTH + 0.08, pT, 0.58, 0, pT / 2, 7.75, 0); // front band (covers wall bottoms)
  addBox(group, basaltMat, 0.58, pT, BLD.depth + 0.08, LEFT + 0.25, pT / 2, 0, 0);
  addBox(group, basaltMat, 0.58, pT, BLD.depth + 0.08, RIGHT - 0.25, pT / 2, 0, 0);
  addBox(group, basaltMat, WIDTH, pT, 0.58, 0, pT / 2, -HALF_D + 0.25, 0);

  // =========================================================================
  // 3. Roof: cream cornice, stone parapet, coping, roof surface, equipment
  // =========================================================================
  // stepped projecting cream cornice
  addBox(group, creamMat, WIDTH + 0.76, 0.12, BLD.depth + 0.76, 0, 8.85 + 0.06, 0, TILE.cream); // lower fillet
  addBox(group, creamMat, WIDTH + 0.6, 0.66, BLD.depth + 0.6, 0, 8.97 + 0.33, 0, TILE.cream); // fascia
  addBox(group, creamMat, WIDTH + 0.92, 0.3, BLD.depth + 0.92, 0, 9.6, 0, TILE.cream); // upper cap step
  // thin shadow groove between fascia and cap
  addBox(group, basaltMat, WIDTH + 0.64, 0.035, BLD.depth + 0.64, 0, 9.585, 0, 0, { cast: false });

  // stone parapet walls
  const parH = BLD.parapetTop - BLD.corniceTop;
  const parY = (BLD.parapetTop + BLD.corniceTop) / 2;
  addBox(group, stoneMat, WIDTH, parH, 0.45, 0, parY, HALF_D - 0.225, TILE.stone);
  addBox(group, stoneMat, WIDTH, parH, 0.45, 0, parY, -HALF_D + 0.225, TILE.stone);
  addBox(group, stoneMat, 0.45, parH, BLD.depth - 0.9, LEFT + 0.225, parY, 0, TILE.stone);
  addBox(group, stoneMat, 0.45, parH, BLD.depth - 0.9, RIGHT - 0.225, parY, 0, TILE.stone);
  // cream coping cap
  const capH = BLD.capTop - BLD.parapetTop;
  const capY = (BLD.capTop + BLD.parapetTop) / 2;
  addBox(group, creamMat, WIDTH + 0.24, capH, 0.69, 0, capY, HALF_D - 0.345 + 0.06, TILE.cream);
  addBox(group, creamMat, WIDTH + 0.24, capH, 0.69, 0, capY, -HALF_D + 0.345 - 0.06, TILE.cream);
  addBox(group, creamMat, 0.69, capH, BLD.depth - 0.9, LEFT + 0.345 - 0.06, capY, 0, TILE.cream);
  addBox(group, creamMat, 0.69, capH, BLD.depth - 0.9, RIGHT - 0.345 + 0.06, capY, 0, TILE.cream);

  // roof deck
  const roofY = BLD.corniceTop + 0.06;
  addBox(group, roofMat, WIDTH - 0.9, 0.14, BLD.depth - 0.9, 0, roofY, 0, TILE.roof, { cast: false });

  // ---- rooftop equipment ----
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xff2a1f, emissiveIntensity: 1.4, roughness: 0.4 });
  {
    // skylight box near the left front corner (visible in photo 3)
    const skyX = LEFT + 7.5, skyZ = 3.2, skyY = roofY + 0.35;
    addBox(group, steelMat, 2.8, 0.62, 1.9, skyX, skyY, skyZ, 0);
    const skGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.6), glassCanopyMat);
    skGlass.rotation.x = -Math.PI / 2;
    skGlass.position.set(skyX, skyY + 0.325, skyZ);
    group.add(skGlass);
    for (let k = 0; k < 3; k++) {
      addBox(group, metalGrey, 0.05, 0.07, 1.9, skyX - 0.8 + k * 0.8, skyY + 0.34, skyZ, 0);
    }

    // antenna mast with cross arms and a beacon
    const mastX = LEFT + 2.8, mastZ = 2.6, baseY = roofY;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 4.4, 10), metalGrey);
    mast.position.set(mastX, baseY + 2.2, mastZ);
    mast.castShadow = true;
    group.add(mast);
    for (let k = 0; k < 3; k++) {
      addBox(group, metalGrey, 0.9 - k * 0.2, 0.035, 0.035, mastX, baseY + 3.2 + k * 0.4, mastZ, 0);
    }
    addBox(group, metalGrey, 0.5, 0.35, 0.06, mastX, baseY + 2.3, mastZ + 0.22, 0);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), beaconMat);
    beacon.position.set(mastX, baseY + 4.46, mastZ);
    group.add(beacon);
    // small white dish
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.1, 0.28, 16, 1, true), metalGrey);
    dish.rotation.x = Math.PI / 2.4;
    dish.position.set(mastX + 0.6, baseY + 1.7, mastZ + 0.1);
    group.add(dish);

    // HVAC units
    const hvac = (x: number, z: number, w: number, h: number, d: number) => {
      addBox(group, metalGrey, w, h, d, x, roofY + h / 2, z, 0);
      for (let k = 0; k < 5; k++) {
        addBox(group, steelMat, w - 0.16, 0.05, 0.03, x, roofY + 0.18 + k * (h - 0.3) * 0.2, z + d / 2 + 0.02, 0);
      }
      addBox(group, steelMat, w + 0.06, 0.08, d + 0.06, x, roofY + h + 0.04, z, 0);
    };
    hvac(-6, -2.8, 2.3, 0.9, 1.5);
    hvac(3.5, -3.4, 1.7, 0.75, 1.3);
    hvac(11, -2.2, 2.0, 0.85, 1.4);
    // vent pipes
    for (const [vx, vz, vh] of [[-13, -4, 0.7], [7.5, 1.5, 0.6], [17, -4, 0.75]] as const) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, vh, 10), metalGrey);
      pipe.position.set(vx, roofY + vh / 2, vz);
      pipe.castShadow = true;
      group.add(pipe);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 10), metalGrey);
      cap.position.set(vx, roofY + vh + 0.04, vz);
      group.add(cap);
    }
  }

  // =========================================================================
  // 4. Porch, granite steps, handrails, accessible ramp
  // =========================================================================
  const X_STEPS_LEFT = LEFT + BLD.slitW - 0.15; // steps start right after the slit bay
  const X_STEPS_RIGHT = RIGHT + 0.5;
  const stepsW = X_STEPS_RIGHT - X_STEPS_LEFT;
  const stepsCX = (X_STEPS_LEFT + X_STEPS_RIGHT) / 2;
  const landingD = BLD.landingFront - BLD.landingZ;
  const landingCX = (BLD.landingFront + BLD.landingZ) / 2;
  const porchW = RIGHT + 0.5 - LEFT;
  const porchCX = (RIGHT + 0.5 + LEFT) / 2;

  // porch platform (covers the whole glazed run, from the left corner)
  addBox(group, basaltMat, porchW, BLD.porchY - 0.06, landingD, porchCX, (BLD.porchY - 0.06) / 2, landingCX, 0);
  addBox(group, stepTreadMat, porchW + 0.06, 0.06, landingD + 0.06, porchCX, BLD.porchY - 0.03, landingCX + 0.03, TILE.sidewalk);

  // steps: light concrete treads, dark basalt risers
  for (let k = 0; k < BLD.stepCount; k++) {
    const topY = BLD.porchY - BLD.stepRise * (k + 1);
    const z0 = BLD.landingFront + k * BLD.stepTread;
    const z1 = z0 + BLD.stepTread;
    const zc = (z0 + z1) / 2;
    const treadT = 0.055;
    addBox(group, riserMat, stepsW, topY - treadT, BLD.stepTread, stepsCX, (topY - treadT) / 2, zc, 0, { cast: k === 0 });
    addBox(group, stepTreadMat, stepsW + 0.02, treadT, BLD.stepTread + 0.035, stepsCX, topY - treadT / 2, zc + 0.0175, TILE.sidewalk, { cast: true });
  }
  // right-end cheek wall
  addBox(group, basaltMat, 0.45, 0.3, BLD.stepCount * BLD.stepTread, X_STEPS_RIGHT + 0.22, 0.15, BLD.landingFront + (BLD.stepCount * BLD.stepTread) / 2, 0);

  // ---- accessible ramp along the left of the porch, in front of the slit bay corner ----
  {
    const rampW = 7.2;
    const rampD = 1.55;
    const rampX1 = LEFT; // top of ramp meets the porch at the left wall line
    const rampX0 = rampX1 - rampW;
    const rampZ = 8.75;
    const angle = Math.atan2(BLD.porchY, rampW);
    const len = Math.hypot(rampW, BLD.porchY);
    const slab = new THREE.Mesh(scaledBoxGeometry(len, 0.12, rampD, TILE.pavers), concreteMat);
    slab.position.set((rampX0 + rampX1) / 2, BLD.porchY / 2 - 0.06, rampZ);
    slab.rotation.z = angle;
    slab.castShadow = true;
    slab.receiveShadow = true;
    group.add(slab);
    // solid wedge sides
    addBox(group, riserMat, rampW, 0.2, rampD, (rampX0 + rampX1) / 2, 0.1, rampZ, 0);
    addBox(group, basaltMat, 0.28, BLD.porchY, rampD, rampX1 + 0.12, BLD.porchY / 2, rampZ, 0);
    // low kerb along the back of the ramp
    const kerb = new THREE.Mesh(new THREE.BoxGeometry(len, 0.2, 0.16), basaltMat);
    kerb.position.set((rampX0 + rampX1) / 2, BLD.porchY / 2 + 0.1, rampZ + rampD / 2 - 0.08);
    kerb.rotation.z = angle;
    group.add(kerb);
    // handrail on the outer (plaza) side
    const railZ = rampZ - rampD / 2 + 0.1;
    const railTopY = (x: number) => ((x - rampX0) / rampW) * BLD.porchY + 0.95;
    const postGeo = new THREE.CylinderGeometry(0.032, 0.032, 1, 10);
    for (const px of [rampX0 + 0.25, rampX0 + rampW * 0.5, rampX1 - 0.15]) {
      const h = railTopY(px);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, h, 10), steelLight);
      post.position.set(px, h / 2, railZ);
      post.castShadow = true;
      group.add(post);
    }
    const topRail = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, len + 0.2, 10), steelLight);
    topRail.rotation.z = Math.PI / 2 - angle;
    topRail.position.set((rampX0 + rampX1) / 2, BLD.porchY / 2 + 0.95, railZ);
    topRail.castShadow = true;
    group.add(topRail);
    const midRail = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, len + 0.1, 10), steelLight);
    midRail.rotation.z = Math.PI / 2 - angle;
    midRail.position.set((rampX0 + rampX1) / 2, BLD.porchY / 2 + 0.55, railZ);
    group.add(midRail);
    void postGeo;
  }

  // ---- stainless handrails on the main + secondary stair flights ----
  function addStairRail(x: number, zTop: number, zBottom: number) {
    const yTop = BLD.porchY + 0.95;
    const yBot = 0.95;
    const len = Math.hypot(zBottom - zTop, yBot - yTop);
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, len, 10), steelLight);
    rail.rotation.x = Math.PI / 2 - Math.atan2(yBot - yTop, zBottom - zTop) - Math.PI / 2 + Math.PI / 2;
    // orient along (0, yBot-yTop, zBottom-zTop): rotate about X so cylinder's +Y maps to that direction
    rail.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(0, yBot - yTop, zBottom - zTop).normalize(),
    );
    rail.position.set(x, (yTop + yBot) / 2, (zTop + zBottom) / 2);
    rail.castShadow = true;
    group.add(rail);
    const lower = rail.clone();
    lower.scale.set(0.7, 0.72, 0.7);
    lower.position.set(x, (yTop + yBot) / 2 - 0.2, (zTop + zBottom) / 2);
    group.add(lower);
    for (const [pz, py] of [[zTop, yTop - 0.02], [zBottom, yBot - 0.02]] as const) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, py, 10), steelLight);
      post.position.set(x, py / 2, pz);
      post.castShadow = true;
      group.add(post);
    }
  }
  const mainPostsX = [pierCenter(6), pierCenter(7), pierCenter(8), pierCenter(9)];
  const secPostsX = [pierCenter(1), pierCenter(2), pierCenter(3)];
  const entranceX = bayCenter(BLD.doorBay);
  const secondaryDoorX = bayCenter(BLD.secondaryDoorBay);
  addStairRail(entranceX - 1.72, BLD.landingFront - 0.05, STEPS_END_Z + 0.12);
  addStairRail(entranceX + 1.72, BLD.landingFront - 0.05, STEPS_END_Z + 0.12);
  addStairRail(secondaryDoorX - 1.55, BLD.landingFront - 0.05, STEPS_END_Z + 0.12);
  addStairRail(secondaryDoorX + 1.55, BLD.landingFront - 0.05, STEPS_END_Z + 0.12);

  // =========================================================================
  // 5. Steel-and-glass entrance canopies
  // =========================================================================
  function buildCanopy(info: CanopyInfo, postZ: number, pedTop: number) {
    const cg = new THREE.Group();
    group.add(cg);
    const { x0, x1, z0, z1, hBack, hFront, postsX } = info;
    const spanX = x1 - x0;
    const depthZ = z1 - z0;
    const slope = Math.atan2(hBack - hFront, depthZ);
    const roofLen = Math.hypot(depthZ, hBack - hFront);
    const zc = (z0 + z1) / 2;
    const hMid = (hBack + hFront) / 2;

    // pedestals + columns
    for (const px of postsX) {
      // dark basalt pedestal rising through the steps
      addBox(cg, basaltMat, 0.64, pedTop, 0.64, px, pedTop / 2, postZ, 0, { cast: true });
      addBox(cg, basaltMat, 0.72, 0.07, 0.72, px, pedTop + 0.035, postZ, 0, { cast: true });
      // steel column
      const colTop = hFront - 0.26;
      const colH = colTop - (pedTop + 0.07);
      const col = addBox(cg, steelMat, 0.24, colH, 0.24, px, pedTop + 0.07 + colH / 2, postZ, 0);
      col.castShadow = true;
      // base collar
      addBox(cg, steelMat, 0.31, 0.14, 0.31, px, pedTop + 0.14, postZ, 0);
    }

    // front beam (horizontal, deep steel fascia)
    addBox(cg, steelMat, spanX, 0.28, 0.16, (x0 + x1) / 2, hFront - 0.16, z1 - 0.1, 0);
    // thin gasket beam under the front glass edge
    addBox(cg, metalGrey, spanX - 0.05, 0.03, 0.03, (x0 + x1) / 2, hFront - 0.015, z1 - 0.04, 0, { cast: false });

    // rafter positions: at every post + midway between posts
    const crossX: number[] = [];
    for (let k = 0; k < postsX.length; k++) {
      crossX.push(postsX[k]);
      if (k < postsX.length - 1) crossX.push((postsX[k] + postsX[k + 1]) / 2);
    }
    // main rafters along z at each post & midpoint
    for (let k = 0; k < crossX.length; k++) {
      const px = crossX[k];
      const isPost = postsX.some((p) => Math.abs(p - px) < 0.01);
      const wB = isPost ? 0.15 : 0.085;
      const hB = isPost ? 0.26 : 0.14;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(wB, hB, roofLen), steelMat);
      beam.position.set(px, hMid - (isPost ? 0.14 : 0.09), zc);
      beam.rotation.x = slope;
      beam.castShadow = true;
      beam.receiveShadow = true;
      cg.add(beam);
    }
    // side edge beams
    for (const ex of [x0 + 0.07, x1 - 0.07]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, roofLen), steelMat);
      beam.position.set(ex, hMid - 0.12, zc);
      beam.rotation.x = slope;
      beam.castShadow = true;
      cg.add(beam);
    }
    // mid purlin along x
    const pz = zc;
    const ph = (hBack + hFront) / 2 - 0.09;
    addBox(cg, steelMat, spanX, 0.12, 0.09, (x0 + x1) / 2, ph, pz, 0);
    // rear gutter beam at the facade
    addBox(cg, steelMat, spanX, 0.2, 0.12, (x0 + x1) / 2, hBack - 0.12, z0 + 0.06, 0);

    // glass panels: spans between crossX, halved along z by the purlin
    const halfLen = roofLen / 2 / Math.cos(slope) * Math.cos(slope);
    for (let k = 0; k < crossX.length - 1; k++) {
      const gx0 = k === 0 ? x0 + 0.03 : crossX[k] + 0.04;
      const gx1 = k === crossX.length - 2 ? x1 - 0.03 : crossX[k + 1] - 0.04;
      const gw = gx1 - gx0;
      for (const half of [0, 1]) {
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(gw, halfLen - 0.02), glassCanopyMat);
        const zMid = half === 0 ? (z0 + pz) / 2 : (pz + z1) / 2;
        const yMid = hBack - ((zMid - z0) / depthZ) * (hBack - hFront) + 0.035;
        plane.position.set((gx0 + gx1) / 2, yMid, zMid);
        plane.rotation.x = -Math.PI / 2 + slope;
        plane.renderOrder = 1;
        cg.add(plane);
      }
    }
    return cg;
  }

  const mainCanopy: CanopyInfo = {
    x0: pierCenter(6) - BLD.pierW / 2 - 0.22,
    x1: pierCenter(9) + BLD.pierW / 2 + 0.22,
    z0: 8.0,
    z1: 12.5,
    hBack: 5.18,
    hFront: 4.74,
    postsX: mainPostsX,
  };
  buildCanopy(mainCanopy, 11.0, 1.72);

  const secondaryCanopy: CanopyInfo = {
    x0: pierCenter(1) - BLD.pierW / 2 - 0.18,
    x1: pierCenter(3) + BLD.pierW / 2 + 0.18,
    z0: 8.0,
    z1: 11.5,
    hBack: 4.62,
    hFront: 4.26,
    postsX: secPostsX,
  };
  buildCanopy(secondaryCanopy, 10.5, 1.55);

  // =========================================================================
  // 6. Signage, planters at the doors
  // =========================================================================
  // main entrance information board on the stone pier beside the doors
  {
    const sx = pierCenter(7);
    addBox(group, steelMat, 0.64, 0.64, 0.035, sx, 1.72, 8.02, 0, { cast: false });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), new THREE.MeshBasicMaterial({ map: tex.signMain }));
    board.position.set(sx, 1.72, 8.042);
    group.add(board);
  }
  // vertical blue banner at the secondary entrance (as in photo 2)
  {
    const bx = secondaryDoorX - 2.55, bz = 8.85;
    addBox(group, basaltMat, 0.68, 0.06, 0.32, bx, BLD.porchY + 0.03, bz, 0, { cast: false });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.05, 8), steelMat);
    pole.position.set(bx, BLD.porchY + 1.05, bz + 0.1);
    group.add(pole);
    addBox(group, steelMat, 0.62, 0.035, 0.035, bx, BLD.porchY + 2.04, bz + 0.05, 0);
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 1.9), new THREE.MeshStandardMaterial({
      map: tex.banner, roughness: 0.75, metalness: 0.0, emissive: 0x0a2a4d, emissiveIntensity: 0.25,
    }));
    banner.position.set(bx, BLD.porchY + 1.05, bz + 0.02);
    banner.castShadow = true;
    group.add(banner);
    const bannerBack = addBox(group, steelMat, 0.6, 1.92, 0.02, bx, BLD.porchY + 1.05, bz + 0.01, 0);
    bannerBack.castShadow = true;
  }
  // tapered concrete planters with boxwood balls flanking the doors
  function addDoorPlanter(x: number, z: number) {
    const h = 0.72;
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.21, h, 4, 1), planterMat);
    pot.rotation.y = Math.PI / 4;
    pot.position.set(x, BLD.porchY + h / 2, z);
    pot.castShadow = true;
    pot.receiveShadow = true;
    group.add(pot);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.05, 4, 1), planterMat);
    rim.rotation.y = Math.PI / 4;
    rim.position.set(x, BLD.porchY + h - 0.02, z);
    group.add(rim);
    const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 1), foliageMat);
    bush.scale.set(1, 1.18, 1);
    bush.position.set(x, BLD.porchY + h + 0.24, z);
    bush.castShadow = true;
    group.add(bush);
    const bush2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.21, 1), foliageMat2);
    bush2.position.set(x + 0.07, BLD.porchY + h + 0.46, z - 0.02);
    bush2.castShadow = true;
    group.add(bush2);
  }
  addDoorPlanter(entranceX - 1.55, 8.85);
  addDoorPlanter(entranceX + 1.55, 8.85);
  addDoorPlanter(secondaryDoorX - 1.35, 8.85);
  addDoorPlanter(secondaryDoorX + 1.35, 8.85);

  // facade wall lamps beside the main entrance
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff2d0, emissive: 0xffe2a8, emissiveIntensity: 0.9, roughness: 0.5 });
  for (const lx of [entranceX - 2.3, entranceX + 2.3]) {
    addBox(group, steelMat, 0.08, 0.34, 0.08, lx, 3.15, 8.03, 0, { cast: false });
    addBox(group, lampMat, 0.07, 0.16, 0.07, lx, 3.15, 8.06, 0, { cast: false });
  }

  // =========================================================================
  // 7. Shadow flags
  // =========================================================================
  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      const m = o as THREE.Mesh;
      const mat = Array.isArray(m.material) ? m.material[0] : m.material;
      if (mat === interiorMat) {
        m.castShadow = false;
        m.receiveShadow = false;
      }
    }
  });

  return {
    group,
    width: WIDTH,
    depth: BLD.depth,
    height: BLD.capTop,
    frontZ: HALF_D,
    entranceX,
    entranceZ: HALF_D + 0.55,
    secondaryDoorX,
    porchY: BLD.porchY,
    porches: {
      x0: LEFT,
      x1: RIGHT + 0.5,
      z0: BLD.landingZ,
      z1: STEPS_END_Z,
      y: BLD.porchY,
    },
    mainCanopy,
    secondaryCanopy,
    update(time: number) {
      beaconMat.emissiveIntensity = 1.0 + Math.pow(Math.max(0, Math.sin(time * 2.6)), 6) * 3.2;
    },
  };
}
