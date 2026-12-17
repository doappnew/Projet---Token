import React from 'react';
import ChestShop from './ChestShop.jsx';

// Fenêtre « Boutique » (depuis Aqua Hunt) : même espace d'approvisionnement que sur l'accueil des jeux.
export default function CoinShop({ token, onClose, onCoins }) {
  return (
    <div className="aq-overlay" role="dialog" aria-modal="true" aria-label="Boutique de pièces">
      <div className="panel aq-shop" style={{ maxWidth: 560 }}>
        <ChestShop token={token} onCoins={onCoins} />
        <button className="ghost-btn wide" onClick={onClose}>Fermer</button>
      </div>
    </div>
  );
}
