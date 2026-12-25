import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { flushIncomplete } from './Auth.jsx';
import QivaShop from './QivaShop.jsx';
import { useLang } from '../i18n.js';

// Espace d'approvisionnement : le QIVA est l'essence du jeu. Le joueur l'achète en π, puis joue directement avec.
// Plus de « pièces » séparées : un seul solde, le QIVA.
export default function ChestShop({ token, onCoins }) {
  const { tr, loc } = useLang();
  const [bal, setBal] = useState(null);
  const [note, setNote] = useState('');
  const load = () => api('/api/qiva/me', { token }).then((d) => { setBal(d.balance); onCoins?.(d.balance); }).catch(() => {});
  useEffect(() => {
    (async () => {
      const d = await flushIncomplete(token);   // un achat resté en suspens est terminé au retour
      if (d) setNote(tr('Un achat précédent a été terminé.', 'A previous purchase was completed.'));
      load();
    })();
  }, [token]);
  return (
    <section className="cs panel" id="qiva-shop" aria-label={tr('Approvisionnement en QIVA', 'QIVA supply')}>
      <div className="cs-head">
        <h2>⚡ {tr('Essence QIVA', 'QIVA fuel')}</h2>
        {bal !== null && <span className="cs-bal">{tr('Solde', 'Balance')} : <b>{bal.toLocaleString(loc)}</b> QIVA</span>}
      </div>
      <small className="muted">{tr('Le QIVA est l’essence du jeu : 1 question = 1 QIVA. Le défi du jour est gratuit. Le QIVA ne se retire pas et n’a aucune valeur monétaire.', 'QIVA is the game’s fuel: 1 question = 1 QIVA. The daily challenge is free. QIVA cannot be withdrawn and has no monetary value.')}</small>
      {note && <p className="okmsg">{note}</p>}
      <QivaShop token={token} onChange={load} />
    </section>
  );
}
