// Outils communs de la scène 3D de Moto Rush : hasard déterministe, bruit, textures dessinées au canvas.
import * as THREE from 'three';

export const h = (a, b = 0) => {
  let x = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};
const sm = (t) => t * t * (3 - 2 * t);
export function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = sm(x - xi), fy = sm(y - yi);
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;

export function canvasTex(w, hgt, draw, { repeat = false, srgb = true, aniso = 1 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = hgt;
  draw(c.getContext('2d'), w, hgt);
  const t = new THREE.CanvasTexture(c);
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

// Asphalte : grain, taches, bandes de roulement, fissures, réparations, marquages. 9,2 m de large sur 24 m de long.
export const ROAD_W = 9.2, ROAD_TILE = 24;
export function asphaltTexture(aniso) {
  return canvasTex(512, 1024, (g, W, H) => {
    const m = (x) => ((x + ROAD_W / 2) / ROAD_W) * W;        // mètres -> pixels (largeur)
    const my = (z) => (z / ROAD_TILE) * H;                      // mètres -> pixels (longueur)
    g.fillStyle = '#42464d'; g.fillRect(0, 0, W, H);
    // taches douces
    for (let i = 0; i < 260; i++) {
      const x = Math.random() * W, y = Math.random() * H, r = 20 + Math.random() * 70, l = Math.random() < 0.5 ? 0 : 255;
      for (const dy of [0, -H, H]) { const gr = g.createRadialGradient(x, y + dy, 0, x, y + dy, r); gr.addColorStop(0, `rgba(${l},${l},${l},.05)`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y + dy - r, r * 2, r * 2); }
    }
    // bandes de roulement (deux par voie)
    for (const lane of [-2.4, 0, 2.4]) for (const off of [-0.62, 0.62]) {
      const x = m(lane + off), w = 0.5 * W / ROAD_W, gr = g.createLinearGradient(x - w, 0, x + w, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, 'rgba(8,8,12,.20)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - w, 0, w * 2, H);
    }
    // réparations (bandes de bitume plus sombre) et joints de dalle
    for (let i = 0; i < 5; i++) {
      const x = Math.random() * W * 0.7, y = Math.random() * H, w = 60 + Math.random() * 160, hh = 12 + Math.random() * 40;
      g.fillStyle = 'rgba(12,14,18,.28)'; g.fillRect(x, y, w, hh); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.2; g.strokeRect(x, y, w, hh);
    }
    g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 2; for (const z of [0, 12]) { g.beginPath(); g.moveTo(0, my(z)); g.lineTo(W, my(z)); g.stroke(); }
    // fissures
    g.lineWidth = 1; for (let i = 0; i < 16; i++) {
      let x = Math.random() * W, y = Math.random() * H; g.strokeStyle = `rgba(0,0,0,${0.25 + Math.random() * 0.25})`; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 7; k++) { x += (Math.random() - 0.5) * 30; y += 10 + Math.random() * 26; g.lineTo(x, y); } g.stroke();
    }
    // grain (granulats)
    const img = g.getImageData(0, 0, W, H), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 34 + (Math.random() < 0.012 ? 38 : 0); d[i] += n; d[i + 1] += n; d[i + 2] += n * 1.05; }
    g.putImageData(img, 0, 0);
    // accotements un peu plus clairs
    g.fillStyle = 'rgba(190,190,180,.10)'; g.fillRect(0, 0, m(-3.95), H); g.fillRect(m(3.95), 0, W - m(3.95), H);
    // marquages : lignes de rive continues, tirets entre voies (3 m de trait, 9 m de vide)
    const paint = (x0, x1, y0, y1, a) => { g.fillStyle = `rgba(236,236,226,${a})`; g.fillRect(x0, y0, x1 - x0, y1 - y0); };
    paint(m(-3.95), m(-3.8), 0, H, 0.92); paint(m(3.8), m(3.95), 0, H, 0.92);
    for (const bx of [-1.2, 1.2]) for (const z0 of [0, 12]) paint(m(bx - 0.075), m(bx + 0.075), my(z0 + 1), my(z0 + 4), 0.9);
    // usure des marquages
    const px = g.getImageData(0, 0, W, H); const dd = px.data; for (let i = 0; i < dd.length; i += 4) { if (dd[i] > 150 && Math.random() < 0.18) { dd[i] -= 40; dd[i + 1] -= 40; dd[i + 2] -= 40; } } g.putImageData(px, 0, 0);
  }, { repeat: true, aniso });
}

export function glowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  return canvasTex(128, 128, (g, w, hh) => { const gr = g.createRadialGradient(w / 2, hh / 2, 0, w / 2, hh / 2, w / 2); gr.addColorStop(0, inner); gr.addColorStop(0.35, 'rgba(255,255,255,.35)'); gr.addColorStop(1, outer); g.fillStyle = gr; g.fillRect(0, 0, w, hh); });
}
export function blobTexture() {
  return canvasTex(64, 64, (g, w, hh) => { const gr = g.createRadialGradient(w / 2, hh / 2, 0, w / 2, hh / 2, w / 2); gr.addColorStop(0, 'rgba(0,0,0,.65)'); gr.addColorStop(0.6, 'rgba(0,0,0,.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, hh); });
}
export function windowTexture(lit) {
  return canvasTex(64, 64, (g, w, hh) => {
    g.fillStyle = lit ? '#000' : '#9aa4ad'; g.fillRect(0, 0, w, hh);
    for (let y = 4; y < hh; y += 12) for (let x = 4; x < w; x += 12) {
      const on = Math.random() < 0.55; g.fillStyle = lit ? (on ? '#ffd88a' : '#000') : (on ? '#3a4d62' : '#566a7d'); g.fillRect(x, y, 7, 8);
    }
  }, { repeat: true });
}
export function stripeTexture() {
  return canvasTex(128, 32, (g, w, hh) => { g.fillStyle = '#f4f1e8'; g.fillRect(0, 0, w, hh); g.fillStyle = '#e0392f'; for (let x = -hh; x < w + hh; x += 32) { g.beginPath(); g.moveTo(x, hh); g.lineTo(x + 16, hh); g.lineTo(x + 16 + hh, 0); g.lineTo(x + hh, 0); g.fill(); } });
}
export function skyTexture(stops) {
  return canvasTex(8, 256, (g, w, hh) => { const gr = g.createLinearGradient(0, 0, 0, hh); stops.forEach(([p, c]) => gr.addColorStop(p, c)); g.fillStyle = gr; g.fillRect(0, 0, w, hh); });
}
export function bannerTexture() {
  return canvasTex(512, 96, (g, w, hh) => {
    g.fillStyle = '#10243a'; g.fillRect(0, 0, w, hh);
    for (let i = 0; i < 32; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#fff' : '#111'; g.fillRect(i * 16, j * 12, 16, 12); }
    for (let i = 0; i < 32; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(i * 16, hh - 24 + j * 12, 16, 12); }
    g.fillStyle = '#ffd24a'; g.font = '900 44px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ARRIVÉE', w / 2, hh / 2);
  });
}

// ---- décor de circuit : bordures, grillage, panneaux LED, tribunes
export function kerbTexture() { // bordure rouge et blanche, un carré = 1 m
  return canvasTex(64, 128, (g, w, hh) => { for (let i = 0; i < 2; i++) { g.fillStyle = i ? '#e9e9e4' : '#d3262d'; g.fillRect(0, i * 64, w, 64); } const img = g.getImageData(0, 0, w, hh), d = img.data; for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 26; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(img, 0, 0); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, 4, hh); }, { repeat: true });
}
export function fenceTexture() { // grillage losange (transparent)
  return canvasTex(64, 64, (g, w, hh) => { g.clearRect(0, 0, w, hh); g.strokeStyle = 'rgba(205,212,218,.85)'; g.lineWidth = 1.5; g.beginPath(); for (let i = -w; i <= w * 2; i += 16) { g.moveTo(i, 0); g.lineTo(i + w, hh); g.moveTo(i + w, 0); g.lineTo(i, hh); } g.stroke(); }, { repeat: true });
}
export function ledTexture(kind) { // panneau LED : chevrons lumineux
  return canvasTex(512, 96, (g, w, hh) => {
    g.fillStyle = kind === 'red' ? '#240609' : '#06141f'; g.fillRect(0, 0, w, hh); g.fillStyle = '#1b2430'; g.fillRect(0, 0, w, 6); g.fillRect(0, hh - 6, w, 6);
    const c = kind === 'red' ? '#ff3a4a' : '#38d4ff'; g.strokeStyle = c; g.lineWidth = 14; g.lineCap = 'round'; g.shadowColor = c; g.shadowBlur = 16;
    for (let i = 0; i < 6; i++) { const x = 40 + i * 84; g.beginPath(); g.moveTo(x, 20); g.lineTo(x + 34, hh / 2); g.lineTo(x, hh - 20); g.stroke(); }
  });
}
export function crowdTexture() { // gradins avec spectateurs en petits points de couleur
  return canvasTex(512, 128, (g, w, hh) => {
    g.fillStyle = '#4d5560'; g.fillRect(0, 0, w, hh);
    const cols = ['#c8382d', '#e9e9e9', '#2c5ea8', '#f2c230', '#2a2a2e', '#d98a3a', '#3e8f56', '#b9c3cf'];
    for (let r = 0; r < 10; r++) { g.fillStyle = r % 2 ? '#3d444e' : '#586170'; g.fillRect(0, r * 12.8, w, 4);
      for (let x = 3; x < w; x += 7 + Math.random() * 3) { if (Math.random() < 0.12) continue; g.fillStyle = cols[(Math.random() * cols.length) | 0]; g.beginPath(); g.arc(x, r * 12.8 + 8, 3.1, 0, 7); g.fill(); g.fillStyle = '#d7a780'; g.beginPath(); g.arc(x, r * 12.8 + 3.3, 1.9, 0, 7); g.fill(); } }
  });
}
