// Génère client/src/styles.light.css : le thème clair, calculé automatiquement à partir de styles.css.
// Fonds sombres -> clairs (teinte émeraude), textes clairs -> foncés, couleurs vives (accents) conservées,
// violets/pourpres ramenés vers l'émeraude. Les écrans « spectacle » (accueil, vidéos, effets) restent sombres.
import fs from 'node:fs';
import postcss from 'postcss';

const ARG = process.argv[2];
const MODE = ARG === 'emerald' || ARG === 'sky' ? 'emerald' : 'light'; // 'emerald' = thème sombre recoloré
const TARGET = ARG === 'sky' ? 213 : 163;
const OUTNAME = ARG === 'sky' ? 'sky' : ARG === 'emerald' ? 'emerald' : 'light';
const src = fs.readFileSync('src/styles.css', 'utf8');
const KEEP_DARK = MODE === 'emerald' ? /splash|\.sp-|\.fx|confetti|\.dcm|\.dcb/ : /splash|\.sp-|\.fx|confetti|esp-hero|esp-car|esp-ticker|esp-cat-video|\.dcm|\.dcb|help-fab|help-chat-head|promo|\.vid|video|hero-shade|esp-game-art|mascot-glow|cat-card-art/;

function toHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2;
  if (mx !== mn) {
    const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60;
  }
  return [h, s, l];
}
function fromHsl(h, s, l) {
  h = ((h % 360) + 360) % 360 / 360;
  const f = (p, q, t) => { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  if (s === 0) { const v = Math.round(l * 255); return [v, v, v]; }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  return [f(p, q, h + 1 / 3), f(p, q, h), f(p, q, h - 1 / 3)].map((x) => Math.round(x * 255));
}
const NAMED = { white: '#ffffff', black: '#000000' };
const COLOR_RE = /#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3,4}\b|rgba?\([^)]*\)|\b(?:white|black)\b/g;
function parse(tok) {
  tok = NAMED[tok.toLowerCase()] || tok;
  if (tok[0] === '#') {
    let h = tok.slice(1); if (h.length <= 4) h = h.split('').map((c) => c + c).join('');
    const n = (i) => parseInt(h.slice(i, i + 2), 16);
    return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) / 255 : 1 };
  }
  const m = tok.match(/rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.%]+))?\s*\)/);
  if (!m) return null;
  let a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
  return { r: +m[1], g: +m[2], b: +m[3], a };
}
const fmt = (r, g, b, a) => (a >= 0.995 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${+a.toFixed(3)})`);

const hueToEmerald = (h, s) => (h >= (ARG === 'sky' ? 150 : 185) && h <= 335 && s > 0.1 ? TARGET : h);
function econv(tok) {
  const c = parse(tok); if (!c) return tok;
  const [h, s, l] = toHsl(c.r, c.g, c.b);
  const [r, g, b] = fromHsl(hueToEmerald(h, s), s, l); return fmt(r, g, b, c.a);
}
let acc = false; // une couleur d'accent a été conservée dans la règle en cours
function conv(tok, mode) {
  const c = parse(tok); if (!c) return tok;
  let [h, s, l] = toHsl(c.r, c.g, c.b);
  const purple = h >= 250 && h <= 320 && s > 0.2;
  const accent = s >= 0.5 && l >= 0.38 && l <= 0.82;
  if (accent) {
    if (mode === 'bg' || mode === 'border') acc = true;
    if (purple) h = 172;
    if (mode === 'text' && l > 0.6) l = 0.33; // jaune clair sur fond blanc illisible : or foncé
    const [r, g, b] = fromHsl(h, s, l); return fmt(r, g, b, c.a);
  }
  if (mode === 'shadow') { const [r, g, b] = c.a > 0 && l < 0.25 ? [20, 60, 60] : [c.r, c.g, c.b]; return fmt(r, g, b, Math.min(c.a, 1) * 0.35); }
  if (mode === 'text') {
    if (l > 0.55) { l = Math.min(0.2, 1 - l + 0.04); s = Math.min(s, 0.45); } else return tok;
  } else { // fond ou bordure
    if (l < 0.5 || (l >= 0.5 && s < 0.2)) { l = Math.min(0.97, 1.0 - l * 0.12 - 0.04 - (l > 0.5 ? (l - 0.5) * 0.3 : 0)); }
    if (l > 0.5 && c.a >= 0.995) { /* ok */ }
    s = Math.min(s, 0.28); if (h >= 185 || h < 20) h = 172;
    if (mode === 'border') l = Math.min(l, 0.82);
  }
  const [r, g, b] = fromHsl(h, s, l); return fmt(r, g, b, c.a);
}
const modeOf = (prop) => (MODE === 'emerald' && prop.startsWith('--')) ? 'bg' : /^(background|background-color|background-image)$/.test(prop) ? 'bg'
  : /^(border|border-(top|right|bottom|left)(-color)?|border-color|outline|outline-color)$/.test(prop) ? 'border'
  : /shadow|filter/.test(prop) ? 'shadow'
  : /^(color|fill|stroke|-webkit-text-fill-color|-webkit-text-stroke|caret-color)$/.test(prop) ? 'text' : null;

const root = postcss.parse(src);
const out = postcss.root();
function selectorKept(sel) { return KEEP_DARK.test(sel); }
function walkRules(container, into) {
  container.each((node) => {
    if (node.type === 'atrule') {
      if (/keyframes|font-face/.test(node.name)) return;
      const copy = node.clone({ nodes: [] }); walkRules(node, copy); if (copy.nodes.length) into.append(copy);
    } else if (node.type === 'rule') {
      if (selectorKept(node.selector)) return;
      acc = false; const decls = [];
      node.each((d) => { if (d.type !== 'decl') return; const m = modeOf(d.prop); if (m && COLOR_RE.test(d.value)) { COLOR_RE.lastIndex = 0; decls.push({ prop: d.prop, value: d.value, m }); } COLOR_RE.lastIndex = 0; });
      const r = node.clone({ nodes: [] }); let any = false;
      // 1er passage : fonds et bordures (détecte les accents)
      for (const d of decls.filter((x) => x.m !== 'text')) { r.append({ prop: d.prop, value: d.value.replace(COLOR_RE, (t) => (MODE === 'emerald' ? econv(t) : conv(t, d.m))) }); any = true; }
      // 2e passage : textes, sauf s'ils reposent sur un fond d'accent (bouton jaune, pastille…)
      if (!acc || MODE === 'emerald') for (const d of decls.filter((x) => x.m === 'text')) { r.append({ prop: d.prop, value: d.value.replace(COLOR_RE, (t) => (MODE === 'emerald' ? econv(t) : conv(t, 'text'))) }); any = true; }
      if (any) into.append(r);
    }
  });
}
walkRules(root, out);
const base = MODE === 'emerald' ? `/* GÉNÉRÉ par scripts/make-light-css.mjs emerald : ne pas modifier à la main. */\n:root { background: #04201c; }\n` : `/* GÉNÉRÉ par scripts/make-light-css.mjs : ne pas modifier à la main. */
:root[data-theme="light"] { --text: #12302f; --muted: #4d6f6c; --line: rgba(10, 110, 100, .26); --panel: #f2f8f6; color: #12302f; background: #ffffff; }
:root[data-theme="light"] body { background: #ffffff; color: #12302f; }
`;
const SKY = `
body { background: radial-gradient(ellipse at 50% -8%, #52b6ff 0, #1f6fd6 26%, #123a94 52%, #0a1c5e 78%, #050d36 100%) fixed; }
:root { background: #07154a; }
.splash { background: radial-gradient(ellipse at 50% 16%, #5fc0ff 0, #2377de 34%, #123a94 64%, #060f3d 100%); }
.splash .wordmark { text-shadow: 0 4px 0 #0f2f86, 0 0 26px rgba(255, 255, 255, .4); }
.splash .sp-cats { background: rgba(6, 15, 61, .45); }
.sp-bar span { background: linear-gradient(90deg, #ffffff, #9fd8ff); }
`;
const extra = MODE === 'emerald' ? (ARG === 'sky' ? SKY : `\n.splash { background: radial-gradient(ellipse at 50% 18%, #19b394 0, #0b7a6a 36%, #064a46 70%, #021f22 100%); }\n`) : `
/* Retouches manuelles du thème clair */
:root[data-theme="light"] { --gold2: #0b7a69; }
.esp-hero, .esp-car, .esp-ticker, .splash { color: #fff; --muted: #e1f1fb; --text: #fff; }
.esp h2, .esp-cats h2, .esp-why h2, .esp-steps h2 { color: #0b6b5d; }
.esp-cat-ch { color: #a05a00; }
.esp-cat { background: linear-gradient(180deg, #ffffff, #eef7f5); }
.help-chat { background: #fff; color: #12302f; }
.help-chat-body p.help-bot { background: #e6f3f0; color: #12302f; }
.help-chat-form input { background: #f1f8f6; color: #12302f; border-color: rgba(10,110,100,.3); }
.help-sugg { color: #a05a00; border-color: rgba(160,90,0,.4); }
.bottom-nav { background: rgba(255,255,255,.97); border-top-color: rgba(10,110,100,.3); }
.bottom-nav button { color: #3f6663; }
`;
fs.writeFileSync(`src/styles.${OUTNAME}.css`, base + out.toString() + extra);
console.log(MODE, 'ok');
