import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { flushIncomplete } from './Auth.jsx';

// Boutique de pièces payée en Pi. Le navigateur ne choisit jamais un montant : il demande une commande au serveur,
// qui fixe le pack et le prix, puis il passe le paiement à Pi ; le serveur vérifie tout auprès de Pi avant de créditer.
export default function CoinShop({ token, onClose, onCoins }) {
  const [data, setData] = useState(null);
  const [msg, setMsg] = useState({ text: '', ok: false });
  const [busy, setBusy] = useState('');

  useEffect(() => {
    (async () => {
      const d = await flushIncomplete(token);
      if (d?.credited) { onCoins?.(d.coins); setMsg({ text: `Achat précédent terminé : +${d.packCoins} 🪙`, ok: true }); }
      try { setData(await api('/api/shop/packs', { token })); } catch (e) { setMsg({ text: e.message, ok: false }); }
    })();
  }, [token]);

  const buy = async (pack) => {
    if (!window.Pi) { setMsg({ text: 'Les achats en Pi fonctionnent uniquement dans le Pi Browser.', ok: false }); return; }
    setBusy(pack.id); setMsg({ text: '', ok: false });
    try {
      const o = await api('/api/shop/orders', { method: 'POST', token, body: { packId: pack.id } });
      window.Pi.createPayment({ amount: o.amountPi, memo: o.memo, metadata: { orderId: o.orderId } }, {
        onReadyForServerApproval: (paymentId) => {
          api('/api/shop/payments/approve', { method: 'POST', token, body: { paymentId } })
            .catch((e) => { setMsg({ text: e.message, ok: false }); setBusy(''); });
        },
        onReadyForServerCompletion: (paymentId) => {
          api('/api/shop/payments/complete', { method: 'POST', token, body: { paymentId } })
            .then((d) => { onCoins?.(d.coins); setMsg({ text: d.credited ? `Merci ! +${pack.coins} 🪙 ajoutées.` : 'Achat déjà enregistré.', ok: true }); })
            .catch((e) => setMsg({ text: e.message, ok: false }))
            .finally(() => setBusy(''));
        },
        onCancel: () => { setMsg({ text: 'Paiement annulé.', ok: false }); setBusy(''); },
        onError: (err) => { setMsg({ text: `Paiement impossible : ${err?.message || 'erreur Pi'}`, ok: false }); setBusy(''); },
      });
    } catch (e) { setMsg({ text: e.message, ok: false }); setBusy(''); }
  };

  return (
    <div className="aq-overlay" role="dialog" aria-modal="true" aria-label="Boutique de pièces">
      <div className="panel aq-shop">
        <h2>Boutique de pièces</h2>
        <p className="muted">Paiements de test en Pi. Les pièces sont virtuelles, sans valeur monétaire, non retirables.</p>
        {data && !data.configured && <p className="aq-err">Les paiements Pi ne sont pas encore activés sur ce serveur.</p>}
        <div className="aq-packs-list">
          {data?.packs.map((p) => (
            <div className="aq-pack" key={p.id}>
              <div><b>{p.label}</b><small>{p.coins} 🪙</small></div>
              <button className="gold-btn" disabled={!!busy || !data.configured} onClick={() => buy(p)}>{busy === p.id ? 'Paiement…' : `${p.pi} π`}</button>
            </div>
          ))}
        </div>
        {msg.text && <p className={msg.ok ? 'okmsg' : 'aq-err'} role="status">{msg.text}</p>}
        <button className="ghost-btn wide" onClick={onClose} disabled={!!busy}>Fermer</button>
      </div>
    </div>
  );
}
