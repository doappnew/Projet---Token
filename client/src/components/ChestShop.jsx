import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import { flushIncomplete, startPiPayment } from './Auth.jsx';
import { Chest } from './ChestScene.jsx';
import QivaShop from './QivaShop.jsx';

// Espace d'approvisionnement : 10 coffres alignés (pièces contre Pi de test). Le navigateur ne choisit jamais un montant :
// il demande une commande au serveur (prix et pièces fixés côté serveur), paie via Pi, puis le serveur vérifie auprès de Pi avant de créditer.
export default function ChestShop({ token, onCoins }) {
  const [data, setData] = useState(null);
  const [coins, setCoins] = useState(null);
  const [msg, setMsg] = useState({ text: '', ok: false });
  const [busy, setBusy] = useState('');
  const [qv, setQv] = useState(null);   // coffres payés en QIVA (l'essence du jeu)
  const [showQ, setShowQ] = useState(false);
  const loadQ = () => api('/api/qiva/chests', { token }).then(setQv).catch(() => {});
  useEffect(() => { loadQ(); }, [token]);

  useEffect(() => {
    (async () => {
      const d = await flushIncomplete(token);
      if (d?.credited) { setCoins(d.coins); setMsg({ text: `Achat précédent terminé : +${d.packCoins} 🪙`, ok: true }); }
      try { setData(await api('/api/shop/packs', { token })); } catch (e) { setMsg({ text: e.message, ok: false }); }
      try { const s = await api('/api/aqua/state', { token }); if (typeof s.coins === 'number') setCoins((c) => c ?? s.coins); } catch { /* facultatif */ }
    })();
  }, [token]);

  const buyWithQiva = async (pack) => {
    setBusy(pack.id); setMsg({ text: '', ok: false });
    try {
      const r = await api('/api/qiva/buy-chest', { method: 'POST', token, body: { packId: pack.id } });
      setCoins(r.coins); onCoins?.(r.coins); setQv((q) => q && { ...q, balance: r.balance });
      setMsg({ text: `+${r.added.toLocaleString('fr-FR')} 🪙 pour ${r.qiva} QIVA.`, ok: true });
    } catch (e) { setMsg({ text: e.message, ok: false }); if (/insuffisant/i.test(e.message)) setShowQ(true); }
    setBusy('');
  };

  const buy = async (pack) => {
    if (!window.Pi) { setMsg({ text: 'Les achats en Pi fonctionnent uniquement dans le Pi Browser.', ok: false }); return; }
    setBusy(pack.id); setMsg({ text: '', ok: false });
    try {
      const o = await api('/api/shop/orders', { method: 'POST', token, body: { packId: pack.id } });
      await startPiPayment({ amount: o.amountPi, memo: o.memo, metadata: { orderId: o.orderId } }, {
        onReadyForServerApproval: (paymentId) => {
          api('/api/shop/payments/approve', { method: 'POST', token, body: { paymentId } }).catch((e) => { setMsg({ text: e.message, ok: false }); setBusy(''); });
        },
        onReadyForServerCompletion: (paymentId) => {
          api('/api/shop/payments/complete', { method: 'POST', token, body: { paymentId } })
            .then((d) => { setCoins(d.coins); onCoins?.(d.coins); setMsg({ text: d.credited ? `Merci ! +${pack.coins} 🪙 ajoutées.` : 'Achat déjà enregistré.', ok: true }); })
            .catch((e) => setMsg({ text: e.message, ok: false }))
            .finally(() => setBusy(''));
        },
        onCancel: () => { setMsg({ text: 'Paiement annulé.', ok: false }); setBusy(''); },
        onError: (err) => { setMsg({ text: `Paiement impossible : ${err?.message || 'erreur Pi'}`, ok: false }); setBusy(''); },
      }, (t) => setMsg({ text: t, ok: false }));
    } catch (e) { setMsg({ text: e?.message || 'Paiement impossible.', ok: false }); setBusy(''); }
  };

  return (
    <section className="cs panel" aria-label="Espace d’approvisionnement">
      <div className="cs-head">
        <h2>🪙 Approvisionnement</h2>
        {coins !== null && <span className="cs-bal">Solde : <b>{coins.toLocaleString('fr-FR')}</b> 🪙</span>}
      </div>
      {qv?.enabled ? (
        <>
          <div className="cs-qbal"><span>Ton essence : <b>{qv.balance.toLocaleString('fr-FR')} QIVA</b></span><button className="ghost-btn" onClick={() => setShowQ((v) => !v)}>{showQ ? 'Fermer' : '＋ Obtenir du QIVA (en π)'}</button></div>
          <small className="muted">Le QIVA est l’essence du jeu : tu l’échanges contre des pièces pour jouer. Les pièces sont virtuelles, sans valeur, non retirables. Testnet.</small>
          {showQ && <QivaShop token={token} onChange={loadQ} />}
        </>
      ) : <small className="muted">Choisis un coffre. Prix en π de test (estimations). Les pièces servent à jouer : virtuelles, sans valeur, non retirables.</small>}
      {data && !data.configured && !qv?.enabled && <p className="aq-err">Les paiements Pi ne sont pas encore activés sur ce serveur.</p>}
      <div className="cs-row">
        {(data?.packs || []).map((p) => (
          <div className="cs-chest" key={p.id}>
            <div className="cs-svg"><Chest open={false} /></div>
            <b>{p.coins.toLocaleString('fr-FR')} 🪙</b>
            {qv?.enabled ? (
              <>
                <span className="cs-price">{qv.chests.find((c) => c.id === p.id)?.qiva} QIVA</span>
                <button className="gold-btn" disabled={!!busy} onClick={() => buyWithQiva(p)}>{busy === p.id ? '…' : 'Échanger'}</button>
              </>
            ) : (
              <>
                <span className="cs-price">{String(p.pi).replace('.', ',')} π <small>test</small></span>
                <button className="gold-btn" disabled={!!busy || !data.configured} onClick={() => buy(p)}>{busy === p.id ? 'Paiement…' : 'Acheter'}</button>
              </>
            )}
          </div>
        ))}
        {!data && !msg.text && <p className="state">Chargement des coffres…</p>}
      </div>
      {msg.text && <p className={`cs-toast ${msg.ok ? 'okmsg' : 'aq-err'}`} role="status">{msg.text}</p>}
    </section>
  );
}
