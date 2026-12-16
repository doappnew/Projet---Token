// Catalogue des jeux de la plateforme. Pour ajouter un jeu : une ligne ici + son écran dans App.jsx.
// Un jeu "available: false" s'affiche "Bientôt disponible" et ne peut pas être lancé.
export const GAMES = [
  {
    id: 'quiz', available: true, icon: '♛', image: 'culture-generale', promo: 'quiz',
    title: 'ORQIVANA Quiz', tagline: 'Culture, Afrique, sciences, sport, histoire et Web3',
    text: 'Réponds vite et juste : 6 catégories, 4 niveaux, des modes Solo, Chrono, Survie et un défi chaque jour.',
  },
  {
    id: 'aqua', available: true, icon: '🐋', image: 'aqua/blue-whale', promo: 'aqua',
    title: 'ORQIVANA Aqua Hunt', tagline: 'Expédition sous-marine',
    text: 'Vise, tire et capture les poissons de ton océan privé. Évite les coraux, affronte les baleines et améliore ton lanceur.',
  },
  {
    id: 'moto', available: true, icon: '🏍', promo: 'moto',
    title: 'ORQIVANA Moto Rush', tagline: 'Course d’obstacles',
    text: 'Ton pilote file sur une route pleine d’obstacles. Esquive, saute, ramasse les pièces et atteins l’arrivée. Version bêta.',
  },
];
