// Paliers de détention de QIVA (seuils de travail, à ajuster). Détenir débloque des avantages, sans avantage de classement.
export const TIERS = [
  { id: 'bronze', label: 'Bronze', min: 100, perks: 'Cadre de profil et badge' },
  { id: 'argent', label: 'Argent', min: 500, perks: 'Skins exclusifs (achetés en Pi) et missions premium' },
  { id: 'or', label: 'Or', min: 2000, perks: 'Accès anticipé aux nouveaux jeux et tournois à thème' },
];
export const tierFor = (amount) => [...TIERS].reverse().find((t) => Number(amount) >= t.min) || null;
