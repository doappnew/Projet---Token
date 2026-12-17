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
// La moto et le pilote sont une vraie image (découpée dans le visuel de référence fourni par l'utilisateur), posée comme un
// panneau face à la caméra. Elle penche dans les virages ; les flammes de boost sont ajoutées par-dessus.
export const RIDER_W = 0.77, RIDER_H = 1.9;
export function makeBike() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const tex = new THREE.TextureLoader().load('/assets/moto/rider.webp'); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.04, toneMapped: false });
  const sprite = new THREE.Mesh(new THREE.PlaneGeometry(RIDER_W, RIDER_H), mat); sprite.position.y = RIDER_H / 2 + 0.01; body.add(sprite);
  // flammes de boost vues depuis l'arrière : halo bleu + noyau blanc + traîne, en sprites additifs (aucun volume solide)
  const flames = [], gl = flameGlow();
  const spr = (color, sx, sy, z, op) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: gl, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.set(sx, sy, 1); s.position.z = z; return s; };
  for (const x of [-0.29, 0.29]) {
    const g = new THREE.Group(); g.position.set(x, 0.62, 0.1); body.add(g);
    g.add(spr('#2aa8ff', 1.5, 1.3, 0.2, 0.9), spr('#7fd8ff', 0.85, 0.75, 0.5, 0.8), spr('#ffffff', 0.45, 0.4, 0.1, 1), spr('#2c8cff', 0.8, 0.7, 1.2, 0.5));
    g.visible = false; flames.push(g);
  }
  root.userData = { body, flames, sprite, spokes: new THREE.Object3D(), tailMat: { emissiveIntensity: 0 } };
  const sh2 = blob(1.3, 3.0); root.add(sh2); root.userData.shadow = sh2;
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
  m.rotation.x = -Math.PI / 2; m.position.y = 0.03; m.scale.set(0.8, 1.2, 1); return m;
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
