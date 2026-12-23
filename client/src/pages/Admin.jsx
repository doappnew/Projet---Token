import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';

const iso = (d) => d.toISOString().slice(0, 10);
const ago = (n) => iso(new Date(Date.now() - n * 86400000));
const fdate = (s) => new Date(s).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
const TABS = [['stats', 'Statistiques'], ['players', 'Joueurs'], ['buys', 'Achats'], ['winners', 'Gagnants'], ['wd', 'Retraits'], ['res', 'Réserves'], ['tools', 'Outils']];

function Reserves({ token }) {
  const [r, setR] = useState(null); const [err, setErr] = useState(''); const [n, setN] = useState('50'); const [out, setOut] = useState(''); const [busy, setBusy] = useState(false); const [dp, setDp] = useState('40');
  const load = useCallback(() => { api('/api/admin/reserves', { token }).then(setR).catch((e) => setErr(e.message)); }, [token]);
  useEffect(load, [load]);
  const refill = async () => { setBusy(true); setOut('En cours…'); try { const j = await api('/api/admin/reserves/refill', { method: 'POST', token, body: { qiva: Number(n) } }); setOut(`Rachat fait : ${j.qiva} QIVA (${String(j.txHash).slice(0, 10)}…)`); } catch (e) { setOut(e.message); } setBusy(false); load(); };
  const rb = async (confirm) => { setBusy(true); setOut('En cours…'); try { const j = await api('/api/admin/reserves/rebalance', { method: 'POST', token, body: { confirm } }); setOut(j.done ? `Fait. ${j.sell} QIVA vendus au pool, environ ${j.expectedPi.toFixed(1)} Test-Pi récupérés. Prix après : ${j.priceAfter.toFixed(4)}.` : j.nothing ? 'Rien à faire : le pool est déjà proche du prix de référence.' : `Aperçu : vendre ${j.sell} QIVA au pool pour récupérer environ ${j.expectedPi.toFixed(1)} Test-Pi. Prix après : ${j.priceAfter.toFixed(4)} (cible ${j.target}). Appuie sur « Exécuter » pour confirmer.`); } catch (e) { setOut(e.message); } setBusy(false); if (confirm) load(); };
  const dep = async (confirm) => { setBusy(true); setOut('En cours…'); try { const j = await api('/api/admin/reserves/deposit', { method: 'POST', token, body: { testpi: Number(dp), confirm } }); setOut(j.done ? `Fait. ${j.testpi} Test-Pi + ${j.qiva} QIVA ajoutés au pool.` : `Aperçu : ajouter ${j.testpi} Test-Pi + ${j.qiva} QIVA au prix du pool (${j.poolPrice.toFixed(4)}). Le prix ne change pas. Appuie sur « Ajouter au pool ».`); } catch (e) { setOut(e.message); } setBusy(false); if (confirm) load(); };
  if (err) return <div className="wl-card"><small>{err}</small></div>;
  if (!r) return <div className="wl-card"><small>Chargement…</small></div>;
  if (!r.configured) return <div className="wl-card"><small>Clé du Distributor non configurée.</small></div>;
  const ok = r.available > 0;
  return (
    <>
      <div className="wl-card">
        <b>Réserve QIVA</b>
        <div className="ad-grid"><Stat label="En réserve (chaîne)" value={r.qiva.toLocaleString('fr-FR')} /><Stat label="Dû aux joueurs" value={r.liabilities.toLocaleString('fr-FR')} /><Stat label="Commandes en cours" value={r.pending} /><Stat label="Vendable" value={r.available.toLocaleString('fr-FR')} /></div>
        <small>{ok ? 'La réserve couvre les soldes des joueurs.' : 'Attention : plus de QIVA vendable. Les ventes sont refusées, les lots du jour sont reportés.'} Prix utilisé : {r.price.piPerQiva.toFixed(4)} π/QIVA ({r.price.source === 'pool' ? 'pool' : r.price.source === 'fixed_abnormal' ? 'référence : le pool est aberrant' : 'référence'}).{r.price.reserves ? ` Pool : ${r.price.reserves.testPi.toLocaleString('fr-FR')} Test-Pi pour ${r.price.reserves.qiva.toLocaleString('fr-FR')} QIVA${r.price.poolPrice ? ` (soit ${r.price.poolPrice.toFixed(4)} π/QIVA)` : ''}.` : ' Pool introuvable.'} Test-Pi du Distributor : {r.native.toFixed(2)} (une partie est bloquée par les réserves du compte).</small>
        <small>Adresse publique du Distributor (pour lui envoyer des Test-Pi depuis ton Pi Wallet) :</small>
        <span className="wl-addr" style={{ wordBreak: 'break-all' }}>{r.distributor}</span>
        <small>Aujourd’hui : {r.soldToday.orders} vente(s), {r.soldToday.qiva} QIVA pour {r.soldToday.pi} π. Rachats : {r.refilledToday}/{r.refillDailyMax}.</small>
      </div>
      <div className="wl-card">
        <b>Recharger la réserve</b>
        <small>Rachète du QIVA dans le pool avec les Test-Pi du Distributor (plafond par jour).</small>
        <input type="number" inputMode="numeric" min="1" value={n} onChange={(e) => setN(e.target.value)} />
        <button className="gold-btn" disabled={busy || !n} onClick={refill}>Racheter dans le pool</button>
        <b>Rééquilibrer le pool (testnet)</b>
        <small>Si le prix du pool est aberrant : le Distributor vend du QIVA au pool pour le ramener près du prix de référence, et récupère des Test-Pi.</small>
        <button className="ghost-btn" disabled={busy} onClick={() => rb(false)}>Voir l’aperçu</button>
        <button className="gold-btn" disabled={busy} onClick={() => rb(true)}>Exécuter le rééquilibrage</button>
        <b>Ajouter de la liquidité au pool</b>
        <small>Dépose des Test-Pi + le QIVA correspondant (calculé) au prix actuel du pool. Plus le pool est gros, moins le prix bouge.</small>
        <input type="number" inputMode="numeric" min="1" value={dp} onChange={(e) => setDp(e.target.value)} />
        <button className="ghost-btn" disabled={busy || !dp} onClick={() => dep(false)}>Voir l’aperçu</button>
        <button className="gold-btn" disabled={busy || !dp} onClick={() => dep(true)}>Ajouter au pool</button>
        {out && <pre className="wl-addr" style={{ whiteSpace: 'pre-wrap' }}>{out}</pre>}
      </div>
    </>
  );
}

function Bars({ data, unit = '' }) {
  const keys = Object.keys(data).sort(); if (!keys.length) return <small>Aucune donnée sur la période.</small>;
  const max = Math.max(...keys.map((k) => data[k]), 1);
  return <div className="ad-bars">{keys.slice(-31).map((k) => <div key={k} title={`${k} : ${data[k]}${unit}`}><i style={{ height: `${Math.max(4, (data[k] / max) * 100)}%` }} /><small>{k.slice(8)}</small></div>)}</div>;
}
const Stat = ({ label, value }) => <div className="ad-stat"><b>{value}</b><small>{label}</small></div>;

// Outils testnet : création du pool QIVA / Test-Pi sans ouvrir de page externe.
function Tools({ token }) {
  const [q, setQ] = useState('500');
  const [t, setT] = useState('50');
  const [out, setOut] = useState('');
  const [busy, setBusy] = useState(false);
  const post = async (url, body) => {
    setBusy(true); setOut('En cours…');
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: body ? JSON.stringify(body) : undefined });
      const j = await r.json().catch(() => ({}));
      setOut(j.ok ? (j.already ? 'Déjà fait.' : `Terminé !${j.price ? `\nPrix de départ : ${j.price} Test-Pi par QIVA` : ''}`) : `Échec : ${j.error || r.status}\n${JSON.stringify(j.detail || '', null, 1)}`);
    } catch { setOut('Erreur réseau'); }
    setBusy(false);
  };
  return (
    <div className="wl-card">
      <b>Pool QIVA / Test-Pi (testnet)</b>
      <small>Prix de départ = Test-Pi ÷ QIVA. 500 QIVA + 50 Test-Pi = 1 Test-Pi pour 10 QIVA.</small>
      <input inputMode="decimal" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Montant QIVA" />
      <input inputMode="decimal" value={t} onChange={(e) => setT(e.target.value)} aria-label="Montant Test-Pi" />
      <button className="gold-btn" disabled={busy} onClick={() => post('/api/dev/token/pool', { qiva: Number(q.replace(',', '.')), testpi: Number(t.replace(',', '.')) })}>Créer le pool</button>
      <button className="ghost-btn" disabled={busy} onClick={() => post('/api/dev/token/create')}>Vérifier le token QIVA</button>
      {out && <pre className="wl-addr" style={{ whiteSpace: 'pre-wrap' }}>{out}</pre>}
    </div>
  );
}

// Espace administrateur : lecture seule.
export default function Admin({ token, onExit }) {
  const [tab, setTab] = useState('stats');
  useEffect(() => {
    // Le bouton « retour » du téléphone ramène à l'app au lieu de quitter.
    try { window.history.pushState({ ad: 1 }, ''); } catch {}
    const back = () => onExit();
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);
  const [from, setFrom] = useState(ago(29));
  const [to, setTo] = useState(iso(new Date()));
  const [day, setDay] = useState(iso(new Date()));
  const [q, setQ] = useState('');
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => {
    setErr(''); setD(null);
    const qs = `from=${from}&to=${to}`;
    if (tab === 'tools' || tab === 'res') { setD({}); return; }
    const url = { stats: `/api/admin/summary?${qs}`, players: `/api/admin/players?q=${encodeURIComponent(q)}`, buys: `/api/admin/purchases?${qs}`, winners: `/api/admin/winners?day=${day}`, wd: '/api/admin/withdrawals' }[tab];
    api(url, { token }).then(setD).catch((e) => setErr(e.status === 403 ? 'Accès réservé à l’administrateur.' : e.message));
  }, [tab, from, to, day, q, token]);
  useEffect(load, [load]);

  return (
    <div className="wl ad">
      <div className="ad-bar"><button className="ghost-btn" onClick={onExit}>← Retour à l'app</button><b>{(TABS.find(([id]) => id === tab) || [])[1]}</b></div>
      <h1>🛡 Espace administrateur</h1>
      <div className="ad-tabs">{TABS.map(([id, l]) => <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{l}</button>)}</div>
      {(tab === 'stats' || tab === 'buys') && (
        <div className="wl-card">
          <div className="ad-range"><label>Du<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label><label>Au<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label></div>
          <div className="ad-presets">{[[0, 'Aujourd’hui'], [6, '7 jours'], [29, '30 jours'], [89, '90 jours']].map(([n, l]) => <button key={l} className="ghost-btn" onClick={() => { setFrom(ago(n)); setTo(iso(new Date())); }}>{l}</button>)}</div>
        </div>
      )}
      {tab === 'winners' && <div className="wl-card"><label>Jour (UTC)<input type="date" value={day} onChange={(e) => setDay(e.target.value)} /></label></div>}
      {tab === 'players' && <div className="wl-card"><input placeholder="Chercher un pseudo" value={q} onChange={(e) => setQ(e.target.value)} /></div>}
      {err && <div className="wl-msg" role="alert">{err}</div>}
      {!d && !err && <p className="state" role="status">Chargement…</p>}

      {tab === 'tools' && <Tools token={token} />}
      {tab === 'res' && <Reserves token={token} />}
      {d && tab === 'stats' && (<>
        <div className="ad-grid">
          <Stat label="Comptes (total)" value={d.players.total} /><Stat label="Comptes Pi" value={d.players.withPi} />
          <Stat label="Nouveaux (période)" value={d.players.newInPeriod} /><Stat label="Actifs (période)" value={d.players.activeInPeriod} />
          <Stat label="Achats payés" value={d.purchases.completed} /><Stat label="Pi encaissés" value={`${d.purchases.totalPi} π`} />
          <Stat label="Pièces vendues" value={d.purchases.totalCoins} /><Stat label="Achats annulés" value={d.purchases.cancelled} />
          <Stat label="Parties Quiz" value={d.games.quizGames} /><Stat label="Parties Aqua Hunt" value={d.games.aquaSessions} />
          <Stat label="Courses du jour Moto" value={d.games.motoDailyRuns} /><Stat label="Arrivés Moto aujourd’hui" value={d.games.motoFinishersToday} />
          <Stat label="QIVA distribués" value={d.qiva.issued} /><Stat label="QIVA retirés" value={d.qiva.withdrawn} />
          <Stat label="QIVA dus aux joueurs" value={d.qiva.outstanding} />
        </div>
        <div className="wl-card"><b>Nouveaux comptes par jour</b><Bars data={d.players.signupsByDay} /></div>
        <div className="wl-card"><b>Ventes par jour (π)</b><Bars data={d.purchases.byDay} unit=" π" /></div>
        <div className="wl-card"><b>Ventes par pack</b><div className="wl-list">{Object.entries(d.purchases.byPack).map(([k, v]) => <div key={k}><span>{k}</span><span>{v}</span></div>)}</div>
          <b>Meilleurs acheteurs</b><div className="wl-list">{d.purchases.topBuyers.map((b, i) => <div key={i}><span>{b.username}</span><span>{b.pi} π</span></div>)}</div></div>
      </>)}

      {d && tab === 'players' && <div className="wl-card"><b>{d.players.length} joueur(s) (50 derniers ou résultats)</b><div className="wl-list">{d.players.map((p, i) => <div key={i}><span>{p.username}{p.piUsername ? ` · π ${p.piUsername}` : ''}</span><span>{p.xp} XP · inscrit {fdate(p.createdAt)} · vu {fdate(p.lastSeenAt)}</span></div>)}</div></div>}

      {d && tab === 'buys' && <div className="wl-card"><b>{d.orders.length} commande(s)</b><div className="wl-list">{d.orders.map((o, i) => <div key={i}><span>{o.username} · {o.pack} · {o.coins} pièces</span><span>{o.pi} π · {o.status} · {fdate(o.at)}</span></div>)}</div></div>}

      {d && tab === 'winners' && (<>
        <div className="wl-card"><small>Lot partagé après minuit UTC. Statut du jour : {Object.keys(d.settled).length ? Object.entries(d.settled).map(([k, v]) => `${k} : ${v.winners} gagnant(s), lot ${v.pool}`).join(' · ') : 'pas encore réglé'}</small></div>
        {Object.entries(d.challenges).map(([ch, rows]) => (
          <div className="wl-card" key={ch}><b>{ch === 'moto-seuil' ? 'Défi objectif (course terminée)' : 'Classement (meilleur temps)'}</b>
            <div className="wl-list">{rows.length ? rows.map((r) => <div key={r.rank}><span>{r.rank}. {r.username}</span><span>{r.seconds} s{r.qiva !== null ? ` · +${r.qiva} QIVA` : ''}</span></div>) : <small>Personne pour ce jour.</small>}</div></div>
        ))}
      </>)}

      {d && tab === 'wd' && <div className="wl-card"><b>Retraits QIVA (100 derniers)</b><div className="wl-list">{d.withdrawals.length ? d.withdrawals.map((w, i) => <div key={i}><span>{w.username} · {w.amount} → {w.address}</span><span>{w.status}{w.tx ? ` · ${w.tx}` : ''} · {fdate(w.at)}</span></div>) : <small>Aucun retrait.</small>}</div></div>}
      <small>Lecture seule. Aucune clé ni donnée secrète n’est affichée.</small>
    </div>
  );
}
