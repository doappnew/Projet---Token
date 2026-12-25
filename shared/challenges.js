// Défis du jour : calculés à partir de la date (UTC), donc identiques pour tous les joueurs et vérifiables par le serveur.
// Aucune récompense chiffrée ici : le montant réel dépendra du lot du jour (voir docs/ECONOMIE.md).
export const utcDay = (d = new Date()) => d.toISOString().slice(0, 10);

function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  h = Math.imul(h ^ (h >>> 15), 0x2C1B3C6D) >>> 0;
  return (h ^ (h >>> 13)) >>> 0;
}
const pick = (day, salt, arr) => arr[hashStr(`${day}:${salt}`) % arr.length];

// live : le défi est déjà jouable et suivi par le serveur. Sinon l'écran affiche « Bientôt ».
export function challengesFor(day = utcDay()) {
  const fish = pick(day, 'aqua', [20, 25, 30, 35]);
  const lvl = pick(day, 'moto', [1, 2, 3]);
  return [
    { id: 'quiz-seuil', game: 'quiz', kind: 'seuil', icon: '♛', title: 'Défi du jour Quiz', goal: 'Au moins 8 bonnes réponses sur 10', reward: '⚡ QIVA + 🏅 badge', live: true },
    { id: 'quiz-debutant', game: 'quiz', kind: 'seuil', icon: '🌱', title: 'Défi Débutant', goal: '10 questions faciles, pour bien démarrer', reward: '🏅 XP ×2', live: true },
    { id: 'quiz-intermediaire', game: 'quiz', kind: 'seuil', icon: '🔥', title: 'Défi Intermédiaire', goal: '10 questions de niveau moyen', reward: '🏅 XP ×2', live: true },
    { id: 'quiz-avance', game: 'quiz', kind: 'seuil', icon: '⚔️', title: 'Défi Avancé', goal: '10 questions difficiles', reward: '🏅 XP ×2', live: true },
    { id: 'quiz-expert', game: 'quiz', kind: 'seuil', icon: '👑', title: 'Défi Expert', goal: 'Les questions les plus dures', reward: '🏅 XP ×2', live: false },
    { id: 'aqua-seuil', game: 'aqua', kind: 'seuil', icon: '🐋', title: 'Chasse du jour', goal: `Capture ${fish} poissons en une partie`, reward: '⚡ QIVA + 🏅 badge', live: false, target: fish },
    { id: 'moto-seuil', game: 'moto', kind: 'seuil', icon: '🏍', title: 'Course du jour', goal: `Termine le niveau ${lvl} avec au moins 1 vie`, reward: '⚡ QIVA de jeu', live: true, target: lvl },
    { id: 'moto-classement', game: 'moto', kind: 'classement', icon: '🏆', title: 'Course des champions', goal: 'Le meilleur temps du jour, même parcours pour tous', reward: '⚡ QIVA de jeu pour le Top 10', live: true },
  ];
}

// Secondes avant le prochain changement de jour (minuit UTC).
export const secondsToReset = (now = Date.now()) => { const d = new Date(now); return Math.max(0, Math.floor((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1) - now) / 1000)); };

// Parcours Moto du jour : même graine et même niveau pour tous (les deux défis Moto partagent la même course).
export const motoDaily = (day = utcDay()) => ({ seed: hashStr(`${day}:moto-seed`), level: pick(day, 'moto', [1, 2, 3]) });
