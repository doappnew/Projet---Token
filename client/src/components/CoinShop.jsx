import React from 'react';
import ChestShop from './ChestShop.jsx';
import { useLang } from '../i18n.js';

// Fenêtre « Boutique » (depuis Aqua Hunt) : même espace d'approvisionnement que sur l'accueil des jeux.
export default function CoinShop({ token, onClose, onCoins }) {
  const { tr } = useLang();
  return (
    <div className="aq-overlay" role="dialog" aria-modal="true" aria-label={tr('Boutique de QIVA', 'QIVA shop')}>
      <div className="panel aq-shop" style={{ maxWidth: 560 }}>
        <ChestShop token={token} onCoins={onCoins} />
        <button className="ghost-btn wide" onClick={onClose}>{tr('Fermer', 'Close')}</button>
      </div>
    </div>
  );
}
