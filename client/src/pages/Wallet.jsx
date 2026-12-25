import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import QivaShop from '../components/QivaShop.jsx';
import { useLang } from '../i18n.js';

// « Mon portefeuille » : QIVA gagnés (registre du serveur), adresse du Pi Wallet, retrait. TESTNET : aucune valeur.
export default function Wallet({ token, onExit, embedded }) {
  const { tr, loc } = useLang();
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [addr, setAddr] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => { api('/api/qiva/me', { token }).then(setD).catch((e) => setErr(e.message)); }, [token]);
  useEffect(load, [load]);

  const run = async (fn) => { setErr(''); setMsg(''); setBusy(true); try { await fn(); } catch (e) { setErr(e.message); } setBusy(false); load(); };
  const saveAddr = (address) => run(async () => { await api('/api/qiva/address', { method: 'POST', token, body: { address } }); setMsg(tr('Adresse enregistrée.', 'Address saved.')); setAddr(''); });
  const fromPi = () => run(async () => {
    if (!window.Pi) throw new Error(tr('Ouvre l’app dans le Pi Browser pour lier ton Pi Wallet, ou colle ton adresse.', 'Open the app in Pi Browser to link your Pi Wallet, or paste your address.'));
    const auth = await window.Pi.authenticate(['username', 'payments', 'wallet_address'], () => {});
    const a = auth?.user?.walletAddress || auth?.user?.wallet_address;
    if (!a) throw new Error(tr('Pi n’a pas donné d’adresse. Colle-la à la main.', 'Pi did not give an address. Paste it by hand.'));
    await api('/api/qiva/address', { method: 'POST', token, body: { address: a } }); setMsg(tr('Pi Wallet lié.', 'Pi Wallet linked.'));
  });
  const [tier, setTier] = useState(null);
  const [spend, setSpend] = useState('');
  const [shop, setShop] = useState(null);
  useEffect(() => { api('/api/qiva/tier', { token }).then(setTier).catch(() => {}); api('/api/qiva/shop', { token }).then(setShop).catch(() => {}); }, [token, d?.balance]);
  const spendCoins = () => run(async () => { const r = await api('/api/qiva/spend-coins', { method: 'POST', token, body: { qiva: Number(spend) } }); setMsg(`+${r.added} 🪙`); setSpend(''); });
  const withdraw = () => run(async () => {
    const r = await api('/api/qiva/withdraw', { method: 'POST', token, body: { amount: Number(amount) } });
    setMsg(`${tr('Envoyé', 'Sent')} ! ${amount} ${d.code}. ${tr('Reçu', 'Receipt')} : ${String(r.txHash).slice(0, 10)}…`); setAmount('');
  });

  if (!d) return <div className="wl"><p className="state" role="status">{err || tr('Chargement…', 'Loading…')}</p><button className="ghost-btn" onClick={onExit}>{tr('← Retour', '← Back')}</button></div>;
  return (
    <div className="wl">
      {!embedded && <button className="ghost-btn" onClick={onExit}>{tr('← Retour aux jeux', '← Back to the games')}</button>}
      <h1>{tr('Mon portefeuille', 'My wallet')}</h1>
      <div className="wl-card">
        <small>{tr(`Mon essence ${d.code} (essence du jeu)`, `My ${d.code} fuel (game fuel)`)}</small>
        <div className="wl-bal">{d.balance.toLocaleString(loc)} {d.code}</div>
        <small>{tr('Achetés en π ou obtenus dans les défis du jour. C’est avec ce solde que tu joues. Ce n’est pas de l’argent.', 'Bought with π or obtained in the daily challenges. You play with this balance. It is not money.')}</small>
      </div>
      {err && <div className="wl-msg" role="alert">{err}</div>}
      {msg && <div className="wl-msg" role="status">{msg}</div>}
      <QivaShop token={token} onChange={load} />
      {tier?.linked && (
        <div className="wl-card">
          <b>{tr('Mon palier', 'My tier')} : {tier.tier ? tier.tier.label : tr('aucun', 'none')}</b>
          <small>Tu détiens {tier.holding} {d.code} dans ton Pi Wallet. {tier.tiers.map((t) => `${t.label} dès ${t.min}`).join(' · ')}. Les paliers donnent des avantages, jamais d’avantage de classement.</small>
        </div>
      )}
      {d.network !== 'internal' && (<>
      <div className="wl-card">
        <b>1. Ton Pi Wallet</b>
        {d.address ? <span className="wl-addr">Lié : {d.address}</span> : <small>Aucune adresse liée.</small>}
        <button className="gold-btn" disabled={busy} onClick={fromPi}>{d.address ? 'Relier avec Pi' : 'Lier mon Pi Wallet'}</button>
        <input placeholder="ou colle ton adresse publique (G…)" value={addr} onChange={(e) => setAddr(e.target.value.trim())} autoCapitalize="characters" spellCheck="false" />
        <button className="ghost-btn" disabled={busy || !addr} onClick={() => saveAddr(addr)}>Enregistrer l’adresse</button>
        <small>Ne donne jamais de clé secrète (S…) ni de phrase de récupération.</small>
      </div>
      <div className="wl-card">
        <b>2. Retirer vers ton Pi Wallet</b>
        <small>Avant le premier retrait : dans le Pi Wallet, onglet Tokens → More Tokens → {d.code} → ajouter. Puis échange-le dans le DEX du Wallet.</small>
        <input type="number" inputMode="numeric" min={d.minWithdraw} placeholder={`Montant (minimum ${d.minWithdraw}, max ${d.dailyWithdraw}/jour)`} value={amount} onChange={(e) => setAmount(e.target.value)} />
        <button className="gold-btn" disabled={busy || !d.address || !amount} onClick={withdraw}>Retirer {d.code}</button>
      </div>
      </>)}
      {d.network === 'internal' && <div className="wl-card"><small>{tr('L’essence QIVA sert à jouer dans l’app. Elle n’est pas retirable.', 'QIVA fuel is used to play inside the app. It cannot be withdrawn.')}</small></div>}
      {d.withdrawals.length > 0 && (
        <div className="wl-card"><b>Retraits récents</b><div className="wl-list">{d.withdrawals.map((w) => <div key={w.id}><span>{new Date(w.created_at).toLocaleString('fr-FR')}</span><span>{w.amount} · {w.status === 'sent' ? 'envoyé' : w.status === 'failed' ? 'échoué (remboursé)' : 'en cours'}</span></div>)}</div></div>
      )}
      {d.earnings.length > 0 && (
        <div className="wl-card"><b>{tr('Derniers mouvements', 'Latest movements')}</b><div className="wl-list">{d.earnings.map((e, i) => <div key={i}><span>{(tr({ challenge: 'Défi du jour', withdraw: 'Retrait', purchase: 'Achat en π', spend: 'Dépense en jeu' }[e.kind] || 'Remboursement', { challenge: 'Daily challenge', withdraw: 'Withdrawal', purchase: 'Purchase in π', spend: 'Spent in game' }[e.kind] || 'Refund'))}</span><span>{e.created_at ? new Date(e.created_at).toLocaleDateString(lang === 'en' ? 'en-US' : 'fr-FR') : ''}</span><span>{e.delta > 0 ? '+' : ''}{e.delta} QIVA</span></div>)}</div></div>
      )}
      <small>{tr('Le QIVA est l’essence du jeu : il sert uniquement à jouer dans ORQIVANA. Il n’est ni retirable ni échangeable. Pas de jeu d’argent.', 'QIVA is the game fuel: it is only used to play inside ORQIVANA. It cannot be withdrawn or exchanged. No gambling.')}</small>
    </div>
  );
}
