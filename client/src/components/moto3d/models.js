// Modèles procéduraux (aucun fichier externe) : moto de dos + pilote, voitures, camion, barrière, cône, portique d'arrivée.
import * as THREE from 'three';
import { stripeTexture, bannerTexture, blobTexture, glowTexture } from './util.js';
let FG; const flameGlow = () => (FG = FG || glowTexture());

const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0, ...o });
const add = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
const box = (p, w, hh, d, mat, x, y, z) => add(p, new THREE.BoxGeometry(w, hh, d), mat, x, y, z);
const cyl = (p, rt, rb, hh, mat, x, y, z, seg = 14) => add(p, new THREE.CylinderGeometry(rt, rb, hh, seg), mat, x, y, z);
const ball = (p, r, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = add(p, new THREE.SphereGeometry(r, 20, 14), mat, x, y, z); m.scale.set(sx, sy, sz); return m; };

let BLOB;
export function blob(w, d) {
  BLOB = BLOB || blobTexture();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: BLOB, transparent: true, depthWrite: false, fog: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.025; m.renderOrder = 1; return m;
}

// ------------------------------------------------------------------ MOTO
export function makeBike() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const blue = M('#0b5fc4', { roughness: 0.28, metalness: 0.35 }), blueD = M('#073a80', { roughness: 0.35, metalness: 0.3 });
  const black = M('#10151b', { roughness: 0.6 }), rubber = M('#07090c', { roughness: 0.92 }), steel = M('#b7c3cf', { roughness: 0.25, metalness: 0.85 });
  const gold = M('#ffc84c', { roughness: 0.3, metalness: 0.7 }), suit = M('#0a7ae0', { roughness: 0.45 }), suitD = M('#0a3f7a', { roughness: 0.6 });
  const helm = M('#e8eef6', { roughness: 0.2, metalness: 0.1 }), visor = M('#06101c', { roughness: 0.08, metalness: 0.6 });
  const tail = M('#ff2438', { emissive: '#ff1428', emissiveIntensity: 1.6, roughness: 0.3 });

  // roue arrière (axe selon x) : pneu large, jante, rayons qui tournent
  const wheel = new THREE.Group(); wheel.position.set(0, 0.4, 0.55); body.add(wheel);
  const tire = add(wheel, new THREE.TorusGeometry(0.31, 0.13, 14, 32), rubber); tire.rotation.y = Math.PI / 2; tire.scale.set(1.5, 1, 1);
  const rim = add(wheel, new THREE.TorusGeometry(0.2, 0.025, 8, 28), steel); rim.rotation.y = Math.PI / 2;
  const spokes = new THREE.Group(); wheel.add(spokes);
  for (let i = 0; i < 6; i++) { const s = box(spokes, 0.03, 0.4, 0.035, steel, 0, 0, 0); s.rotation.x = (i / 6) * Math.PI; }
  cyl(wheel, 0.055, 0.055, 0.22, steel, 0, 0, 0, 10).rotation.z = Math.PI / 2;
  // bras oscillant, garde-boue, silencieux
  box(body, 0.07, 0.1, 0.8, blueD, -0.17, 0.46, 0.15); box(body, 0.07, 0.1, 0.8, blueD, 0.17, 0.46, 0.15);
  add(body, new THREE.BoxGeometry(0.3, 0.05, 0.5), black, 0, 0.77, 0.52).rotation.x = -0.12;
  for (const x of [-0.27, 0.27]) {
    const ex = cyl(body, 0.065, 0.08, 0.7, steel, x, 0.5, 0.62, 14); ex.rotation.x = Math.PI / 2 + 0.04;
    const tip = cyl(body, 0.07, 0.07, 0.05, black, x, 0.5, 0.99, 14); tip.rotation.x = Math.PI / 2;
    box(body, 0.04, 0.05, 0.3, steel, x * 0.8, 0.62, 0.35);
  }
  // carénage / réservoir / selle / queue
  ball(body, 0.34, blue, 0, 0.9, -0.1, 0.95, 0.85, 1.7);
  ball(body, 0.26, blue, 0, 1.0, -0.55, 1, 0.85, 1.2);
  ball(body, 0.2, blue, 0, 0.88, 0.56, 0.95, 0.55, 2.2);
  box(body, 0.34, 0.075, 0.9, black, 0, 0.99, 0.18);
  box(body, 0.32, 0.075, 0.1, tail, 0, 0.94, 0.9);
  box(body, 0.2, 0.12, 0.012, M('#e8ecef', { roughness: 0.7 }), 0, 0.78, 0.96);
  // pilote (vu de dos, penché en avant)
  const rider = new THREE.Group(); body.add(rider);
  for (const x of [-0.2, 0.2]) {
    const thigh = add(rider, new THREE.CapsuleGeometry(0.1, 0.38, 6, 12), suitD, x, 1.0, 0.0); thigh.rotation.x = 1.25;
    const shin = add(rider, new THREE.CapsuleGeometry(0.075, 0.34, 6, 12), suitD, x * 1.2, 0.74, -0.34); shin.rotation.x = -0.15;
    box(rider, 0.12, 0.09, 0.28, black, x * 1.25, 0.56, -0.42);
  }
  const torso = add(rider, new THREE.CapsuleGeometry(0.21, 0.42, 8, 16), suit, 0, 1.38, 0.0); torso.rotation.x = 0.62; torso.scale.set(1.15, 1, 0.9);
  const hump = ball(rider, 0.16, blueD, 0, 1.63, 0.24, 1.2, 0.8, 0.9);
  // emblème couronne (doré)
  const sh = new THREE.Shape(); sh.moveTo(-0.13, 0); sh.lineTo(-0.13, 0.12); sh.lineTo(-0.065, 0.06); sh.lineTo(0, 0.15); sh.lineTo(0.065, 0.06); sh.lineTo(0.13, 0.12); sh.lineTo(0.13, 0); sh.closePath();
  const crown = add(rider, new THREE.ExtrudeGeometry(sh, { depth: 0.014, bevelEnabled: false }), gold, 0, 1.4, 0.3); crown.rotation.x = 0.62 - Math.PI / 2 + 1.35; crown.position.set(0, 1.5, 0.255); crown.rotation.set(-0.88, 0, 0);
  // bras vers le guidon
  for (const x of [-1, 1]) {
    const upper = add(rider, new THREE.CapsuleGeometry(0.075, 0.28, 6, 12), suit, x * 0.3, 1.55, -0.22); upper.rotation.set(1.0, 0, x * 0.5);
    const fore = add(rider, new THREE.CapsuleGeometry(0.06, 0.26, 6, 12), suit, x * 0.38, 1.38, -0.5); fore.rotation.set(1.25, 0, x * 0.15);
    ball(rider, 0.065, black, x * 0.4, 1.28, -0.66);
  }
  // casque
  const head = new THREE.Group(); head.position.set(0, 1.86, -0.2); rider.add(head);
  ball(head, 0.21, helm, 0, 0, 0, 1, 1.02, 1.12);
  const stripe = add(head, new THREE.TorusGeometry(0.195, 0.022, 8, 24, Math.PI), M('#1a8fff', { roughness: 0.3 }), 0, 0.03, 0.02); stripe.rotation.set(0, Math.PI / 2, Math.PI / 2); stripe.scale.set(1, 1, 1.1);
  ball(head, 0.2, visor, 0, -0.02, -0.07, 0.95, 0.4, 0.7);
  // guidon, rétroviseurs, feu de recul décoratif
  const bars = box(body, 0.78, 0.04, 0.05, steel, 0, 1.27, -0.64);
  for (const x of [-1, 1]) { box(body, 0.04, 0.1, 0.1, black, x * 0.42, 1.38, -0.62); ball(body, 0.05, black, x * 0.46, 1.43, -0.66, 1, 0.7, 0.4); }
  body.userData = { wheel, spokes, bars };

  // flammes de boost vues depuis l'arrière : halo bleu + noyau blanc + traîne, en sprites additifs (aucun volume solide)
  const flames = [], gl = flameGlow();
  const spr = (color, sx, sy, z, op) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: gl, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.set(sx, sy, 1); s.position.z = z; return s; };
  for (const x of [-0.27, 0.27]) {
    const g = new THREE.Group(); g.position.set(x, 0.5, 1.0); body.add(g);
    g.add(spr('#2aa8ff', 1.7, 1.5, 0.5, 0.95), spr('#7fd8ff', 1.0, 0.9, 1.0, 0.8), spr('#ffffff', 0.55, 0.5, 0.15, 1), spr('#2c8cff', 0.9, 0.8, 1.8, 0.5));
    g.visible = false; flames.push(g);
  }
  root.userData = { body, flames, wheel, spokes, tailMat: tail };
  const sh2 = blob(1.4, 3.2); root.add(sh2); root.userData.shadow = sh2;
  return root;
}

// ------------------------------------------------------------------ VÉHICULES (arrière du véhicule côté +z)
const PAINTS = ['#c8372d', '#d9dde3', '#1f3a5f', '#e3a31b', '#2f6f4f', '#6a6f78'];
export function makeVehicle(kind, color) {
  const g = new THREE.Group(), glass = M('#0b1520', { roughness: 0.05, metalness: 0.7 }), dark = M('#151a20', { roughness: 0.7 });
  const tail = M('#ff2a2a', { emissive: '#ff1010', emissiveIntensity: 1.3 }), paint = M(color, { roughness: 0.32, metalness: 0.45 }), chrome = M('#aeb7c1', { roughness: 0.25, metalness: 0.85 });
  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 18);
  const wheels = (z1, z2, w) => { for (const z of [z1, z2]) for (const s of [-1, 1]) { const wh = add(g, wheelGeo, M('#0a0c10', { roughness: 0.9 }), s * w, 0.36, z); wh.rotation.z = Math.PI / 2; } };
  if (kind === 'truck') {
    const white = M('#e9edf1', { roughness: 0.5 });
    box(g, 2.1, 2.5, 3.5, white, 0, 1.78, 0.75); // caisse
    box(g, 2.1, 0.12, 3.52, M('#b3bcc6'), 0, 0.62, 0.75);
    box(g, 2.1, 0.12, 0.06, M(color, { roughness: 0.5 }), 0, 2.3, 2.52);
    box(g, 2.05, 1.7, 1.2, paint, 0, 1.35, -1.85); // cabine
    box(g, 1.7, 0.7, 0.05, glass, 0, 1.85, -2.45);
    box(g, 2.0, 0.28, 0.15, dark, 0, 0.55, 2.52); // pare-chocs
    for (const s of [-1, 1]) box(g, 0.3, 0.16, 0.06, tail, s * 0.8, 0.95, 2.52);
    // portes arrière et poignées
    box(g, 0.02, 2.3, 0.05, M('#9aa5b0'), 0, 1.78, 2.52); box(g, 0.12, 0.05, 0.06, dark, -0.1, 1.7, 2.55); box(g, 0.12, 0.05, 0.06, dark, 0.1, 1.7, 2.55);
    wheels(-1.7, 1.7, 1.0); wheels(0.3, 0.3, 1.0);
  } else if (kind === 'van') {
    box(g, 1.9, 1.7, 4.5, paint, 0, 1.25, 0);
    box(g, 1.7, 0.6, 0.05, glass, 0, 1.75, 2.26);
    box(g, 1.7, 0.5, 0.05, glass, 0, 1.7, -2.26).rotation.x = 0.2;
    box(g, 1.95, 0.25, 0.15, dark, 0, 0.55, 2.28);
    for (const s of [-1, 1]) box(g, 0.2, 0.55, 0.06, tail, s * 0.88, 1.1, 2.26);
    box(g, 0.01, 1.4, 0.06, M('#0006'), 0, 1.2, 2.27);
    wheels(-1.35, 1.45, 0.92);
  } else { // berline
    box(g, 1.8, 0.6, 4.5, paint, 0, 0.78, 0);
    const cab = box(g, 1.5, 0.55, 2.2, paint, 0, 1.33, 0.25);
    box(g, 1.42, 0.45, 0.05, glass, 0, 1.36, 1.37).rotation.x = -0.35;
    box(g, 1.42, 0.45, 0.05, glass, 0, 1.36, -0.88).rotation.x = 0.45;
    box(g, 1.85, 0.2, 0.15, dark, 0, 0.5, 2.25);
    for (const s of [-1, 1]) { box(g, 0.5, 0.14, 0.06, tail, s * 0.68, 0.95, 2.26); box(g, 0.12, 0.08, 0.1, chrome, s * 0.42, 0.45, 2.3); }
    box(g, 0.45, 0.12, 0.02, M('#e8ecef'), 0, 0.82, 2.27);
    wheels(-1.45, 1.45, 0.86);
  }
  const b = blob(3.2, 6); g.add(b);
  return g;
}
export const vehicleKind = (n) => ['truck', 'van', 'sedan', 'sedan', 'van'][n % 5];
export const vehicleColor = (n) => PAINTS[(n * 7 + 3) % PAINTS.length];

export function makeBarrier() {
  const g = new THREE.Group(), tex = stripeTexture(), st = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 });
  const metal = M('#79858f', { roughness: 0.4, metalness: 0.6 });
  box(g, 1.9, 0.34, 0.12, st, 0, 0.82, 0); box(g, 1.9, 0.34, 0.12, st, 0, 0.42, 0);
  for (const x of [-0.8, 0.8]) { box(g, 0.1, 1.0, 0.1, metal, x, 0.5, 0); box(g, 0.14, 0.05, 0.9, metal, x, 0.03, 0); const l = ball(g, 0.1, M('#ff9a1f', { emissive: '#ff7a00', emissiveIntensity: 1.2 }), x, 1.08, 0, 1, 0.8, 1); }
  g.add(blob(2.4, 1.8)); return g;
}
export function makeCone() {
  const g = new THREE.Group();
  const o = M('#ff6a1a', { roughness: 0.55 }); cyl(g, 0.04, 0.26, 0.78, o, 0, 0.42, 0, 18); box(g, 0.6, 0.05, 0.6, o, 0, 0.03, 0);
  cyl(g, 0.12, 0.17, 0.12, M('#f6f1e6'), 0, 0.5, 0, 18); cyl(g, 0.17, 0.2, 0.1, M('#f6f1e6'), 0, 0.3, 0, 18);
  g.add(blob(1.1, 1.1)); return g;
}
export function makeOil() {
  const m = new THREE.Mesh(new THREE.CircleGeometry(1.0, 28), new THREE.MeshStandardMaterial({ color: '#0a0b10', roughness: 0.06, metalness: 0.75, transparent: true, opacity: 0.93, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.03; m.scale.set(1.15, 1.7, 1); return m;
}
export function makeGantry() {
  const g = new THREE.Group(), steel = M('#c5ced8', { roughness: 0.3, metalness: 0.8 });
  for (const s of [-1, 1]) cyl(g, 0.22, 0.26, 7, steel, s * 5, 3.5, 0, 12);
  const ban = new THREE.Mesh(new THREE.PlaneGeometry(10.8, 2), new THREE.MeshBasicMaterial({ map: bannerTexture(), side: THREE.DoubleSide }));
  ban.position.set(0, 6.2, 0); g.add(ban);
  box(g, 10.9, 0.18, 0.2, steel, 0, 7.25, 0); box(g, 10.9, 0.12, 0.2, steel, 0, 5.15, 0);
  // ligne d'arrivée peinte
  const line = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 1.4), new THREE.MeshBasicMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 32; const x = c.getContext('2d'); for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#fff' : '#111'; x.fillRect(i * 8, j * 8, 8, 8); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })() }));
  line.rotation.x = -Math.PI / 2; line.position.y = 0.035; g.add(line);
  return g;
}
