import { useSyncExternalStore } from 'react';

// Langue de l'interface : « fr » ou « en ». Choix gardé sur l'appareil ; par défaut l'anglais.
const KEY = 'orq_lang';
const read = () => {
  try { const v = localStorage.getItem(KEY); if (v === 'fr' || v === 'en') return v; } catch { /* ignoré */ }
  return 'en';
};
let lang = read();
const subs = new Set();
export const getLang = () => lang;
export function setLang(l) {
  if (l !== 'fr' && l !== 'en') return;
  lang = l;
  try { localStorage.setItem(KEY, l); } catch { /* ignoré */ }
  try { document.documentElement.lang = l; } catch { /* ignoré */ }
  subs.forEach((f) => f());
}
const sub = (f) => { subs.add(f); return () => subs.delete(f); };
// Renvoie un traducteur : tr('texte français', 'English text'). Les composants se redessinent au changement de langue.
export function useLang() {
  const l = useSyncExternalStore(sub, getLang, () => 'fr');
  return { lang: l, loc: l === 'en' ? 'en-US' : 'fr-FR', tr: (fr, en) => (l === 'en' && en != null ? en : fr) };
}
try { document.documentElement.lang = lang; } catch { /* ignoré */ }
