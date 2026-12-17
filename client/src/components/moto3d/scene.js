// Monde 3D de Moto Rush : lit l'état de la simulation (jamais l'inverse) et le dessine.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { h, noise2, clamp, lerp, asphaltTexture, glowTexture, windowTexture, skyTexture, ROAD_TILE } from './util.js';
import { makeBike, makeVehicle, vehicleKind, vehicleColor, makeBarrier, makeCone, makeOil, makeGantry } from './models.js';

export const LANE = 2.4;                 // largeur d'une voie en mètres : la simulation compte en voies
const VIEW = 300;                        // distance de dessin
const SEG = 40, NSEG = 9;                // segments de terrain recyclés

export const MOODS = {
  morning: {
    sky: [[0, '#3f86d6'], [0.5, '#8fc3ec'], [0.78, '#dcecf5'], [1, '#f4efe0']], fog: '#cfe2ee', fogN: 60, fogF: 290,
    hemi: ['#e4f2ff', '#7a8461', 1.25], sun: ['#fff0cf', 2.3, [-30, 40, -20]], tint: '#ffffff', sea: '#2d8fb6', glow: 0, windows: 0, lamps: 0, bikeLight: 0, exposure: 1.05,
  },
  sunset: {
    sky: [[0, '#1f2f6a'], [0.42, '#6b4a8c'], [0.7, '#e58a78'], [0.9, '#ffbe7a'], [1, '#ffd9a0']], fog: '#c98a8a', fogN: 50, fogF: 270,
    hemi: ['#c8a1c8', '#4c4036', 0.9], sun: ['#ffb070', 2.1, [40, 9, -60]], tint: '#f2d3c8', sea: '#35607f', glow: 1, windows: 0.55, lamps: 0.7, bikeLight: 0.8, exposure: 1.0,
  },
  night: {
    sky: [[0, '#020611'], [0.5, '#0a1530'], [0.85, '#1c315e'], [1, '#2c4678']], fog: '#0d1a36', fogN: 40, fogF: 260,
    hemi: ['#6f88c8', '#1c2236', 1.5], sun: ['#8fb0f0', 1.6, [-25, 35, -40]], tint: '#a3b6e0', sea: '#0b2038', glow: 1, windows: 1, lamps: 1, bikeLight: 1.1, exposure: 1.0,
  },
};
export { moodForLevel } from './mood.js';
import { moodForLevel } from './mood.js';

// relief : gauche = colline + falaises, droite = plage puis mer
const hillY = (d, a) => { if (d <= 0) return 0; const n = noise2(d * 0.06, a * 0.012), b = noise2(d * 0.2, a * 0.05); return d * 0.13 + Math.max(0, d - 10) * (0.45 + 0.7 * n) + b * 1.6 * Math.min(1, d / 12); };
const seaY = (d, a) => (d <= 0 ? 0 : Math.max(-2.6, -d * 0.16 - noise2(d * 0.1, a * 0.03) * 0.6));
export const terrainY = (x, a) => (x < 0 ? hillY(-x - 5.9, a) : seaY(x - 5.9, a));

export async function createWorld(canvas, { level = 1, glbUrl = null } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
  const maxDpr = Math.min(window.devicePixelRatio || 1, 1.6); let dpr = maxDpr;
  renderer.setPixelRatio(dpr); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const aniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(65, 9 / 16, 0.1, 700);
  const hemi = new THREE.HemisphereLight('#fff', '#444', 1), sun = new THREE.DirectionalLight('#fff', 2); scene.add(hemi, sun, sun.target);
  const rim = new THREE.PointLight('#ffb27a', 0, 14, 1.6); rim.position.set(0, 3.2, 3.6); scene.add(rim);
  const glow = glowTexture();

  // ciel + soleil/lune + étoiles
  const skyTex = Object.fromEntries(Object.entries(MOODS).map(([k, m]) => [k, skyTexture(m.sky)]));
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTex.morning, side: THREE.BackSide, fog: false, depthWrite: false });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(520, 24, 16), skyMat); sky.renderOrder = -10; scene.add(sky);
  const sunSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#fff2c0', fog: false, depthWrite: false, blending: THREE.AdditiveBlending })); sunSpr.scale.set(130, 130, 1); scene.add(sunSpr);
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(15, 32), new THREE.MeshBasicMaterial({ color: '#fff6dc', fog: false, depthWrite: false })); scene.add(sunDisc);
  const starsGeo = new THREE.BufferGeometry(), sp = new Float32Array(600 * 3);
  for (let i = 0; i < 600; i++) { const u = Math.random() * Math.PI * 2, v = Math.random() * 0.45 + 0.03, r = 480; sp[i * 3] = Math.cos(u) * Math.cos(v) * r; sp[i * 3 + 1] = Math.sin(v) * r; sp[i * 3 + 2] = Math.sin(u) * Math.cos(v) * r; }
  starsGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const stars = new THREE.Points(starsGeo, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, color: '#dfe8ff', fog: false, transparent: true, opacity: 0.85 })); scene.add(stars);

  // route
  const roadTex = asphaltTexture(aniso); roadTex.repeat.set(1, 420 / ROAD_TILE);
  const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, bumpMap: roadTex, bumpScale: 1.4, roughness: 0.88, metalness: 0 });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 420), roadMat); road.rotation.x = -Math.PI / 2; road.position.set(0, 0, -190); scene.add(road);

  // terrain recyclé (gauche : colline ; droite : plage)
  const terrMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: false });
  const terr = [];
  const COLS = 14;
  for (let i = 0; i < NSEG; i++) for (const side of [-1, 1]) {
    const geo = new THREE.PlaneGeometry(60, SEG, COLS, 8); geo.rotateX(-Math.PI / 2);
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3));
    const m = new THREE.Mesh(geo, terrMat); m.userData = { side, idx: -1e9 }; m.frustumCulled = false; scene.add(m); terr.push(m);
  }
  const col = new THREE.Color();
  function fillTerrain(m, idx) {
    const { side } = m.userData, pos = m.geometry.attributes.position, c = m.geometry.attributes.color;
    for (let i = 0; i < pos.count; i++) {
      const u = (i % (COLS + 1)) / COLS, r = Math.floor(i / (COLS + 1)) / 8;            // u : 0..1 vers l'extérieur, r : 0..1 en profondeur
      const dOut = u * u * 60 + 0.6, x = side * (4.4 + dOut), a = idx * SEG + r * SEG;
      const y = terrainY(x, a);
      pos.setXYZ(i, x, y - 0.02, -(r * SEG));
      if (side < 0) { // herbe et roche
        const n = noise2(x * 0.3, a * 0.2), rock = clamp((y - 5) / 8 + n * 0.3, 0, 1);
        col.setRGB(0.18 + n * 0.1, 0.34 + n * 0.12, 0.13 + n * 0.05); col.lerp(new THREE.Color(0.42, 0.38, 0.33), rock); if (dOut < 1.6) col.setRGB(0.4, 0.38, 0.33);
      } else { // sable puis fond marin
        const dd = x - 5.9, wet = clamp(-y / 1.8, 0, 1); col.setRGB(0.78, 0.7, 0.5); col.lerp(new THREE.Color(0.25, 0.4, 0.4), wet); if (dd > 3 && dd < 8) col.lerp(new THREE.Color(0.3, 0.42, 0.22), clamp((dd - 3) / 2, 0, 0.7) * (1 - wet));
      }
      c.setXYZ(i, col.r, col.g, col.b);
    }
    pos.needsUpdate = true; c.needsUpdate = true; m.geometry.computeVertexNormals(); m.userData.idx = idx;
  }
  const seaMat = new THREE.MeshStandardMaterial({ color: '#2d8fb6', roughness: 0.18, metalness: 0.35, transparent: true, opacity: 0.94 });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), seaMat); sea.rotation.x = -Math.PI / 2; sea.position.set(456, -1.55, -300); scene.add(sea);

  // glissières métalliques (une rangée fusionnée par côté, décalée en continu) + catadioptres
  const steel = new THREE.MeshStandardMaterial({ color: '#aeb9c2', roughness: 0.3, metalness: 0.85 });
  const railParts = [], PITCH = 6, NR = 56;
  for (let k = 0; k < NR; k++) {
    const z = -k * PITCH + 18;
    const beam = new THREE.BoxGeometry(0.1, 0.3, PITCH - 0.06); beam.translate(0, 0.62, z - PITCH / 2); railParts.push(beam);
    const beam2 = new THREE.BoxGeometry(0.06, 0.12, PITCH - 0.06); beam2.translate(0.03, 0.62, z - PITCH / 2); railParts.push(beam2);
    for (const pz of [0, 3]) { const post = new THREE.BoxGeometry(0.1, 0.78, 0.1); post.translate(0.12, 0.39, z - pz); railParts.push(post); }
  }
  const railGeo = mergeGeometries(railParts);
  const railL = new THREE.Mesh(railGeo, steel), railR = new THREE.Mesh(railGeo, steel); railL.position.x = -5.1; railR.position.x = 5.1;
  railL.frustumCulled = railR.frustumCulled = false; scene.add(railL, railR);

  // lampadaires (fusionnés) + halos + flaques de lumière
  const LPITCH = 30, NL = 12, lampParts = [], poolParts = [], glowPts = [];
  for (let k = 0; k < NL; k++) {
    const z = -k * LPITCH + 20;
    const pole = new THREE.CylinderGeometry(0.07, 0.1, 8, 8); pole.translate(0, 4, z); lampParts.push(pole);
    const arm = new THREE.BoxGeometry(2.2, 0.1, 0.1); arm.translate(1.0, 8.0, z); lampParts.push(arm);
    const head = new THREE.BoxGeometry(0.7, 0.14, 0.3); head.translate(2.0, 7.95, z); lampParts.push(head);
    glowPts.push(2.0, 7.85, z);
    const pool = new THREE.PlaneGeometry(6, 12); pool.rotateX(-Math.PI / 2); pool.translate(1.8, 0.04, z); poolParts.push(pool);
  }
  const lampMat = new THREE.MeshStandardMaterial({ color: '#6b7680', roughness: 0.5, metalness: 0.7 });
  const lampGeo = mergeGeometries(lampParts);
  const mirror = (o, x) => { o.position.x = x; if (x > 0) o.scale.x = -1; o.frustumCulled = false; return o; };
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(glowPts, 3));
  const glowMat = new THREE.PointsMaterial({ map: glow, size: 6, sizeAttenuation: true, color: '#ffd9a0', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
  const poolGeo = mergeGeometries(poolParts), poolMat = new THREE.MeshBasicMaterial({ map: glow, color: '#ffcf8a', transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false });
  const lampGroup = new THREE.Group(); lampGroup.add(mirror(new THREE.Mesh(lampGeo, lampMat), -5.9), mirror(new THREE.Mesh(lampGeo, lampMat), 5.9));
  const glowGroup = new THREE.Group(); glowGroup.add(mirror(new THREE.Points(lg, glowMat), -5.9), mirror(new THREE.Points(lg, glowMat), 5.9), mirror(new THREE.Mesh(poolGeo, poolMat), -5.9), mirror(new THREE.Mesh(poolGeo, poolMat), 5.9));
  scene.add(lampGroup, glowGroup);

  // arbres (instances) : positions déterministes par indice absolu
  const NT = 150, treeCrown = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 3.2, 8), new THREE.MeshStandardMaterial({ color: '#2f6a3a', roughness: 0.9 }), NT);
  const treeTrunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.18, 1.6, 6), new THREE.MeshStandardMaterial({ color: '#4d3626', roughness: 1 }), NT);
  treeCrown.frustumCulled = treeTrunk.frustumCulled = false; scene.add(treeCrown, treeTrunk);
  const TSP = 4.2, dm = new THREE.Object3D(), tcol = new THREE.Color();
  // maisons et petits immeubles sur la colline
  const winDay = windowTexture(false), winLit = windowTexture(true);
  const houseMat = new THREE.MeshStandardMaterial({ map: winDay, emissiveMap: winLit, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.85 });
  const NH = 26, houses = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), houseMat, NH), roofs = new THREE.InstancedMesh(new THREE.ConeGeometry(0.75, 0.5, 4), new THREE.MeshStandardMaterial({ color: '#a8472f', roughness: 0.8 }), NH);
  houses.frustumCulled = roofs.frustumCulled = false; scene.add(houses, roofs);
  const HSP = 24;
  // skyline lointaine (fixe, fait partie du décor d'horizon)
  const skyGeo = new THREE.BoxGeometry(1, 1, 1), skylineMat = new THREE.MeshStandardMaterial({ map: winDay, emissiveMap: winLit, emissive: '#ffffff', emissiveIntensity: 0, color: '#8aa0b8', roughness: 0.9, fog: true });
  const NB = 90, skyline = new THREE.InstancedMesh(skyGeo, skylineMat, NB);
  for (let i = 0; i < NB; i++) { const x = -40 + (i / NB) * 330 + h(i, 5) * 3, w = 5 + h(i, 6) * 9, hh = 12 + Math.pow(h(i, 7), 2.2) * 70, d = 5 + h(i, 8) * 8; dm.position.set(x, hh / 2 - 2, -420 - h(i, 9) * 40); dm.scale.set(w, hh, d); dm.updateMatrix(); skyline.setMatrixAt(i, dm.matrix); tcol.setHSL(0.6, 0.18, 0.4 + h(i, 10) * 0.25); skyline.setColorAt(i, tcol); }
  skyline.frustumCulled = false; scene.add(skyline);

  // objets de circulation
  const poolOf = (make, n) => Array.from({ length: n }, () => { const o = make(); o.visible = false; scene.add(o); return o; });
  const vehPool = {}; for (const k of ['truck', 'van', 'sedan']) vehPool[k] = {}; // par couleur, créés à la demande
  const vehFree = { truck: [], van: [], sedan: [] }, vehUsed = [];
  const getVeh = (kind, color) => { const key = kind + color; const f = vehFree[kind].findIndex((v) => v.userData.key === key); if (f >= 0) return vehFree[kind].splice(f, 1)[0]; const v = makeVehicle(kind, color); v.userData.key = key; v.userData.kind = kind; scene.add(v); return v; };
  const barriers = poolOf(makeBarrier, 8), cones = poolOf(makeCone, 10), oils = poolOf(makeOil, 6);
  const gantry = makeGantry(); gantry.visible = false; scene.add(gantry);

  // moto
  const bike = makeBike(); scene.add(bike);
  const { flames } = bike.userData;
  const headBeam = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 26), new THREE.MeshBasicMaterial({ map: glow, color: '#fff2c8', transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false }));
  headBeam.rotation.x = -Math.PI / 2; headBeam.position.set(0, 0.05, -14); bike.add(headBeam);
  const tailGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#ff2a3a', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); tailGlow.scale.set(1.2, 0.7, 1); tailGlow.position.set(0, 0.95, 1.0); bike.add(tailGlow);
  // particules de boost
  const NP = 160, pg = new THREE.BufferGeometry(), ppos = new Float32Array(NP * 3), pvel = new Float32Array(NP * 3), plife = new Float32Array(NP);
  pg.setAttribute('position', new THREE.BufferAttribute(ppos, 3));
  const parts = new THREE.Points(pg, new THREE.PointsMaterial({ map: glow, size: 0.22, color: '#63c8ff', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true })); parts.frustumCulled = false; scene.add(parts);
  for (let i = 0; i < NP; i++) ppos[i * 3 + 1] = -50;
  let pHead = 0;

  // modèle GLB facultatif : /assets/moto/bike.glb (remplace la moto procédurale s'il existe et est valide)
  let glbLoaded = false;
  if (glbUrl) {
    try {
      const r = await fetch(glbUrl); const ct = r.headers.get('content-type') || '';
      if (r.ok && !ct.includes('html')) {
        const buf = await r.arrayBuffer(); if (new Uint32Array(buf.slice(0, 4))[0] === 0x46546c67) {
          const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
          const gltf = await new GLTFLoader().parseAsync(buf, ''); bike.userData.body.visible = false; gltf.scene.rotation.y = Math.PI; bike.add(gltf.scene); glbLoaded = true;
        }
      }
    } catch { /* modèle absent : on garde la moto procédurale */ }
  }

  // ------------------------------------------------------------------ ambiance
  let mood = null;
  function setMood(name) {
    if (mood === name) return; mood = name; const m = MOODS[name];
    skyMat.map = skyTex[name]; skyMat.needsUpdate = true;
    scene.fog = new THREE.Fog(m.fog, m.fogN, m.fogF); scene.background = new THREE.Color(m.fog);
    hemi.color.set(m.hemi[0]); hemi.groundColor.set(m.hemi[1]); hemi.intensity = m.hemi[2];
    sun.color.set(m.sun[0]); sun.intensity = m.sun[1]; sun.position.set(...m.sun[2]);
    terrMat.color.set(m.tint); roadMat.color.set(m.tint); seaMat.color.set(m.sea);
    renderer.toneMappingExposure = m.exposure;
    houseMat.emissiveIntensity = m.windows * 0.9; skylineMat.emissiveIntensity = m.windows * 1.1; skylineMat.color.set(name === 'night' ? '#4c5c7c' : '#8aa0b8');
    lampGroup.visible = true; glowGroup.visible = m.lamps > 0; glowMat.opacity = 0.8 * m.lamps; poolMat.opacity = 0.5 * m.lamps;
    rim.intensity = m.bikeLight * 6; rim.color.set(name === 'night' ? '#8fb2ff' : '#ffb27a');
    headBeam.material.opacity = name === 'night' ? 0.55 : name === 'sunset' ? 0.18 : 0;
    stars.visible = name === 'night'; stars.material.opacity = 0.85;
    const sp2 = name === 'night' ? [-120, 130, -420] : name === 'sunset' ? [140, 28, -440] : [-130, 150, -440];
    sunSpr.position.set(...sp2); sunDisc.position.set(...sp2); sunDisc.lookAt(0, 0, 0);
    sunDisc.material.color.set(name === 'night' ? '#e8f0ff' : name === 'sunset' ? '#ffb468' : '#fffbe8'); sunSpr.material.color.set(name === 'night' ? '#9fb8ff' : name === 'sunset' ? '#ff9c4a' : '#fff2c0');
    sunSpr.scale.setScalar(name === 'night' ? 60 : name === 'sunset' ? 130 : 110); sunDisc.scale.setScalar(name === 'night' ? 0.7 : 1);
  }
  setMood(moodForLevel(level));

  function resize(w, hgt) {
    renderer.setSize(w, hgt, false); camera.aspect = w / hgt;
    // champ horizontal à peu près constant : plus vertical sur un écran étroit
    const hfov = 78 * Math.PI / 180; camera.userData.baseFov = clamp((2 * Math.atan(Math.tan(hfov / 2) / camera.aspect)) * 180 / Math.PI, 52, 86); camera.updateProjectionMatrix();
  }

  // ------------------------------------------------------------------ image
  const tmpV = new THREE.Vector3();
  let wheelRot = 0, fpsAcc = 0, fpsN = 0, lastT = 0, fov = 65;
  function draw(sim, t, extra = 0, ctl = {}) {
    const dt = lastT ? Math.min(0.1, t - lastT) : 0.016; lastT = t;
    const Z = sim.z + extra, bx = sim.x * LANE;
    // terrain
    const si = Math.floor(Z / SEG) - 1;
    for (let i = 0; i < NSEG; i++) for (const side of [-1, 1]) {
      const idx = si + i, slot = ((idx % NSEG) + NSEG) % NSEG, mm = terr[slot * 2 + (side < 0 ? 0 : 1)];
      if (mm.userData.idx !== idx) fillTerrain(mm, idx); mm.position.z = -(idx * SEG - Z);
    }
    // route : la texture défile
    roadTex.offset.y = (Z / ROAD_TILE) % 1;
    // glissières et lampadaires
    const rz = Z % PITCH; railL.position.z = rz; railR.position.z = rz; const lz = Z % LPITCH; lampGroup.position.z = lz; glowGroup.position.z = lz;
    // arbres
    let k = 0; const t0 = Math.floor(Z / TSP) - 6;
    for (let i = 0; i < NT; i++) {
      const idx = t0 + i, side = h(idx, 1) < 0.78 ? -1 : 1; if (side > 0 && h(idx, 2) < 0.7) { dm.position.set(0, -99, 0); dm.scale.setScalar(0.001); dm.updateMatrix(); treeCrown.setMatrixAt(i, dm.matrix); treeTrunk.setMatrixAt(i, dm.matrix); continue; }
      const a = idx * TSP + h(idx, 3) * TSP, x = side * (6.8 + Math.pow(h(idx, 4), 1.4) * (side < 0 ? 38 : 4)), y = terrainY(x, a), s = 0.8 + h(idx, 5) * 1.3;
      if (side > 0 && y < -0.6) { dm.position.set(0, -99, 0); dm.scale.setScalar(0.001); dm.updateMatrix(); treeCrown.setMatrixAt(i, dm.matrix); treeTrunk.setMatrixAt(i, dm.matrix); continue; }
      dm.position.set(x, y + 0.8 * s, -(a - Z)); dm.rotation.set(0, 0, 0); dm.scale.set(s, s, s); dm.updateMatrix(); treeTrunk.setMatrixAt(i, dm.matrix);
      dm.position.y = y + (1.6 + 1.6 * 0.5 + 0.2) * s; dm.updateMatrix(); treeCrown.setMatrixAt(i, dm.matrix);
      tcol.setHSL(0.3 + h(idx, 6) * 0.06, 0.45, 0.22 + h(idx, 7) * 0.12); treeCrown.setColorAt(i, tcol); k++;
    }
    treeCrown.instanceMatrix.needsUpdate = treeTrunk.instanceMatrix.needsUpdate = true; if (treeCrown.instanceColor) treeCrown.instanceColor.needsUpdate = true;
    // maisons
    const h0 = Math.floor(Z / HSP) - 2;
    for (let i = 0; i < NH; i++) {
      const idx = h0 + i, a = idx * HSP + h(idx, 11) * HSP, x = -(17 + h(idx, 12) * 26), y = terrainY(x, a), w = 3 + h(idx, 13) * 4, hh = 2.6 + Math.pow(h(idx, 14), 2) * 6, d = 3 + h(idx, 15) * 3;
      const present = h(idx, 16) < 0.8; dm.rotation.set(0, (h(idx, 17) - 0.5) * 0.5, 0);
      dm.position.set(x, y + hh / 2 - 0.2, -(a - Z)); dm.scale.set(present ? w : 0.001, present ? hh : 0.001, present ? d : 0.001); dm.updateMatrix(); houses.setMatrixAt(i, dm.matrix);
      tcol.setHSL(0.08 + h(idx, 18) * 0.1, 0.12 + h(idx, 19) * 0.2, 0.62 + h(idx, 20) * 0.25); houses.setColorAt(i, tcol);
      dm.position.set(x, y + hh - 0.2 + 0.25, -(a - Z)); dm.rotation.y += Math.PI / 4; dm.scale.set(present ? w * 1.05 : 0.001, present ? 1 : 0.001, present ? d * 1.05 : 0.001); dm.updateMatrix(); roofs.setMatrixAt(i, dm.matrix);
    }
    houses.instanceMatrix.needsUpdate = roofs.instanceMatrix.needsUpdate = true; if (houses.instanceColor) houses.instanceColor.needsUpdate = true;
    dm.rotation.set(0, 0, 0);
    // véhicules et obstacles
    for (const v of vehUsed) { v.visible = false; vehFree[v.userData.kind].push(v); } vehUsed.length = 0;
    let nb = 0, nc = 0, no = 0; for (const o of [...barriers, ...cones, ...oils]) o.visible = false;
    const goal = sim.cfg.goal;
    for (const e of sim.traffic) {
      const d = e.z - Z; if (d < -12 || d > VIEW || e.z > goal + 5) continue;
      const v = getVeh(vehicleKind(e.n), vehicleColor(e.n)); v.visible = true; v.position.set(e.lane * LANE, 0, -d); vehUsed.push(v);
    }
    const first = Math.max(0, Math.floor((Z - 12) / 22) - 6);
    for (let n = first; n < sim.rows.length; n++) {
      const row = sim.rows[n], d = row.z - Z; if (d > VIEW) break; if (d < -12 || row.z > goal - 10) continue;
      for (let c = 0; c < 3; c++) {
        const o = row.cells[c]; if (!o) continue;
        const pool = o === 'barrier' ? barriers : o === 'cone' ? cones : oils, i = o === 'barrier' ? nb++ : o === 'cone' ? nc++ : no++; if (i >= pool.length) continue;
        pool[i].visible = true; pool[i].position.set((c - 1) * LANE, 0, -d); if (o === 'oil') pool[i].position.y = 0.03;
      }
    }
    // portique d'arrivée
    const gd = goal - Z; gantry.visible = gd < VIEW && gd > -25; gantry.position.set(0, 0, -gd);
    // moto
    const lean = clamp(sim.vx / 2.6, -1, 1), speedF = clamp(sim.kmh / 230, 0, 1), boosting = !!sim.boosting;
    bike.position.set(bx, 0, 0); bike.userData.body.rotation.z = -lean * 0.42; bike.rotation.y = -lean * 0.07;
    bike.userData.body.position.y = Math.sin(t * 38) * 0.004 * speedF;
    wheelRot += (sim.kmh / 3.6) * dt / 0.4; bike.userData.spokes.rotation.x = wheelRot;
    bike.visible = !(sim.invul > 0 && Math.floor(sim.invul / 5) % 2 === 0);
    const braking = !!sim.brake && sim.kmh > 25; bike.userData.tailMat.emissiveIntensity = braking ? 3.4 : 1.4; tailGlow.material.opacity = braking ? 1 : 0.55; tailGlow.scale.set(braking ? 2.0 : 1.1, braking ? 1.1 : 0.6, 1);
    for (const f of flames) { f.visible = boosting; if (boosting) { const fl = 0.85 + Math.sin(t * 90 + f.position.x * 20) * 0.15 + Math.random() * 0.2; f.scale.set(fl, fl, fl); } }
    // particules de boost
    if (boosting) { for (let n = 0; n < 4; n++) { const i = pHead++ % NP; const side = Math.random() < 0.5 ? -0.27 : 0.27; ppos[i * 3] = bx + side + (Math.random() - 0.5) * 0.1; ppos[i * 3 + 1] = 0.5 + Math.random() * 0.1; ppos[i * 3 + 2] = 1.1; pvel[i * 3] = (Math.random() - 0.5) * 1.2; pvel[i * 3 + 1] = Math.random() * 0.9; pvel[i * 3 + 2] = 6 + Math.random() * 7 + sim.kmh / 12; plife[i] = 0.35 + Math.random() * 0.35; } }
    for (let i = 0; i < NP; i++) { if (plife[i] > 0) { plife[i] -= dt; ppos[i * 3] += pvel[i * 3] * dt; ppos[i * 3 + 1] += pvel[i * 3 + 1] * dt; ppos[i * 3 + 2] += pvel[i * 3 + 2] * dt; if (plife[i] <= 0) ppos[i * 3 + 1] = -50; } }
    pg.attributes.position.needsUpdate = true;
    // caméra : suit la moto sans aucun tremblement, le champ s'élargit avec la vitesse et le boost
    const targetFov = camera.userData.baseFov + speedF * 6 + (boosting ? 7 : 0); fov += (targetFov - fov) * Math.min(1, dt * 4); camera.fov = fov; camera.updateProjectionMatrix();
    camera.position.set(bx * 0.45, 2.3 - speedF * 0.1, 4.7); tmpV.set(bx * 0.25, 1.3, -12); camera.lookAt(tmpV);
    rim.position.set(bx, 3.2, 3.8);
    sky.position.set(bx * 0.05, 0, 0);
    // ajustement automatique de la résolution si la machine peine
    fpsAcc += dt; fpsN += 1; if (fpsAcc > 2) { const avg = fpsAcc / fpsN; if (avg > 0.034 && dpr > 0.85) { dpr = Math.max(0.85, dpr - 0.25); renderer.setPixelRatio(dpr); renderer.setSize(canvas.clientWidth, canvas.clientHeight, false); } else if (avg < 0.019 && dpr < maxDpr) { dpr = Math.min(maxDpr, dpr + 0.15); renderer.setPixelRatio(dpr); renderer.setSize(canvas.clientWidth, canvas.clientHeight, false); } fpsAcc = 0; fpsN = 0; }
    renderer.render(scene, camera);
    return { fps: 1 / dt, dpr, glb: glbLoaded };
  }
  function dispose() { renderer.dispose(); scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach((x) => { x.map?.dispose?.(); x.dispose(); }); }); }
  return { draw, resize, setMood, dispose, renderer, glbLoaded: () => glbLoaded };
}
