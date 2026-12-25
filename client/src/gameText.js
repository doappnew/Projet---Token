import { getLang } from './i18n.js';
// Texte bilingue utilisable partout (y compris dans le canvas) : lit la langue au moment de l'appel.
export const T = (fr, en) => (getLang() === 'en' ? en : fr);
