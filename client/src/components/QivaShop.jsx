import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { startPiPayment } from './Auth.jsx';
import { Chest } from './ChestScene.jsx';
import { useLang } from '../i18n.js';

// Boutique de QIVA : le joueur paie en π, le QIVA arrive dans son solde interne.
// Le prix est lu côté serveur dans le pool et verrouillé à la commande ; le navigateur ne choisit jamais de montant.
export default function QivaShop({ token, onChange }) {
  const { tr } = useLang();
  const [d, setD] = useState(null);
  const [msg, setMsg] = useState({ text: '', ok: false });
  const [busy, setBusy] = useState('');
  const load = () => api('/api/qiva/shop', { token }).then(setD).catch((e) => setMsg({ text: e.message, ok: false }));
  useEffect(() => { load(); }, [token]);

  const buy = async (c) => {
    setBusy(c.id); setMsg({ text: '', ok: false });
    try {
      const o = await api('/api/qiva/shop/orders', { method: 'POST', token, body: { chestId: c.id } });
      await startPiPayment({ amount: o.amountPi, memo: o.memo, metadata: { orderId: o.orderId } }, {
        onReadyForServerApproval: (paymentId) => { api('/api/shop/payments/approve', { method: 'POST', token, body: { paymentId } }).catch((e) => { setMsg({ text: e.message, ok: false }); setBusy(''); }); },
        onReadyForServerCompletion: (paymentId) => {
          api('/api/shop/payments/complete', { method: 'POST', token, body: { paymentId } })
            .then((r) => { setMsg({ text: r.credited ? tr(`Merci ! +${o.qiva} ${d.code} ajoutés à ton solde.`, `Thank you! +${o.qiva} ${d.code} added to your balance.`) : tr('Achat déjà enregistré.', 'Purchase already recorded.'), ok: true }); onChange?.(); load(); })
            .catch((e) => setMsg({ text: e.message, ok: false }))
            .finally(() => setBusy(''));
        },
        onCancel: () => { setMsg({ text: tr('Paiement annulé.', 'Payment cancelled.'), ok: false }); setBusy(''); },
        onError: (err) => { setMsg({ text: `${tr('Paiement impossible', 'Payment failed')} : ${err?.message || tr('erreur Pi', 'Pi error')}`, ok: false }); setBusy(''); },
      }, (t) => setMsg({ text: t, ok: false }));
    } catch (e) { setMsg({ text: e?.message || tr('Paiement impossible.', 'Payment failed.'), ok: false }); setBusy(''); }
  };

  if (!d) return <div className="wl-card"><small>{msg.text || tr('Chargement de la boutique…', 'Loading the shop…')}</small></div>;
  return (
    <div className="wl-card">
      <b>{tr(`Boutique ${d.code}`, `${d.code} shop`)}</b>
      <small>{tr(`Payée en π, seul moyen de paiement. Le ${d.code} arrive dans ton solde de jeu. Le QIVA est l’essence du jeu : ni retirable ni échangeable. Ce n’est pas de l’argent.`, `Paid in π, the only payment option. ${d.code} is added to your game balance. QIVA is game fuel: it cannot be withdrawn or exchanged. It is not money.`)}</small>
      {!d.enabled && <p className="aq-err">{tr('La boutique n’est pas encore activée sur ce serveur.', 'The shop is not enabled on this server yet.')}</p>}
      <div className="cs-row">
        {d.chests.map((c) => (
          <div className="cs-chest" key={c.id}>
            <div className="cs-svg"><Chest open={false} /></div>
            <b>{c.qiva} {d.code}</b>
            <span className="cs-price">{String(c.pi).replace('.', tr(',', '.'))} π</span>
            <small className="cs-games">{tr(`≈ ${Math.floor(c.qiva / 10)} partie${c.qiva >= 20 ? 's' : ''} de 10 questions`, `≈ ${Math.floor(c.qiva / 10)} game${c.qiva >= 20 ? 's' : ''} of 10 questions`)}</small>
            <button className="gold-btn" disabled={!!busy || !d.enabled || c.soldOut} onClick={() => buy(c)}>{c.soldOut ? tr('Épuisé', 'Sold out') : busy === c.id ? tr('Paiement…', 'Paying…') : tr('Acheter', 'Buy')}</button>
          </div>
        ))}
      </div>
      {msg.text && <p className={`cs-toast ${msg.ok ? 'okmsg' : 'aq-err'}`} role="status">{msg.text}</p>}
    </div>
  );
}
