import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import QivaShop from '../components/QivaShop.jsx';

// « Mon portefeuille » : QIVA gagnés (registre du serveur), adresse du Pi Wallet, retrait. TESTNET : aucune valeur.
export default function Wallet({ token, onExit, embedded }) {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [addr, setAddr] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => { api('/api/qiva/me', { token }).then(setD).catch((e) => setErr(e.message)); }, [token]);
  useEffect(load, [load]);

  const run = async (fn) => { setErr(''); setMsg(''); setBusy(true); try { await fn(); } catch (e) { setErr(e.message); } setBusy(false); load(); };
  const saveAddr = (address) => run(async () => { await api('/api/qiva/address', { method: 'POST', token, body: { address } }); setMsg('Adresse enregistrée.'); setAddr(''); });
  const fromPi = () => run(async () => {
    if (!window.Pi) throw new Error('Ouvre l’app dans le Pi Browser pour lier ton Pi Wallet, ou colle ton adresse.');
    const auth = await window.Pi.authenticate(['username', 'payments', 'wallet_address'], () => {});
    const a = auth?.user?.walletAddress || auth?.user?.wallet_address;
    if (!a) throw new Error('Pi n’a pas donné d’adresse. Colle-la à la main.');
    await api('/api/qiva/address', { method: 'POST', token, body: { address: a } }); setMsg('Pi Wallet lié.');
  });
  const [tier, setTier] = useState(null);
  const [spend, setSpend] = useState('');
  const [shop, setShop] = useState(null);
  useEffect(() => { api('/api/qiva/tier', { token }).then(setTier).catch(() => {}); api('/api/qiva/shop', { token }).then(setShop).catch(() => {}); }, [token, d?.balance]);
  const spendCoins = () => run(async () => { const r = await api('/api/qiva/spend-coins', { method: 'POST', token, body: { qiva: Number(spend) } }); setMsg(`+${r.added} 🪙 ajoutées à tes pièces de jeu.`); setSpend(''); });
  const withdraw = () => run(async () => {
    const r = await api('/api/qiva/withdraw', { method: 'POST', token, body: { amount: Number(amount) } });
    setMsg(`Envoyé ! ${amount} ${d.code} arrivent dans ton Pi Wallet (testnet). Reçu : ${String(r.txHash).slice(0, 10)}…`); setAmount('');
  });

  if (!d) return <div className="wl"><p className="state" role="status">{err || 'Chargement…'}</p><button className="ghost-btn" onClick={onExit}>← Retour</button></div>;
  return (
    <div className="wl">
      {!embedded && <button className="ghost-btn" onClick={onExit}>← Retour aux jeux</button>}
      <h1>Mon portefeuille</h1>
      <div className="wl-card">
        <small>{d.code} gagnés (testnet, sans valeur)</small>
        <div className="wl-bal">{d.balance.toLocaleString('fr-FR')} {d.code}</div>
        <small>Gagnés dans les défis du jour. Distincts des pièces de jeu.</small>
      </div>
      {err && <div className="wl-msg" role="alert">{err}</div>}
      {msg && <div className="wl-msg" role="status">{msg}</div>}
      <QivaShop token={token} onChange={load} />
      {shop?.spendEnabled && (
        <div className="wl-card">
          <b>Utiliser mon {d.code} pour jouer</b>
          <small>1 {d.code} = {shop.coinsPerQiva} 🪙 (pièces virtuelles, sans valeur, non retirables).</small>
          <input type="number" inputMode="numeric" min="1" placeholder={`Montant en ${d.code}`} value={spend} onChange={(e) => setSpend(e.target.value)} />
          <button className="gold-btn" disabled={busy || !spend} onClick={spendCoins}>Convertir en pièces</button>
        </div>
      )}
      {tier?.linked && (
        <div className="wl-card">
          <b>Mon palier : {tier.tier ? tier.tier.label : 'aucun'}</b>
          <small>Tu détiens {tier.holding} {d.code} dans ton Pi Wallet. {tier.tiers.map((t) => `${t.label} dès ${t.min}`).join(' · ')}. Les paliers donnent des avantages, jamais d’avantage de classement.</small>
        </div>
      )}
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
      {d.withdrawals.length > 0 && (
        <div className="wl-card"><b>Retraits récents</b><div className="wl-list">{d.withdrawals.map((w) => <div key={w.id}><span>{new Date(w.created_at).toLocaleString('fr-FR')}</span><span>{w.amount} · {w.status === 'sent' ? 'envoyé' : w.status === 'failed' ? 'échoué (remboursé)' : 'en cours'}</span></div>)}</div></div>
      )}
      {d.earnings.length > 0 && (
        <div className="wl-card"><b>Derniers mouvements</b><div className="wl-list">{d.earnings.map((e, i) => <div key={i}><span>{({ challenge: 'Défi du jour', withdraw: 'Retrait', purchase: 'Achat en π', spend: 'Pièces de jeu' }[e.kind] || 'Remboursement')}</span><span>{e.delta > 0 ? '+' : ''}{e.delta}</span></div>)}</div></div>
      )}
      <small>Testnet uniquement : aucune valeur réelle. Le Mainnet viendra plus tard, après vérifications.</small>
    </div>
  );
}
