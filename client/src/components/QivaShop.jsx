import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Chest } from './ChestScene.jsx';

// Boutique de QIVA (testnet) : le joueur paie en π de test, le QIVA arrive dans son solde interne.
// Le prix est lu côté serveur dans le pool et verrouillé à la commande ; le navigateur ne choisit jamais de montant.
export default function QivaShop({ token, onChange }) {
  const [d, setD] = useState(null);
  const [msg, setMsg] = useState({ text: '', ok: false });
  const [busy, setBusy] = useState('');
  const load = () => api('/api/qiva/shop', { token }).then(setD).catch((e) => setMsg({ text: e.message, ok: false }));
  useEffect(() => { load(); }, [token]);

  const buy = async (c) => {
    if (!window.Pi) { setMsg({ text: 'Les achats en Pi fonctionnent uniquement dans le Pi Browser.', ok: false }); return; }
    setBusy(c.id); setMsg({ text: '', ok: false });
    try {
      const o = await api('/api/qiva/shop/orders', { method: 'POST', token, body: { chestId: c.id } });
      window.Pi.createPayment({ amount: o.amountPi, memo: o.memo, metadata: { orderId: o.orderId } }, {
        onReadyForServerApproval: (paymentId) => { api('/api/shop/payments/approve', { method: 'POST', token, body: { paymentId } }).catch((e) => { setMsg({ text: e.message, ok: false }); setBusy(''); }); },
        onReadyForServerCompletion: (paymentId) => {
          api('/api/shop/payments/complete', { method: 'POST', token, body: { paymentId } })
            .then((r) => { setMsg({ text: r.credited ? `Merci ! +${o.qiva} ${d.code} ajoutés à ton solde.` : 'Achat déjà enregistré.', ok: true }); onChange?.(); load(); })
            .catch((e) => setMsg({ text: e.message, ok: false }))
            .finally(() => setBusy(''));
        },
        onCancel: () => { setMsg({ text: 'Paiement annulé.', ok: false }); setBusy(''); },
        onError: (err) => { setMsg({ text: `Paiement impossible : ${err?.message || 'erreur Pi'}`, ok: false }); setBusy(''); },
      });
    } catch (e) { setMsg({ text: e.message, ok: false }); setBusy(''); }
  };

  if (!d) return <div className="wl-card"><small>{msg.text || 'Chargement de la boutique…'}</small></div>;
  return (
    <div className="wl-card">
      <b>Boutique {d.code}</b>
      <small>Payée en π de test. Prix du moment : {Number(d.price.piPerQiva).toFixed(4).replace('.', ',')} π par {d.code} ({d.price.source === 'pool' ? 'lu dans le pool' : 'prix fixe'}), marge incluse en plus. Le {d.code} arrive dans ton solde du jeu. Testnet : aucune valeur réelle.</small>
      {!d.enabled && <p className="aq-err">La boutique n’est pas encore activée sur ce serveur.</p>}
      <div className="cs-row">
        {d.chests.map((c) => (
          <div className="cs-chest" key={c.id}>
            <div className="cs-svg"><Chest open={false} /></div>
            <b>{c.qiva} {d.code}</b>
            <span className="cs-price">{String(c.pi).replace('.', ',')} π <small>test</small></span>
            <button className="gold-btn" disabled={!!busy || !d.enabled || c.soldOut} onClick={() => buy(c)}>{c.soldOut ? 'Épuisé' : busy === c.id ? 'Paiement…' : 'Acheter'}</button>
          </div>
        ))}
      </div>
      {msg.text && <p className={msg.ok ? 'okmsg' : 'aq-err'} role="status">{msg.text}</p>}
    </div>
  );
}
