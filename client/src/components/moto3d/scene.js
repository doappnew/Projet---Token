// Monde 3D de Moto Rush : un circuit de course (bordures, grillage, panneaux LED, tribunes, portiques) devant un vrai fond photo.
// Lit l'état de la simulation (jamais l'inverse) et le dessine.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { h, noise2, clamp, asphaltTexture, glowTexture, skyTexture, kerbTexture, fenceTexture, ledTexture, crowdTexture, ROAD_TILE } from './util.js';
import { makeBike, makeVehicle, vehicleKind, vehicleColor, makeBarrier, makeCone, makeOil, makeGantry } from './models.js';
import { moodForLevel } from './mood.js';
export { moodForLevel };

export const LANE = 2.4;                 // largeur d'une voie en mètres : la simulation compte en voies
const VIEW = 300, SEG = 40, NSEG = 9;

export const MOODS = {
  morning: {
    sky: [[0, '#4f8fd6'], [0.55, '#a7cbee'], [1, '#e6eef4']], fog: '#d3e0ea', fogN: 70, fogF: 300,
    hemi: ['#e4f2ff', '#7a8461', 1.3], sun: ['#fff0cf', 2.4, [-30, 40, -20]], tint: '#ffffff', back: [1.1, 1.14, 1.22], bike: [1, 1, 1], windows: 0, lamps: 0, bikeLight: 0, exposure: 1.05,
  },
  sunset: {
    sky: [[0, '#7fa3d2'], [0.5, '#c9c2c6'], [0.82, '#f1cfa4'], [1, '#f8dcb0']], fog: '#dcc7a6', fogN: 60, fogF: 280,
    hemi: ['#d7b8b0', '#5a4a38', 1.0], sun: ['#ffb877', 2.3, [40, 9, -60]], tint: '#f4dccb', back: [1, 1, 1], bike: [1, 0.93, 0.86], windows: 0.5, lamps: 0.6, bikeLight: 0.6, exposure: 1.0,
  },
  night: {
    sky: [[0, '#020611'], [0.5, '#0a1530'], [0.85, '#1c315e'], [1, '#2c4678']], fog: '#0d1a36', fogN: 40, fogF: 260,
    hemi: ['#6f88c8', '#1c2236', 1.5], sun: ['#8fb0f0', 1.6, [-25, 35, -40]], tint: '#a3b6e0', back: [0.2, 0.27, 0.46], bike: [0.55, 0.62, 0.85], windows: 1, lamps: 1, bikeLight: 1.1, exposure: 1.0,
  },
};

// relief : de longues ondulations herbeuses de chaque côté de la piste
const rollY = (d, a) => (d <= 0 ? 0 : Math.min(d, 6) * 0.03 + noise2(d * 0.05, a * 0.01) * 3.2 * Math.min(1, d / 30) + noise2(d * 0.2, a * 0.05) * 0.5 * Math.min(1, d / 10));
export const terrainY = (x, a) => rollY(Math.abs(x) - 8.6, a);

export async function createWorld(canvas, { level = 1, glbUrl = null } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
  const maxDpr = Math.min(window.devicePixelRatio || 1, 1.6); let dpr = maxDpr;
  renderer.setPixelRatio(dpr); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const aniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(65, 9 / 16, 0.1, 900);
  const hemi = new THREE.HemisphereLight('#fff', '#444', 1), sun = new THREE.DirectionalLight('#fff', 2); scene.add(hemi, sun, sun.target);
  const rim = new THREE.PointLight('#ffb27a', 0, 14, 1.6); rim.position.set(0, 3.2, 3.6); scene.add(rim);
  const glow = glowTexture();

  // ciel + fond photo (collines, tribunes, nuages) + lune/étoiles
  const skyTex = Object.fromEntries(Object.entries(MOODS).map(([k, m]) => [k, skyTexture(m.sky)]));
  const skyMat = new THREE.MeshBasicMaterial({ map: skyTex.morning, side: THREE.BackSide, fog: false, depthWrite: false });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 24, 16), skyMat); sky.renderOrder = -10; scene.add(sky);
  const backTex = new THREE.TextureLoader().load('/assets/moto/backdrop.webp'); backTex.colorSpace = THREE.SRGBColorSpace; backTex.anisotropy = 4;
  const backMat = new THREE.MeshBasicMaterial({ map: backTex, side: THREE.BackSide, transparent: true, fog: false, depthWrite: false, toneMapped: false });
  const BR = 520, BH = 300; const backdrop = new THREE.Mesh(new THREE.CylinderGeometry(BR, BR, BH, 24, 1, true, Math.PI - Math.PI / 2.1, Math.PI / 1.05), backMat); backdrop.position.y = BH / 2 - 14; backdrop.renderOrder = -9; scene.add(backdrop);
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#bcd0ff', fog: false, depthWrite: false, blending: THREE.AdditiveBlending })); moon.scale.set(70, 70, 1); moon.position.set(-170, 190, -480); scene.add(moon);
  const starsGeo = new THREE.BufferGeometry(), sp = new Float32Array(600 * 3);
  for (let i = 0; i < 600; i++) { const u = Math.random() * Math.PI * 2, v = Math.random() * 0.45 + 0.05, r = 650; sp[i * 3] = Math.cos(u) * Math.cos(v) * r; sp[i * 3 + 1] = Math.sin(v) * r; sp[i * 3 + 2] = Math.sin(u) * Math.cos(v) * r; }
  starsGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const stars = new THREE.Points(starsGeo, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, color: '#dfe8ff', fog: false, transparent: true, opacity: 0.85 })); scene.add(stars);

  // route
  const roadTex = asphaltTexture(aniso); roadTex.repeat.set(1, 420 / ROAD_TILE);
  const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, bumpMap: roadTex, bumpScale: 1.4, roughness: 0.86, metalness: 0 });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 420), roadMat); road.rotation.x = -Math.PI / 2; road.position.set(0, 0, -190); scene.add(road);
  // bordures rouges et blanches + bande de dégagement gravillonnée
  const kerbTex = kerbTexture(); kerbTex.repeat.set(1, 420 / 2); kerbTex.anisotropy = aniso; const kerbMat = new THREE.MeshStandardMaterial({ map: kerbTex, roughness: 0.7 });
  for (const s of [-1, 1]) { const k = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 420), kerbMat); k.rotation.x = -Math.PI / 2; k.position.set(s * 5.1, 0.012, -190); scene.add(k); }
  const runoffMat = new THREE.MeshStandardMaterial({ color: '#8a8478', roughness: 1 });
  for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 420), runoffMat); r.rotation.x = -Math.PI / 2; r.position.set(s * 6.9, 0.004, -190); scene.add(r); }

  // relief recyclé : herbe sèche et prairies
  const terrMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97 });
  const terr = [], COLS = 14;
  for (let i = 0; i < NSEG; i++) for (const side of [-1, 1]) {
    const geo = new THREE.PlaneGeometry(60, SEG, COLS, 8); geo.rotateX(-Math.PI / 2);
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3));
    const m = new THREE.Mesh(geo, terrMat); m.userData = { side, idx: -1e9 }; m.frustumCulled = false; scene.add(m); terr.push(m);
  }
  const col = new THREE.Color();
  function fillTerrain(m, idx) {
    const { side } = m.userData, pos = m.geometry.attributes.position, c = m.geometry.attributes.color;
    for (let i = 0; i < pos.count; i++) {
      const u = (i % (COLS + 1)) / COLS, r = Math.floor(i / (COLS + 1)) / 8;
      const dOut = u * u * 60, x = side * (8.0 + dOut), a = idx * SEG + r * SEG, y = terrainY(x, a);
      pos.setXYZ(i, side * (8.0 + dOut) - side * 0, y - 0.02, -(r * SEG));
      const n = noise2(x * 0.25, a * 0.15), n2 = noise2(x * 0.03, a * 0.02);
      col.setRGB(0.30 + n * 0.12 + n2 * 0.14, 0.40 + n * 0.10 - n2 * 0.04, 0.15 + n * 0.05); // herbe, plus dorée par endroits
      if (dOut < 1.2) col.setRGB(0.34, 0.37, 0.18);
      c.setXYZ(i, col.r, col.g, col.b);
    }
    pos.needsUpdate = true; c.needsUpdate = true; m.geometry.computeVertexNormals(); m.userData.idx = idx;
  }
  const meadow = new THREE.Mesh(new THREE.PlaneGeometry(40, 440), new THREE.MeshStandardMaterial({ color: '#4f6a2c', roughness: 1 })); meadow.rotation.x = -Math.PI / 2; meadow.position.set(0, -0.06, -190); scene.add(meadow);

  // grillage (poteaux fusionnés qui défilent + maille qui défile)
  const fenceTex = fenceTexture(); fenceTex.repeat.set(420 / 3, 1);
  const fenceMat = new THREE.MeshBasicMaterial({ map: fenceTex, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide, fog: true });
  const steel = new THREE.MeshStandardMaterial({ color: '#aeb9c2', roughness: 0.35, metalness: 0.8 });
  const fences = [];
  for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(420, 2.2), fenceMat); f.rotation.y = Math.PI / 2; f.position.set(s * 8.2, 1.2, -190); f.frustumCulled = false; scene.add(f); fences.push(f); }
  const postParts = [], PP = 4, NPOST = 80; for (let k = 0; k < NPOST; k++) { const p = new THREE.BoxGeometry(0.08, 2.6, 0.08); p.translate(0, 1.3, -k * PP + 20); postParts.push(p); const arm = new THREE.BoxGeometry(0.06, 0.06, PP); arm.translate(0, 2.55, -k * PP + 20 - PP / 2); postParts.push(arm); }
  const postGeo = mergeGeometries(postParts), posts = [-1, 1].map((s) => { const p = new THREE.Mesh(postGeo, steel); p.position.x = s * 8.2; p.frustumCulled = false; scene.add(p); return p; });
  // glissières métalliques (autour de la piste) + panneaux LED
  const railParts = [], PITCH = 6, NR = 56;
  for (let k = 0; k < NR; k++) { const z = -k * PITCH + 18; const beam = new THREE.BoxGeometry(0.1, 0.3, PITCH - 0.06); beam.translate(0, 0.62, z - PITCH / 2); railParts.push(beam); const beam2 = new THREE.BoxGeometry(0.06, 0.12, PITCH - 0.06); beam2.translate(0.03, 0.62, z - PITCH / 2); railParts.push(beam2); for (const pz of [0, 3]) { const post = new THREE.BoxGeometry(0.1, 0.78, 0.1); post.translate(0.12, 0.39, z - pz); railParts.push(post); } }
  const railGeo = mergeGeometries(railParts), railL = new THREE.Mesh(railGeo, steel), railR = new THREE.Mesh(railGeo, steel); railL.position.x = -6.0; railR.position.x = 6.0; railL.frustumCulled = railR.frustumCulled = false; scene.add(railL, railR);
  const BP = 12, NB2 = 28, ledTexA = ledTexture('blue'), ledTexB = ledTexture('red');
  const ledGeoParts = (flip) => { const parts = []; for (let k = 0; k < NB2; k++) { const g = new THREE.PlaneGeometry(5.8, 1.0); g.rotateY(flip ? -Math.PI / 2 : Math.PI / 2); if (flip) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); } g.translate(0, 0.95, -k * BP + 20 - 3); parts.push(g); } return mergeGeometries(parts); };
  const ledMatA = new THREE.MeshBasicMaterial({ map: ledTexA, toneMapped: false, fog: true }), ledMatB = new THREE.MeshBasicMaterial({ map: ledTexB, toneMapped: false, fog: true });
  const ledL = new THREE.Mesh(ledGeoParts(false), ledMatA), ledR = new THREE.Mesh(ledGeoParts(true), ledMatB);
  ledL.position.x = -6.35; ledL.rotation.y = Math.PI / 2; ledR.position.x = 6.35; ledR.rotation.y = -Math.PI / 2; ledL.frustumCulled = ledR.frustumCulled = false; scene.add(ledL, ledR);
  // rotation y de ±π/2 : l'axe z local devient x ; on décale donc par le groupe pour le défilement
  const ledGL = new THREE.Group(), ledGR = new THREE.Group(); scene.remove(ledL, ledR); ledL.rotation.y = 0; ledR.rotation.y = 0;
  // on fabrique les panneaux déjà orientés (face à la piste) plutôt que de tourner le mesh
  ledGL.add(ledL); ledGR.add(ledR); ledGL.position.x = -6.35; ledGR.position.x = 6.35; ledL.position.x = 0; ledR.position.x = 0; scene.add(ledGL, ledGR);

  // lampadaires (de nuit et au crépuscule)
  const LPITCH = 30, NL = 12, lampParts = [], poolParts = [], glowPts = [];
  for (let k = 0; k < NL; k++) { const z = -k * LPITCH + 20; const pole = new THREE.CylinderGeometry(0.07, 0.1, 8, 8); pole.translate(0, 4, z); lampParts.push(pole); const arm = new THREE.BoxGeometry(2.2, 0.1, 0.1); arm.translate(1.0, 8.0, z); lampParts.push(arm); const head = new THREE.BoxGeometry(0.7, 0.14, 0.3); head.translate(2.0, 7.95, z); lampParts.push(head); glowPts.push(2.0, 7.85, z); const pool = new THREE.PlaneGeometry(6, 12); pool.rotateX(-Math.PI / 2); pool.translate(1.8, 0.04, z); poolParts.push(pool); }
  const lampMat = new THREE.MeshStandardMaterial({ color: '#6b7680', roughness: 0.5, metalness: 0.7 }), lampGeo = mergeGeometries(lampParts);
  const mirror = (o, x) => { o.position.x = x; if (x > 0) o.scale.x = -1; o.frustumCulled = false; return o; };
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(glowPts, 3));
  const glowMat = new THREE.PointsMaterial({ map: glow, size: 6, sizeAttenuation: true, color: '#ffd9a0', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
  const poolGeo = mergeGeometries(poolParts), poolMat = new THREE.MeshBasicMaterial({ map: glow, color: '#ffcf8a', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  const lampGroup = new THREE.Group(); lampGroup.add(mirror(new THREE.Mesh(lampGeo, lampMat), -9.4), mirror(new THREE.Mesh(lampGeo, lampMat), 9.4));
  const glowGroup = new THREE.Group(); glowGroup.add(mirror(new THREE.Points(lg, glowMat), -9.4), mirror(new THREE.Points(lg, glowMat), 9.4));
  scene.add(lampGroup, glowGroup);

  // arbres au loin (instances)
  const NT = 110, treeCrown = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 3.2, 8), new THREE.MeshStandardMaterial({ color: '#35682f', roughness: 0.9 }), NT);
  const treeTrunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.18, 1.6, 6), new THREE.MeshStandardMaterial({ color: '#4d3626', roughness: 1 }), NT);
  treeCrown.frustumCulled = treeTrunk.frustumCulled = false; scene.add(treeCrown, treeTrunk);
  const TSP = 5, dm = new THREE.Object3D(), tcol = new THREE.Color();

  // tribunes (4 par côté, recyclées) et portiques LED au-dessus de la piste
  const crowd = crowdTexture(); crowd.colorSpace = THREE.SRGBColorSpace;
  const standSide = new THREE.MeshBasicMaterial({ color: '#4a5058', toneMapped: false }), standSeats = new THREE.MeshBasicMaterial({ map: crowd, toneMapped: false });
  const standRoof = new THREE.MeshBasicMaterial({ color: '#2a2f36', toneMapped: false }), standPil = new THREE.MeshBasicMaterial({ color: '#8a949e', toneMapped: false });
  const standBody = new THREE.BoxGeometry(11, 8, 38), standRoofG = new THREE.BoxGeometry(12.5, 0.4, 40), standPilG = new THREE.BoxGeometry(0.4, 9.6, 0.4);
  const standMatArr = [standSeats, standSide, standSide, standSide, standSide, standSide]; // face +x = gradins
  const stands = [];
  for (let i = 0; i < 8; i++) {
    const g = new THREE.Group(), b = new THREE.Mesh(standBody, standMatArr); b.position.set(-5.5, 4, 0);
    const r = new THREE.Mesh(standRoofG, standRoof); r.position.set(-3.2, 9.8, 0); r.rotation.z = 0.1; g.add(b, r);
    for (const z of [-18, 0, 18]) { const p = new THREE.Mesh(standPilG, standPil); p.position.set(0.3, 4.8, z); g.add(p); }
    g.visible = false; g.userData.side = i < 4 ? -1 : 1; scene.add(g); stands.push(g);
  }
  const arch = new THREE.Group(); { const pilM = new THREE.MeshStandardMaterial({ color: '#2a3038', roughness: 0.5, metalness: 0.6 }); for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 8.2, 0.5), pilM); p.position.set(s * 8.8, 4.1, 0); arch.add(p); } const beam = new THREE.Mesh(new THREE.BoxGeometry(18.4, 1.7, 0.6), pilM); beam.position.set(0, 8.2, 0); arch.add(beam); const led = new THREE.Mesh(new THREE.PlaneGeometry(16.4, 1.15), new THREE.MeshBasicMaterial({ map: ledTexA, toneMapped: false })); led.position.set(0, 8.2, 0.33); arch.add(led); const led2 = led.clone(); led2.rotation.y = Math.PI; led2.position.z = -0.33; arch.add(led2); }
  arch.visible = false; scene.add(arch);

  // objets de circulation
  const poolOf = (make, n) => Array.from({ length: n }, () => { const o = make(); o.visible = false; scene.add(o); return o; });
  const vehFree = { truck: [], van: [], sedan: [] }, vehUsed = [];
  const getVeh = (kind, color) => { const key = kind + color; const f = vehFree[kind].findIndex((v) => v.userData.key === key); if (f >= 0) return vehFree[kind].splice(f, 1)[0]; const v = makeVehicle(kind, color); v.userData.key = key; v.userData.kind = kind; scene.add(v); return v; };
  const barriers = poolOf(makeBarrier, 8), cones = poolOf(makeCone, 10), oils = poolOf(makeOil, 6);
  const gantry = makeGantry(); gantry.visible = false; scene.add(gantry);

  // moto (image réelle) + traînée de lumière de phare/feu arrière + particules de boost
  const bike = makeBike(); scene.add(bike);
  const { flames, sprite } = bike.userData;
  const headBeam = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 26), new THREE.MeshBasicMaterial({ map: glow, color: '#fff2c8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  headBeam.rotation.x = -Math.PI / 2; headBeam.position.set(0, 0.05, -14); bike.add(headBeam);
  const tailGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#ff2a3a', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); tailGlow.scale.set(0.9, 0.5, 1); tailGlow.position.set(0, 1.0, 0.06); bike.add(tailGlow);
  const NP = 160, pg = new THREE.BufferGeometry(), ppos = new Float32Array(NP * 3), pvel = new Float32Array(NP * 3), plife = new Float32Array(NP);
  pg.setAttribute('position', new THREE.BufferAttribute(ppos, 3));
  const parts = new THREE.Points(pg, new THREE.PointsMaterial({ map: glow, size: 0.22, color: '#63c8ff', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true })); parts.frustumCulled = false; scene.add(parts);
  for (let i = 0; i < NP; i++) ppos[i * 3 + 1] = -50;
  let pHead = 0;
  // traits de vitesse (attachés à la caméra) : l'environnement « file » quand on roule vite
  const NS = 46, sl = new Float32Array(NS * 6), sx = new Float32Array(NS), sy = new Float32Array(NS), sz = new Float32Array(NS);
  const streakGeo = new THREE.BufferGeometry(); streakGeo.setAttribute('position', new THREE.BufferAttribute(sl, 3));
  const streaks = new THREE.LineSegments(streakGeo, new THREE.LineBasicMaterial({ color: '#dff1ff', transparent: true, opacity: 0, depthWrite: false, fog: false })); streaks.frustumCulled = false; camera.add(streaks); scene.add(camera);
  for (let i = 0; i < NS; i++) { const a = Math.random() * Math.PI * 2, r = 0.7 + Math.random() * 2.6; sx[i] = Math.cos(a) * r * 1.2; sy[i] = Math.sin(a) * r * 0.9 - 0.3; sz[i] = -Math.random() * 14; }

  // modèle GLB facultatif : /assets/moto/bike.glb (remplace l'image si le fichier existe et est valide)
  let glbLoaded = false;
  if (glbUrl) {
    try {
      const r = await fetch(glbUrl); const ct = r.headers.get('content-type') || '';
      if (r.ok && !ct.includes('html')) { const buf = await r.arrayBuffer(); if (new Uint32Array(buf.slice(0, 4))[0] === 0x46546c67) { const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js'); const gltf = await new GLTFLoader().parseAsync(buf, ''); sprite.visible = false; gltf.scene.rotation.y = Math.PI; bike.userData.body.add(gltf.scene); glbLoaded = true; } }
    } catch { /* modèle absent : on garde l'image */ }
  }

  // ------------------------------------------------------------------ ambiance
  let mood = null;
  function setMood(name) {
    if (mood === name) return; mood = name; const m = MOODS[name];
    skyMat.map = skyTex[name]; skyMat.needsUpdate = true;
    scene.fog = new THREE.Fog(m.fog, m.fogN, m.fogF); scene.background = new THREE.Color(m.fog);
    hemi.color.set(m.hemi[0]); hemi.groundColor.set(m.hemi[1]); hemi.intensity = m.hemi[2];
    sun.color.set(m.sun[0]); sun.intensity = m.sun[1]; sun.position.set(...m.sun[2]);
    terrMat.color.set(m.tint); roadMat.color.set(m.tint); kerbMat.color.set(m.tint); runoffMat.color.set(m.tint);
    renderer.toneMappingExposure = m.exposure;
    backMat.color.setRGB(...m.back); sprite.material.color.setRGB(...m.bike);
    { const [r, g2, b2] = m.bike, k = name === 'night' ? 0.5 : 1; standSeats.color.setRGB(r * k, g2 * k, b2 * k); standSide.color.setRGB(0.29 * r * k, 0.31 * g2 * k, 0.34 * b2 * k); standRoof.color.setRGB(0.17 * r * k, 0.19 * g2 * k, 0.21 * b2 * k); standPil.color.setRGB(0.54 * r * k, 0.58 * g2 * k, 0.62 * b2 * k); }
    glowGroup.visible = m.lamps > 0; glowMat.opacity = 0.8 * m.lamps; poolMat.opacity = 0.5 * m.lamps;
    rim.intensity = m.bikeLight * 5; rim.color.set(name === 'night' ? '#8fb2ff' : '#ffb27a');
    headBeam.material.opacity = name === 'night' ? 0.55 : name === 'sunset' ? 0.15 : 0;
    stars.visible = name === 'night'; moon.visible = name === 'night';
    const f = name === 'night' ? 0.25 : 1; ledMatA.color.setScalar(f + 0.3); ledMatB.color.setScalar(f + 0.3);
  }
  // Variantes de couleur par course : on garde la scène d'origine (course 1) et on la teinte pour les autres
  // [terrain, route, ciel, brouillard, moto, fond]
  const VARIANTS = [
    null,
    { terr: [0.55, 1.25, 0.6], road: [1.08, 1.04, 0.95], sky: [0.8, 1.04, 1.18], fog: [0.86, 1.04, 1.1], bike: [1.1, 0.7, 0.7], back: [0.85, 1.1, 1.05] },
    { terr: [1.1, 0.86, 0.66], road: [1, 0.92, 0.88], sky: [1.08, 0.9, 0.96], fog: [1.06, 0.92, 0.94], bike: [0.8, 0.9, 1.15], back: [1.05, 0.93, 0.95] },
    { terr: [0.78, 0.8, 0.95], road: [0.86, 0.9, 1.05], sky: [0.95, 0.88, 1.1], fog: [0.95, 0.9, 1.08], bike: [1.1, 1.0, 0.65], back: [0.92, 0.9, 1.08] },
    { terr: [0.62, 0.85, 1.1], road: [0.85, 0.95, 1.1], sky: [0.9, 0.8, 1.2], fog: [0.9, 0.85, 1.2], bike: [0.75, 1.1, 0.85], back: [0.85, 0.85, 1.15] },
  ];
  function setCourse(lv, plain = false) {
    mood = null; setMood(moodForLevel(lv)); skyMat.color.setRGB(1, 1, 1);
    const v = plain ? null : VARIANTS[Math.max(1, Math.min(5, lv | 0)) - 1];
    if (!v) return;
    const mul = (c, a) => c.multiply(new THREE.Color().setRGB(a[0], a[1], a[2]));
    mul(terrMat.color, v.terr); mul(roadMat.color, v.road); mul(skyMat.color, v.sky);
    mul(scene.fog.color, v.fog); mul(scene.background, v.fog); mul(sprite.material.color, v.bike); mul(backMat.color, v.back);
  }
  setCourse(level, true);

  function resize(w, hgt) {
    renderer.setSize(w, hgt, false); camera.aspect = w / hgt;
    const hfov = 78 * Math.PI / 180; camera.userData.baseFov = clamp((2 * Math.atan(Math.tan(hfov / 2) / camera.aspect)) * 180 / Math.PI, 52, 86); camera.updateProjectionMatrix();
  }

  // ------------------------------------------------------------------ image
  const tmpV = new THREE.Vector3();
  let fpsAcc = 0, fpsN = 0, lastT = 0, fov = 65, streakA = 0;
  const hide = (o, i) => { dm.position.set(0, -99, 0); dm.scale.setScalar(0.001); dm.rotation.set(0, 0, 0); dm.updateMatrix(); o.setMatrixAt(i, dm.matrix); };
  function draw(sim, t, extra = 0, ctl = {}) {
    const dt = lastT ? Math.min(0.1, t - lastT) : 0.016; lastT = t;
    const Z = sim.z + extra, bx = sim.x * LANE;
    // relief
    const si = Math.floor(Z / SEG) - 1;
    for (let i = 0; i < NSEG; i++) for (const side of [-1, 1]) { const idx = si + i, slot = ((idx % NSEG) + NSEG) % NSEG, mm = terr[slot * 2 + (side < 0 ? 0 : 1)]; if (mm.userData.idx !== idx) fillTerrain(mm, idx); mm.position.z = -(idx * SEG - Z); }
    // tout ce qui défile
    roadTex.offset.y = (Z / ROAD_TILE) % 1; kerbTex.offset.y = (Z / 2) % 1; fenceTex.offset.x = (Z / 3) % 1;
    const rz = Z % PITCH; railL.position.z = rz; railR.position.z = rz; const lz = Z % LPITCH; lampGroup.position.z = lz; glowGroup.position.z = lz;
    const pz = Z % PP; for (const p of posts) p.position.z = pz; const bz = Z % BP; ledGL.position.z = bz; ledGR.position.z = bz;
    // arbres (au-delà du grillage)
    const t0 = Math.floor(Z / TSP) - 6;
    for (let i = 0; i < NT; i++) {
      const idx = t0 + i, side = h(idx, 1) < 0.5 ? -1 : 1; if (h(idx, 2) < 0.45) { hide(treeCrown, i); hide(treeTrunk, i); continue; }
      const a = idx * TSP + h(idx, 3) * TSP, x = side * (12 + Math.pow(h(idx, 4), 1.3) * 42), y = terrainY(x, a), s = 0.9 + h(idx, 5) * 1.5;
      dm.rotation.set(0, 0, 0); dm.position.set(x, y + 0.8 * s, -(a - Z)); dm.scale.set(s, s, s); dm.updateMatrix(); treeTrunk.setMatrixAt(i, dm.matrix);
      dm.position.y = y + 2.2 * s; dm.updateMatrix(); treeCrown.setMatrixAt(i, dm.matrix);
      tcol.setHSL(0.27 + h(idx, 6) * 0.07, 0.42, 0.2 + h(idx, 7) * 0.1); treeCrown.setColorAt(i, tcol);
    }
    treeCrown.instanceMatrix.needsUpdate = treeTrunk.instanceMatrix.needsUpdate = true; if (treeCrown.instanceColor) treeCrown.instanceColor.needsUpdate = true;
    // tribunes : une tous les ~150 m, d'un côté puis de l'autre
    const SP = 150;
    for (let i = 0; i < 8; i++) {
      const g = stands[i], side = g.userData.side, j = i % 4, idx = Math.floor(Z / SP) + j - 1, show = (idx + (side > 0 ? 1 : 0)) % 2 === 0 && h(idx, side + 40) < 0.9;
      const a = idx * SP + 60 + h(idx, 41) * 40; g.visible = show; if (!show) continue;
      g.position.set(side * (16 + h(idx, 42) * 5), terrainY(side * 18, a) - 0.1, -(a - Z)); g.rotation.y = side < 0 ? 0 : Math.PI;
    }
    // portiques LED au-dessus de la piste
    const AP = 420, ai = Math.floor((Z + 120) / AP), aA = ai * AP + 180 - 120 + 120; const ad = aA - Z; arch.visible = ad > -20 && ad < VIEW && aA < sim.cfg.goal - 60; arch.position.set(0, 0, -ad);
    // véhicules et obstacles
    for (const v of vehUsed) { v.visible = false; vehFree[v.userData.kind].push(v); } vehUsed.length = 0;
    let nb = 0, nc = 0, no = 0; for (const o of [...barriers, ...cones, ...oils]) o.visible = false;
    const goal = sim.cfg.goal;
    for (const e of sim.traffic) { const d = e.z - Z; if (d < -12 || d > VIEW || e.z > goal + 5) continue; const v = getVeh(vehicleKind(e.n), vehicleColor(e.n)); v.visible = true; v.position.set(e.lane * LANE, 0, -d); vehUsed.push(v); }
    const first = Math.max(0, Math.floor((Z - 12) / 22) - 6);
    for (let n = first; n < sim.rows.length; n++) {
      const row = sim.rows[n], d = row.z - Z; if (d > VIEW) break; if (d < -12 || row.z > goal - 10) continue;
      for (let c = 0; c < 3; c++) { const o = row.cells[c]; if (!o) continue; const pool = o === 'barrier' ? barriers : o === 'cone' ? cones : oils, i = o === 'barrier' ? nb++ : o === 'cone' ? nc++ : no++; if (i >= pool.length) continue; pool[i].visible = true; pool[i].position.set((c - 1) * LANE, 0, -d); if (o === 'oil') pool[i].position.y = 0.03; }
    }
    const gd = goal - Z; gantry.visible = gd < VIEW && gd > -25; gantry.position.set(0, 0, -gd);
    // moto : l'image penche dans les virages
    const lean = clamp(sim.vx / 2.6, -1, 1), speedF = clamp(sim.kmh / 230, 0, 1), boosting = !!sim.boosting;
    bike.position.set(bx, 0, 0); bike.userData.body.rotation.z = -lean * 0.3; bike.userData.body.rotation.y = -lean * 0.12;
    bike.userData.body.position.y = Math.sin(t * 38) * 0.004 * speedF;
    bike.visible = !(sim.invul > 0 && Math.floor(sim.invul / 5) % 2 === 0);
    const braking = !!sim.brake && sim.kmh > 25; tailGlow.material.opacity = braking ? 1 : 0.35 + (mood === 'night' ? 0.25 : 0); tailGlow.scale.set(braking ? 1.5 : 0.9, braking ? 0.8 : 0.5, 1);
    for (const f of flames) { f.visible = boosting; if (boosting) { const fl = 0.85 + Math.sin(t * 90 + f.position.x * 20) * 0.15 + Math.random() * 0.2; f.scale.set(fl, fl, fl); } }
    if (boosting) { for (let n = 0; n < 4; n++) { const i = pHead++ % NP; const side = Math.random() < 0.5 ? -0.29 : 0.29; ppos[i * 3] = bx + side + (Math.random() - 0.5) * 0.1; ppos[i * 3 + 1] = 0.55 + Math.random() * 0.1; ppos[i * 3 + 2] = 0.3; pvel[i * 3] = (Math.random() - 0.5) * 1.2; pvel[i * 3 + 1] = Math.random() * 0.9; pvel[i * 3 + 2] = 6 + Math.random() * 7 + sim.kmh / 12; plife[i] = 0.35 + Math.random() * 0.35; } }
    for (let i = 0; i < NP; i++) { if (plife[i] > 0) { plife[i] -= dt; ppos[i * 3] += pvel[i * 3] * dt; ppos[i * 3 + 1] += pvel[i * 3 + 1] * dt; ppos[i * 3 + 2] += pvel[i * 3 + 2] * dt; if (plife[i] <= 0) ppos[i * 3 + 1] = -50; } }
    pg.attributes.position.needsUpdate = true;
    // traits de vitesse
    const want = clamp((sim.kmh - 95) / 110, 0, 1) + (boosting ? 0.35 : 0); streakA += (want - streakA) * Math.min(1, dt * 3); streaks.material.opacity = streakA * 0.3;
    if (streakA > 0.02) { const sp2 = 18 + sim.kmh * 0.35; for (let i = 0; i < NS; i++) { sz[i] += sp2 * dt; if (sz[i] > -1.2) { sz[i] = -14 - Math.random() * 6; const a = Math.random() * Math.PI * 2, r = 0.8 + Math.random() * 2.6; sx[i] = Math.cos(a) * r * 1.2; sy[i] = Math.sin(a) * r * 0.9 - 0.3; } const len = 0.4 + streakA * 1.0; sl[i * 6] = sx[i]; sl[i * 6 + 1] = sy[i]; sl[i * 6 + 2] = sz[i]; sl[i * 6 + 3] = sx[i]; sl[i * 6 + 4] = sy[i]; sl[i * 6 + 5] = sz[i] - len; } streakGeo.attributes.position.needsUpdate = true; }
    // caméra : suit la moto sans aucun tremblement, le champ s'élargit avec la vitesse et le boost
    const targetFov = camera.userData.baseFov + speedF * 6 + (boosting ? 7 : 0); fov += (targetFov - fov) * Math.min(1, dt * 4); camera.fov = fov; camera.updateProjectionMatrix();
    camera.position.set(bx * 0.45, 2.3 - speedF * 0.1, 4.7); tmpV.set(bx * 0.25, 1.3, -12); camera.lookAt(tmpV);
    rim.position.set(bx, 3.2, 3.8); sky.position.set(0, 0, 0);
    fpsAcc += dt; fpsN += 1; if (fpsAcc > 2) { const avg = fpsAcc / fpsN; if (avg > 0.034 && dpr > 0.85) { dpr = Math.max(0.85, dpr - 0.25); renderer.setPixelRatio(dpr); renderer.setSize(canvas.clientWidth, canvas.clientHeight, false); } else if (avg < 0.019 && dpr < maxDpr) { dpr = Math.min(maxDpr, dpr + 0.15); renderer.setPixelRatio(dpr); renderer.setSize(canvas.clientWidth, canvas.clientHeight, false); } fpsAcc = 0; fpsN = 0; }
    renderer.render(scene, camera);
    return { fps: 1 / dt, dpr, glb: glbLoaded };
  }
  function dispose() { renderer.dispose(); scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach((x) => { x.map?.dispose?.(); x.dispose(); }); }); }
  return { draw, resize, setMood, setCourse, dispose, renderer, glbLoaded: () => glbLoaded };
}
