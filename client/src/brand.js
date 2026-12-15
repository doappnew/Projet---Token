// Nom provisoire : à changer ici (et dans index.html, balise <title>).
export const APP_NAME = 'ORQIVANA';
export const APP_TAGLINE = 'Play · Learn · Grow';

export const CATEGORIES = {
  culture:  { label: 'Culture générale',      color: '#4f8cff', icon: 'M12 3a9 9 0 100 18 9 9 0 000-18zm0 0c2.5 2.4 3.8 5.6 3.8 9S14.500 18.600 12 21m0-18C9.500 5.400 8.200 8.600 8.200 12S9.500 18.600 12 21M3.500 9h17M3.500 15h17' },
  afrique:  { label: 'Afrique',               color: '#2fbf71', icon: 'M9 3l4 1 3 3-1 3 2 3-2 4-3 4-2-3-1-4-3-2 1-4z' },
  sciences: { label: 'Sciences & tech',       color: '#a66cff', icon: 'M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3M8 15h8' },
  sport:    { label: 'Sport',                 color: '#7ddc2f', icon: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 3v18M3 12h18M5.600 5.600c3 3 3 9.800 0 12.800M18.400 5.600c-3 3-3 9.800 0 12.800' },
  histoire: { label: 'Histoire & civilisations', color: '#f2a93b', icon: 'M4 21h16M6 21V10M10 21V10M14 21V10M18 21V10M3 10l9-6 9 6z' },
  crypto:   { label: 'Crypto & Web3',         color: '#27d3c3', icon: 'M12 2l8 4.500v9L12 20l-8-4.500v-9zM12 20v-9M4 6.500l8 4.500 8-4.500' },
};
export const CATEGORY_IDS = Object.keys(CATEGORIES);
