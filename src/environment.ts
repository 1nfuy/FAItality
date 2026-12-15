// Surrounding campus plaza: pavers, sidewalk, street, planters, benches, trees.
import * as THREE from 'three';
import { GameTextures, TILE, makeRng, Rng } from './textures';
import { LANES, WORLD } from './layout';

export interface Environment {
  group: THREE.Group;
  skyMesh: THREE.Mesh;
  update(time: number): void;
}

export function createEnvironment(tex: GameTextures): Environment {
  const group = new THREE.Group();
  group.name = 'CampusPlaza';
  const rng = makeRng(424242);

  // -------------------------------------------------------------------------
  // Materials
  // -------------------------------------------------------------------------
  const planterMat = new THREE.MeshStandardMaterial({
    map: tex.planterMap,
    bumpMap: tex.planterBump,
    bumpScale: 0.3,
    roughness: 0.9,
    metalness: 0,
    envMapIntensity: 0.3,
  });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x554537, roughness: 1 });
  const benchWoodMat = new THREE.MeshStandardMaterial({ color: 0xc79a5e, roughness: 0.62, metalness: 0.0, envMapIntensity: 0.35 });
  const steelDark = new THREE.MeshStandardMaterial({ color: 0x23262a, roughness: 0.5, metalness: 0.6, envMapIntensity: 0.7 });
  const concreteMat = new THREE.MeshStandardMaterial({ map: tex.concreteMap, roughness: 0.9, envMapIntensity: 0.3 });
  const curbMat = new THREE.MeshStandardMaterial({ map: tex.concreteMap, color: 0xd2d0ca, roughness: 0.9, envMapIntensity: 0.3 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b5847, roughness: 0.95 });
  const foliageMats = [
    new THREE.MeshStandardMaterial({ color: 0x507d3f, roughness: 0.88, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0x5f8f48, roughness: 0.88, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0x44713a, roughness: 0.88, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0x6e9c50, roughness: 0.88, flatShading: true }),
  ];
  const coniferMats = [
    new THREE.MeshStandardMaterial({ color: 0x2f5a3f, roughness: 0.9, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0x3c6b49, roughness: 0.9, flatShading: true }),
  ];
  const grassMats = [
    new THREE.MeshStandardMaterial({ color: 0x7e9a50, roughness: 0.95, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0x99ab5f, roughness: 0.95, flatShading: true }),
    new THREE.MeshStandardMaterial({ color: 0x6a8a45, roughness: 0.95, flatShading: true }),
  ];
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x9a9a97, roughness: 0.92, flatShading: true });
  const markingMat = new THREE.MeshStandardMaterial({ color: 0xe9e6dc, roughness: 0.8 });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff4d8, emissive: 0xffe7b0, emissiveIntensity: 1.1, roughness: 0.4 });

  // -------------------------------------------------------------------------
  // Ground: lawn base, plaza pavers, sidewalk, road, far sidewalk
  // -------------------------------------------------------------------------
  function groundPatch(
    w: number, d: number, cx: number, cz: number, y: number,
    source: THREE.Texture, tile: number, opts: { color?: number; roughness?: number; bump?: THREE.Texture } = {},
  ): THREE.Mesh {
    const t = source.clone();
    t.repeat.set(w / tile, d / tile);
    t.needsUpdate = true;
    const mat = new THREE.MeshStandardMaterial({
      map: t,
      color: opts.color ?? 0xffffff,
      roughness: opts.roughness ?? 0.88,
      metalness: 0,
      envMapIntensity: 0.3,
    });
    if (opts.bump) {
      // clone bump separately with same repeat
      mat.bumpScale = 0.4;
      const bt = opts.bump.clone();
      bt.repeat.set(w / tile, d / tile);
      bt.needsUpdate = true;
      mat.bumpMap = bt;
    }
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(cx, y, cz);
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }

  // huge background lawn
  groundPatch(340, 340, 0, 20, -0.05, tex.lawnMap, TILE.lawn, { roughness: 1, color: 0xd9e2cc });
  // side lawns beside / behind the building
  groundPatch(20.7, 22, -34.7, -3, -0.012, tex.lawnMap, TILE.lawn);
  groundPatch(20.7, 22, 34.7, -3, -0.012, tex.lawnMap, TILE.lawn);
  groundPatch(90, 18, 0, -17, -0.012, tex.lawnMap, TILE.lawn);

  // main plaza (large pale granite pavers)
  groundPatch(90, 23, 0, 19.5, 0, tex.paversMap, TILE.pavers, { bump: tex.paversBump, roughness: 0.82, color: 0xdcd7ce });
  // sidewalk in front of the plaza
  groundPatch(124, 3.5, 0, 32.75, 0.006, tex.sidewalkMap, TILE.sidewalk, { bump: tex.sidewalkBump });
  // far sidewalk across the street
  groundPatch(124, 3.0, 0, 46.3, 0.006, tex.sidewalkMap, TILE.sidewalk, { bump: tex.sidewalkBump });

  // -------------------------------------------------------------------------
  // Coloured wayfinding chevrons painted along each walk lane
  // -------------------------------------------------------------------------
  {
    const chev = new THREE.Shape();
    chev.moveTo(0.62, 0);
    chev.lineTo(-0.26, 0.52);
    chev.lineTo(-0.5, 0.52);
    chev.lineTo(0.12, 0);
    chev.lineTo(-0.5, -0.52);
    chev.lineTo(-0.26, -0.52);
    chev.closePath();
    const chevGeo = new THREE.ShapeGeometry(chev);
    for (const lane of LANES) {
      const mat = new THREE.MeshBasicMaterial({
        color: lane.color,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const pts = lane.points;
      // sample the polyline at a fixed spacing, keeping only the plaza stretch
      const spacing = 2.7;
      let nextAt = 0.8;
      let travelled = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const segLen = Math.hypot(b.x - a.x, b.z - a.z);
        if (segLen < 1e-4) continue;
        const dx = (b.x - a.x) / segLen;
        const dz = (b.z - a.z) / segLen;
        while (nextAt <= travelled + segLen) {
          const t = nextAt - travelled;
          const x = a.x + dx * t;
          const z = a.z + dz * t;
          if (z <= 30.3 && z >= 12.4 && Math.abs(x) <= 44.2) {
            const m = new THREE.Mesh(chevGeo, mat);
            m.position.set(x, 0.022, z);
            m.rotation.set(-Math.PI / 2, 0, Math.atan2(-dz, dx));
            m.renderOrder = 1;
            group.add(m);
          }
          nextAt += spacing;
        }
        travelled += segLen;
      }
    }
  }

  // road
  groundPatch(140, 10.0, 0, 39.8, 0.0, tex.asphaltMap, TILE.asphalt, { roughness: 0.95 });
  // kerbs
  {
    const curbGeo = new THREE.BoxGeometry(124, 0.16, 0.32);
    const c1 = new THREE.Mesh(curbGeo, curbMat);
    c1.position.set(0, 0.05, 34.65);
    c1.receiveShadow = true;
    c1.castShadow = true;
    group.add(c1);
    const c2 = new THREE.Mesh(curbGeo, curbMat);
    c2.position.set(0, 0.05, 44.95);
    c2.receiveShadow = true;
    group.add(c2);
  }
  // road markings: dashed centre line + zebra crossing at the south lane
  {
    const dashGeo = new THREE.PlaneGeometry(2.2, 0.14);
    for (let x = -58; x <= 58; x += 4.2) {
      if (x > -2 && x < 8) continue; // leave room for the crossing
      const dash = new THREE.Mesh(dashGeo, markingMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(x, 0.012, 39.8);
      dash.receiveShadow = true;
      group.add(dash);
    }
    const stripeGeo = new THREE.PlaneGeometry(0.52, 9.4);
    for (let k = 0; k < 6; k++) {
      const stripe = new THREE.Mesh(stripeGeo, markingMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(0.15 + k * 0.92, 0.012, 39.8);
      stripe.receiveShadow = true;
      group.add(stripe);
    }
  }

  // -------------------------------------------------------------------------
  // Planters with ornamental grasses and shrubs
  // -------------------------------------------------------------------------
  function addPlantClump(g: THREE.Object3D, x: number, y: number, z: number, scale: number, kind: Rng) {
    const n = 5 + ((kind() * 4) | 0);
    for (let i = 0; i < n; i++) {
      const h = (0.45 + kind() * 0.55) * scale;
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.035 * scale, h, 5), grassMats[(kind() * grassMats.length) | 0]);
      blade.position.set(x + (kind() - 0.5) * 0.3 * scale, y + h / 2, z + (kind() - 0.5) * 0.3 * scale);
      blade.rotation.z = (kind() - 0.5) * 0.6;
      blade.rotation.x = (kind() - 0.5) * 0.5;
      blade.castShadow = true;
      g.add(blade);
    }
  }

  function makePlanter(cx: number, cz: number, w: number, d: number, h = 0.56, seed = 1, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    g.rotation.y = rotY;
    const t = 0.22;
    const wall = (bw: number, bd: number, x: number, z: number) => {
      const geo = new THREE.BoxGeometry(bw, h, bd);
      // scale uv via material-less approach: use a cloned mesh material with planter texture repeated manually
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(bw, bd) / TILE.planter, uv.getY(i) * h / TILE.planter);
      const m = new THREE.Mesh(geo, planterMat);
      m.position.set(x, h / 2, z);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
    };
    wall(w, t, 0, d / 2 - t / 2);
    wall(w, t, 0, -d / 2 + t / 2);
    wall(t, d - 2 * t, w / 2 - t / 2, 0);
    wall(t, d - 2 * t, -w / 2 + t / 2, 0);
    // soil
    const soil = new THREE.Mesh(new THREE.BoxGeometry(w - 0.36, 0.1, d - 0.36), soilMat);
    soil.position.set(0, h - 0.16, 0);
    g.add(soil);
    // planting
    const r = makeRng(seed * 7919 + 13);
    const innerW = w - 0.7;
    const count = Math.max(2, Math.round(innerW / 0.8));
    for (let i = 0; i < count; i++) {
      const px = -innerW / 2 + (i + 0.5) * (innerW / count) + (r() - 0.5) * 0.2;
      if (r() < 0.55) {
        addPlantClump(g, px, h - 0.1, (r() - 0.5) * (d - 0.8), 0.95 + r() * 0.35, r);
      } else {
        const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24 + r() * 0.12, 1), foliageMats[(r() * foliageMats.length) | 0]);
        bush.position.set(px, h + 0.08, (r() - 0.5) * (d - 0.8));
        bush.scale.y = 0.9;
        bush.castShadow = true;
        g.add(bush);
        addPlantClump(g, px + 0.18, h - 0.1, (r() - 0.5) * (d - 0.8), 0.7, r);
      }
    }
    group.add(g);
    return g;
  }

  // road-side planters and plaza accents
  makePlanter(-34.0, 29.6, 6.2, 1.1, 0.56, 1);
  makePlanter(-25.6, 29.6, 4.6, 1.1, 0.56, 2);
  makePlanter(10.5, 29.6, 5.4, 1.1, 0.56, 3);
  makePlanter(20.5, 29.6, 6.2, 1.1, 0.56, 4);
  makePlanter(32.0, 29.6, 5.0, 1.1, 0.56, 5);
  makePlanter(-36.4, 13.2, 2.8, 1.1, 0.56, 6);
  makePlanter(34.5, 12.4, 4.2, 1.1, 0.56, 7);
  makePlanter(-19.0, 13.0, 2.6, 1.1, 0.56, 8);
  makePlanter(9.5, 14.8, 2.4, 1.1, 0.56, 9);

  // -------------------------------------------------------------------------
  // Benches
  // -------------------------------------------------------------------------
  function makeBench(x: number, z: number, rotY: number) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const wood = new THREE.MeshStandardMaterial({ color: 0xc09258, roughness: 0.6 });
    // steel legs / side frames
    for (const sx of [-0.78, 0.78]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.46, 0.52), steelDark);
      frame.position.set(sx, 0.23, 0);
      frame.castShadow = true;
      g.add(frame);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.52, 0.07), steelDark);
      back.position.set(sx, 0.68, -0.26);
      back.rotation.x = -0.16;
      back.castShadow = true;
      g.add(back);
    }
    // seat slats
    for (let k = 0; k < 4; k++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.045, 0.11), wood);
      slat.position.set(0, 0.47, -0.19 + k * 0.125);
      slat.castShadow = true;
      slat.receiveShadow = true;
      g.add(slat);
    }
    // backrest slats
    for (let k = 0; k < 3; k++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.04), wood);
      slat.position.set(0, 0.6 + k * 0.16, -0.275 - k * 0.028);
      slat.rotation.x = -0.16;
      slat.castShadow = true;
      g.add(slat);
    }
    group.add(g);
  }
  makeBench(-17.0, 28.2, Math.PI);
  makeBench(24.9, 28.3, Math.PI);
  makeBench(-34.8, 15.3, Math.PI / 2);
  makeBench(39.8, 16.2, -Math.PI / 2);

  // -------------------------------------------------------------------------
  // Trees
  // -------------------------------------------------------------------------
  function makeTree(x: number, z: number, height: number, r: Rng, opts: { pit?: boolean; scale?: number } = {}) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const s = opts.scale ?? 1;
    const trunkH = height * 0.42;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.24 * s, trunkH, 9), trunkMat);
    trunk.position.y = trunkH / 2;
    trunk.castShadow = true;
    g.add(trunk);
    // main branches
    const tops: THREE.Vector3[] = [];
    for (let b = 0; b < 4; b++) {
      const ang = (b / 4) * Math.PI * 2 + r() * 0.8;
      const len = height * (0.28 + r() * 0.12);
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * s, 0.1 * s, len, 7), trunkMat);
      br.position.set(Math.cos(ang) * len * 0.28, trunkH + len * 0.32, Math.sin(ang) * len * 0.28);
      br.rotation.z = -Math.cos(ang) * 0.55;
      br.rotation.x = Math.sin(ang) * 0.55;
      br.castShadow = true;
      g.add(br);
      tops.push(new THREE.Vector3(Math.cos(ang) * len * 0.5, trunkH + len * 0.56, Math.sin(ang) * len * 0.5));
    }
    // foliage blobs
    const blobs = 7 + ((r() * 3) | 0);
    for (let i = 0; i < blobs; i++) {
      const rad = (1.0 + r() * 0.9) * s * (height / 7.5);
      const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(rad, 1), foliageMats[(r() * foliageMats.length) | 0]);
      const t = tops[i % tops.length];
      const spread = 1.3 * s * (height / 7.5);
      blob.position.set(
        t.x + (r() - 0.5) * spread,
        t.y + (r() - 0.25) * 0.9 * s * (height / 7.5),
        t.z + (r() - 0.5) * spread,
      );
      blob.rotation.set(r() * 3, r() * 3, r() * 3);
      blob.scale.set(1, 0.82 + r() * 0.2, 1);
      blob.castShadow = true;
      blob.receiveShadow = false;
      g.add(blob);
    }
    if (opts.pit) {
      const pit = new THREE.Mesh(new THREE.CircleGeometry(0.95 * s, 16), soilMat);
      pit.rotation.x = -Math.PI / 2;
      pit.position.y = 0.014;
      g.add(pit);
    }
    group.add(g);
    return g;
  }

  function makeConifer(x: number, z: number, height: number, r: Rng) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const trunkH = height * 0.14;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, trunkH, 7), trunkMat);
    trunk.position.y = trunkH / 2;
    trunk.castShadow = true;
    g.add(trunk);
    const tiers = 4;
    for (let i = 0; i < tiers; i++) {
      const t = i / tiers;
      const rad = height * (0.26 - t * 0.17);
      const th = height * (0.36 - t * 0.05);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(rad, th, 8), coniferMats[i % 2]);
      cone.position.y = trunkH + height * 0.1 + t * height * 0.66 + th * 0.35;
      cone.rotation.y = r() * 2;
      cone.castShadow = true;
      g.add(cone);
    }
    group.add(g);
    return g;
  }

  // --- left corner conifer bed (as in photo 3) ---
  {
    const bx = -35.1, bz = 6.8, bw = 5.0, bd = 8.0;
    // border kerb
    const kerbH = 0.09;
    const kf = (w: number, d: number, x: number, z: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, kerbH, d), curbMat);
      m.position.set(x, kerbH / 2, z);
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
    };
    kf(bw + 0.16, 0.16, bx, bz - bd / 2);
    kf(bw + 0.16, 0.16, bx, bz + bd / 2);
    kf(0.16, bd, bx - bw / 2, bz);
    kf(0.16, bd, bx + bw / 2, bz);
    const soil = new THREE.Mesh(new THREE.PlaneGeometry(bw, bd), new THREE.MeshStandardMaterial({ map: tex.lawnMap, color: 0x8a7a60, roughness: 1 }));
    soil.rotation.x = -Math.PI / 2;
    soil.position.set(bx, 0.03, bz);
    soil.receiveShadow = true;
    group.add(soil);
    makeConifer(-35.5, 4.9, 5.4, rng);
    makeConifer(-36.4, 8.0, 4.0, rng);
    makeConifer(-34.0, 9.5, 3.1, rng);
    makeConifer(-33.7, 6.4, 2.5, rng);
    // boulder
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), rockMat);
    rock.position.set(-36.6, 0.4, 10.1);
    rock.scale.set(1.25, 0.72, 0.95);
    rock.rotation.y = 0.5;
    rock.castShadow = true;
    group.add(rock);
    // low shrubs
    const r2 = makeRng(771);
    for (let i = 0; i < 7; i++) {
      const sh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24 + r2() * 0.16, 1), foliageMats[(r2() * 4) | 0]);
      sh.position.set(bx + (r2() - 0.5) * (bw - 1), 0.2, bz + (r2() - 0.5) * (bd - 1));
      sh.castShadow = true;
      group.add(sh);
    }
  }

  // --- right side lawn trees ---
  makeTree(31.5, 3.4, 6.5, rng);
  makeTree(41.0, 3.0, 7.8, rng);
  makeTree(43.5, 13.0, 8.2, rng);
  // --- big foreground tree on the right of the plaza (photo 3) ---
  makeTree(38.4, 23.8, 9.0, rng, { pit: true });
  // --- left edge trees ---
  makeTree(-41.8, 5.2, 8.4, rng);
  makeTree(-43.6, 22.5, 7.0, rng, { pit: true });
  // --- street trees along the sidewalk ---
  for (const [tx, th] of [[-36.5, 6.6], [-19.5, 7.2], [14.8, 6.4], [26.8, 7.0], [38.8, 6.6]] as const) {
    makeTree(tx, 32.9, th, rng, { pit: true, scale: 0.86 });
  }
  // --- far-side street & park trees ---
  for (const [tx, tz, th] of [
    [-44, 46.2, 8.0], [-34, 47.0, 9.2], [-20.5, 46.6, 7.6], [-9, 47.4, 8.8],
    [8.8, 46.9, 7.8], [21, 46.6, 9.0], [33, 47.2, 8.2], [43.5, 46.4, 7.4],
  ] as const) {
    makeTree(tx, tz, th, rng, { pit: true });
  }
  // --- distant background tree line (beyond the street) ---
  for (let i = 0; i < 16; i++) {
    const tx = -78 + i * 10.5 + (rng() - 0.5) * 5;
    const tz = 58 + rng() * 16;
    makeTree(tx, tz, 10 + rng() * 6, rng, { scale: 1.35 });
  }
  // trees behind the building
  for (const [tx, tz, th] of [[-38, -14, 9], [-18, -16, 10], [6, -15, 9], [30, -14, 10.5], [42, -12, 8]] as const) {
    makeTree(tx, tz, th, rng);
  }

  // -------------------------------------------------------------------------
  // Street furniture: streetlights, concrete blocks, parked cars
  // -------------------------------------------------------------------------
  function makeStreetlight(x: number, z: number, armDir: number) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.45, 12), steelDark);
    base.position.y = 0.225;
    base.castShadow = true;
    g.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 6.0, 12), steelDark);
    pole.position.y = 3.2;
    pole.castShadow = true;
    g.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 1.7), steelDark);
    arm.position.set(0, 6.15, armDir * 0.8);
    arm.castShadow = true;
    g.add(arm);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.8), steelDark);
    head.position.set(0, 6.1, armDir * 1.55);
    g.add(head);
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.025, 0.66), lampMat);
    glow.position.set(0, 6.055, armDir * 1.55);
    g.add(glow);
    group.add(g);
  }
  makeStreetlight(-27.5, 33.4, 1);
  makeStreetlight(15.5, 33.4, 1);
  makeStreetlight(41.5, 33.4, 1);
  makeStreetlight(-36.0, 45.6, -1);
  makeStreetlight(8.0, 45.6, -1);
  makeStreetlight(30.0, 45.6, -1);

  // concrete anti-parking blocks (photo 3)
  function makeBlock(x: number, z: number, rot: number) {
    const geo = new THREE.BoxGeometry(0.95, 0.74, 0.46);
    const m = new THREE.Mesh(geo, planterMat);
    m.position.set(x, 0.37, z);
    m.rotation.y = rot;
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.99, 0.05, 0.5), concreteMat);
    top.position.set(x, 0.765, z);
    top.rotation.y = rot;
    group.add(top);
  }
  makeBlock(-8.2, 32.0, 0.12);
  makeBlock(10.2, 32.05, -0.1);
  makeBlock(19.8, 32.0, 0.06);
  makeBlock(-38.5, 32.0, -0.05);

  // simple low-poly parked cars on the far lane
  function makeCar(x: number, z: number, rot: number, color: number) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.5, envMapIntensity: 0.8 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x1f2a33, roughness: 0.15, metalness: 0.6, envMapIntensity: 1.0 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.62, 1.78), bodyMat);
    body.position.y = 0.62;
    body.castShadow = true;
    g.add(body);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.52, 1.6), bodyMat);
    cabin.position.set(-0.15, 1.15, 0);
    cabin.castShadow = true;
    g.add(cabin);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.34, 1.46), glassMat);
    glass.position.set(-0.15, 1.16, 0);
    g.add(glass);
    const wheelGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.24, 14);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1a1b1d, roughness: 0.9 });
    for (const [wx, wz] of [[-1.35, 0.82], [1.35, 0.82], [-1.35, -0.82], [1.35, -0.82]] as const) {
      const wheel = new THREE.Mesh(wheelGeo, wheelMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.33, wz);
      wheel.castShadow = true;
      g.add(wheel);
    }
    group.add(g);
  }
  makeCar(-27.0, 42.7, 0, 0xb7bcc2);
  makeCar(31.0, 42.7, Math.PI, 0x7f3a38);
  makeCar(-45.0, 42.7, 0, 0x3d5568);

  // -------------------------------------------------------------------------
  // Sky dome
  // -------------------------------------------------------------------------
  const skyMat = new THREE.MeshBasicMaterial({ map: tex.skyMap, side: THREE.BackSide, fog: false, depthWrite: false });
  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(420, 48, 24), skyMat);
  skyMesh.renderOrder = -10;
  group.add(skyMesh);

  return {
    group,
    skyMesh,
    update(_time: number) {
      /* static environment */
    },
  };
}

export { WORLD };
