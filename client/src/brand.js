// Nom et signature : à changer ici (et dans index.html, balise <title>).
export const APP_NAME = 'ORQIVANA';
export const APP_TAGLINE = 'PLAY • LEARN • WIN';
export const asset = (name) => `/assets/${name}.webp`;

// Les identifiants sont ceux du serveur (voir server/game/rules.js).
export const CATEGORIES = {
  culture:  { label: 'Culture générale',         desc: 'Testez vos connaissances !', img: 'culture-generale',       tone: 'blue' },
  afrique:  { label: 'Afrique',                  desc: 'Découvrez notre continent !', img: 'afrique',                tone: 'green' },
  sciences: { label: 'Sciences & technologies',  desc: 'Explorez le savoir !',        img: 'sciences-technologies',  tone: 'cyan' },
  sport:    { label: 'Sport',                    desc: 'Testez vos compétences !',    img: 'sport',                  tone: 'lime' },
  histoire: { label: 'Histoire & civilisations', desc: 'Voyagez dans le temps !',     img: 'histoire-civilisations', tone: 'orange' },
  crypto:   { label: 'Crypto, blockchain & Web3', desc: 'Apprendre sans spéculer.',   img: 'crypto-web3',            tone: 'violet' },
};
export const CATEGORY_IDS = Object.keys(CATEGORIES);

// Modes réellement jouables : solo, chrono, survie. Duel et tournoi ne sont pas encore pris en charge par le serveur.
export const MODES = [
  { id: 'solo',    label: 'Solo',    hint: '10 questions', glyph: '◆', tone: 'violet' },
  { id: 'chrono',  label: 'Chrono',  hint: '60 secondes',  glyph: '◷', tone: 'blue' },
  { id: 'survie',  label: 'Survie',  hint: '3 vies',       glyph: '♥', tone: 'orange' },
  { id: 'duel',    label: 'Duel',    hint: 'Bientôt',      glyph: '⚔', tone: 'green', soon: true },
  { id: 'tournoi', label: 'Tournoi', hint: 'Bientôt',      glyph: '♛', tone: 'pink',  soon: true },
];
export const MODE_LABEL = { solo: 'Solo', chrono: 'Chrono', survie: 'Survie', defi_jour: 'Défi du jour' };

export function countdown(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`;
}
