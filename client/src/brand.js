// Nom et signature : à changer ici (et dans index.html, balise <title>).
export const APP_NAME = 'ORQIVANA';
export const APP_TAGLINE = 'PLAY • LEARN • DISCOVER';
export const taglineFor = (lang) => (lang === 'en' ? 'PLAY • LEARN • DISCOVER' : 'JOUER • APPRENDRE • DÉCOUVRIR');
export const asset = (name) => `/assets/${name}.webp`;

// Les identifiants sont ceux du serveur (voir server/game/rules.js).
export const CATEGORIES = {
  culture:  { label: 'Culture générale',         desc: 'Testez vos connaissances !', img: 'culture-generale',       tone: 'blue' },
  afrique:  { label: 'Afrique',                  desc: 'Découvrez notre continent !', img: 'afrique',                tone: 'green' },
  europe:   { label: 'Europe',                   desc: 'Un continent, mille histoires !', img: 'europe',             tone: 'blue' },
  asie:     { label: 'Asie',                     desc: 'Du Japon à l’Arabie !',       img: 'asie',                   tone: 'orange' },
  ameriques:{ label: 'Amériques',                desc: 'Du Canada à la Patagonie !',  img: 'ameriques',              tone: 'lime' },
  oceanie:  { label: 'Océanie',                  desc: 'Îles, récifs et peuples du Pacifique !', img: 'oceanie',     tone: 'cyan' },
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

// Libellés anglais (le français reste la langue d'origine).
const CAT_EN = {
  culture: ['General knowledge', 'Test your knowledge!'], afrique: ['Africa', 'Discover our continent!'],
  europe: ['Europe', 'One continent, a thousand stories!'], asie: ['Asia', 'From Japan to Arabia!'],
  ameriques: ['The Americas', 'From Canada to Patagonia!'], oceanie: ['Oceania', 'Islands, reefs and peoples of the Pacific!'],
  sciences: ['Science & technology', 'Explore knowledge!'], sport: ['Sport', 'Test your skills!'],
  histoire: ['History & civilizations', 'Travel through time!'], crypto: ['Crypto, blockchain & Web3', 'Learn without speculating.'],
};
export const RANK_EN = { Débutant: 'Beginner', Explorateur: 'Explorer', Expert: 'Expert', Maître: 'Master', Légende: 'Legend' };
export const rankLabel = (r, lang) => (lang === 'en' ? RANK_EN[r] : null) || r;
export const catLabel = (id, lang) => (lang === 'en' && CAT_EN[id] ? CAT_EN[id][0] : CATEGORIES[id]?.label ?? id);
export const catDesc = (id, lang) => (lang === 'en' && CAT_EN[id] ? CAT_EN[id][1] : CATEGORIES[id]?.desc ?? '');
const MODE_EN = { solo: 'Solo', chrono: 'Timer', survie: 'Survival', defi_jour: 'Daily challenge', duel: 'Duel', tournoi: 'Tournament' };
const HINT_EN = { solo: '10 questions', chrono: '60 seconds', survie: '3 lives', duel: 'Soon', tournoi: 'Soon' };
export const modeLabel = (id, lang) => (lang === 'en' ? MODE_EN[id] ?? id : MODE_LABEL[id] ?? id);
export const modeHint = (m, lang) => (lang === 'en' ? HINT_EN[m.id] ?? m.hint : m.hint);
export function countdownLang(seconds, lang) {
  const h = Math.floor(seconds / 3600); const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`;
}
// Récompenses et missions : les textes viennent du serveur en français ; on les traduit ici par identifiant.
export const BADGE_EN = {
  premiere_partie: ['First game', 'Finish a first game.'],
  explorateur: ['Explorer', 'Finish games in 2 different categories.'],
  sans_faute: ['Flawless', 'Win a Solo game or a daily challenge with no mistakes (at least 5 questions).'],
  defi_du_jour: ['Challenge taken', 'Finish a daily challenge.'],
  survivant: ['Survivor', 'Give 10 right answers in a Survival game.'],
  niveau_5: ['Level 5', 'Reach level 5.'],
};
export const MISSION_EN = { repondre_10: 'Answer 10 questions', deux_categories: 'Play in 2 categories', finir_partie: 'Finish a game' };
