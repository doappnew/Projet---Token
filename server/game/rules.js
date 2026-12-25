// Règles du jeu : fonctions pures, testées dans test/rules.test.js.
export const LEVELS = ['debutant', 'intermediaire', 'avance', 'expert'];
export const CATEGORIES = ['culture', 'afrique', 'europe', 'asie', 'oceanie', 'ameriques', 'sciences', 'sport', 'histoire', 'crypto'];
export const XP_PER_CORRECT = { debutant: 10, intermediaire: 15, avance: 20, expert: 30 };
export const DAILY_XP_CAP = 600;
export const GRACE_MS = 2500;
export const READY_WINDOW_MS = 45_000; // délai maximal pour lire l'explication avant de lancer la question suivante // marge pour la latence du réseau

// Réglages par mode. Les temps courts rendent la recherche sur un second appareil peu rentable.
export const MODES = {
  solo:   { count: 10, seconds: 12, lives: null, totalSeconds: null, perLevel: true },
  chrono: { count: 30, seconds: 10, lives: null, totalSeconds: 60 },
  survie: { count: 30, seconds: 10, lives: 3, totalSeconds: null },
  // Défi du jour : mêmes 10 questions pour tous, une tentative par jour, XP doublée (plafond quotidien inchangé)
  defi_jour: { count: 10, seconds: 12, lives: null, totalSeconds: null, xpMultiplier: 2, perLevel: true },
};
// Temps par question selon la difficulté (modes Solo et Défi du jour) : assez pour lire et réfléchir,
// trop court pour chercher la réponse sur un autre appareil.
export const LEVEL_SECONDS = { debutant: 15, intermediaire: 14, avance: 12, expert: 12 };
export const secondsFor = (cfg, level) => (cfg.perLevel && LEVEL_SECONDS[level]) || cfg.seconds;
export const MODE_IDS = Object.keys(MODES);
export const PLAY_MODES = ['solo', 'chrono', 'survie']; // modes lancés depuis une catégorie

// XP pour passer du niveau n au niveau n+1 : 200 + 50n
export const xpForNext = (n) => 200 + 50 * n;
// XP cumulé nécessaire pour atteindre le niveau L : 200(L-1) + 25(L-1)L
export const xpToReach = (L) => 200 * (L - 1) + 25 * (L - 1) * L;

export function levelFromXp(xp) {
  let level = 1;
  while (xpToReach(level + 1) <= xp) level += 1;
  return level;
}

export function rankFromLevel(level) {
  if (level >= 70) return 'Légende';
  if (level >= 45) return 'Maître';
  if (level >= 25) return 'Expert';
  if (level >= 10) return 'Explorateur';
  return 'Débutant';
}

export function progress(xp) {
  const level = levelFromXp(xp);
  const base = xpToReach(level);
  const next = xpToReach(level + 1);
  return { xp, level, rank: rankFromLevel(level), xpInLevel: xp - base, xpNeeded: next - base };
}

// Résultat d'une réponse : correct seulement si dans le temps imparti
export function judgeAnswer({ chosenIndex, correctIndex, elapsedMs, seconds }) {
  const inTime = elapsedMs <= seconds * 1000 + GRACE_MS;
  const correct = inTime && chosenIndex === correctIndex;
  return { correct, timedOut: !inTime };
}

// Points de partie : 100 par bonne réponse + bonus de rapidité jusqu'à 50
export function scoreForAnswer(correct, elapsedMs, seconds = 15) {
  if (!correct) return 0;
  const left = Math.max(0, seconds * 1000 - elapsedMs);
  return 100 + Math.round((left / (seconds * 1000)) * 50);
}

// Signaux anti-triche. Le client ne peut qu'aggraver son cas : le temps passé hors de l'onglet
// qu'il annonce ne sert qu'à retirer des récompenses, jamais à en donner.
export const MIN_HUMAN_MS = 800;   // lire une question et répondre en moins de 0,8 s est impossible
export const MAX_AWAY_MS = 1500;   // onglet quitté plus de 1,5 s pendant la question
export function cheatFlag(correct, elapsedMs, awayMs = 0) {
  if (!correct) return null;
  if (elapsedMs < MIN_HUMAN_MS) return 'trop_rapide';
  if (awayMs > MAX_AWAY_MS) return 'onglet_quitte';
  return null;
}

export const xpForAnswer = (correct, level) => (correct ? XP_PER_CORRECT[level] || 0 : 0);

// Mélange (Fisher-Yates) : renvoie l'ordre d'affichage des 4 options
export function shuffledOrder(rand = Math.random) {
  const a = [0, 1, 2, 3];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Trophées du Quiz : seuils de points dans une même partie (100 points par bonne réponse + bonus de rapidité)
export const QUIZ_TROPHIES = [300, 700, 1200];
export const quizTrophies = (score) => QUIZ_TROPHIES.filter((t) => score >= t).length;
// Coût d'une question en QIVA (hors défi du jour, qui reste gratuit : une seule tentative par jour pour tous)
export const quizQiva = () => { const n = Number(process.env.QUIZ_QIVA); return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 1; };
