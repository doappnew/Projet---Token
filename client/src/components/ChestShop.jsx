import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { flushIncomplete } from './Auth.jsx';
import QivaShop from './QivaShop.jsx';

// Espace d'approvisionnement : le QIVA est l'essence du jeu. Le joueur l'achète en π (testnet), puis joue directement avec.
// Plus de « pièces » séparées : un seul solde, le QIVA.
export default function ChestShop({ token, onCoins }) {
  const [bal, setBal] = useState(null);
  const [note, setNote] = useState('');
  const load = () => api('/api/qiva/me', { token }).then((d) => { setBal(d.balance); onCoins?.(d.balance); }).catch(() => {});
  useEffect(() => {
    (async () => {
      const d = await flushIncomplete(token);   // un achat resté en suspens est terminé au retour
      if (d) setNote('Un achat précédent a été terminé.');
      load();
    })();
  }, [token]);
  return (
    <section className="cs panel" aria-label="Approvisionnement en QIVA">
      <div className="cs-head">
        <h2>⚡ Essence QIVA</h2>
        {bal !== null && <span className="cs-bal">Solde : <b>{bal.toLocaleString('fr-FR')}</b> QIVA</span>}
      </div>
      <small className="muted">Le QIVA est l’essence du jeu : tu l’achètes en π, puis tu joues avec. Chaque tir ou chaque question coûte du QIVA. Testnet : aucune valeur réelle.</small>
      {note && <p className="okmsg">{note}</p>}
      <QivaShop token={token} onChange={load} />
    </section>
  );
}
