// Catalogue des jeux de la plateforme. Pour ajouter un jeu : une ligne ici + son écran dans App.jsx.
// Un jeu "available: false" s'affiche "Bientôt disponible" et ne peut pas être lancé.
export const GAMES = [
  {
    id: 'quiz', available: true, icon: '♛', image: 'culture-generale', promo: 'quiz',
    title: 'ORQIVANA Quiz', tagline: 'Culture, Afrique, sciences, sport, histoire et Web3',
    text: 'Réponds vite et juste : 6 catégories, 4 niveaux, des modes Solo, Chrono, Survie et un défi chaque jour.',
    en: { tagline: 'General knowledge, Africa, science, sport, history and Web3', text: 'Answer fast and right: 6 categories, 4 levels, Solo, Chrono and Survival modes, plus a daily challenge.' },
  },
  {
    id: 'aqua', available: true, icon: '🐋', image: 'aqua/blue-whale', promo: 'aqua',
    title: 'ORQIVANA Aqua Hunt', tagline: 'Expédition sous-marine',
    text: 'Vise, tire et capture les poissons de ton océan privé. Évite les coraux, affronte les baleines et améliore ton lanceur.',
    en: { tagline: 'Underwater expedition', text: 'Aim, shoot and catch the fish in your private ocean. Avoid the coral, face the whales and upgrade your launcher.' },
  },
  {
    id: 'moto', available: true, icon: '🏍', promo: 'moto',
    title: 'ORQIVANA Moto Rush', tagline: 'Course d’obstacles',
    text: 'Ton pilote file sur une route pleine d’obstacles. Esquive, saute, ramasse les pièces et atteins l’arrivée. Version bêta.',
    en: { tagline: 'Obstacle race', text: 'Your rider speeds down a road full of obstacles. Dodge, jump, grab the coins and reach the finish. Beta version.' },
  },
];
