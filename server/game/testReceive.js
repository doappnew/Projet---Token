// TEST DE RÉCEPTION (Pi TESTNET uniquement) : l'application ENVOIE quelques Test-Pi à des pionniers (paiement App → Utilisateur, A2U).
// Ce n'est PAS un paiement fait par l'utilisateur. 5 places au maximum, une seule par compte, un seul envoi à la fois.
//
// Fonction amovible : ce fichier, testReceiveRoutes.js, la migration 016, le bloc « Test de réception » du Profil et
// une ligne dans server/index.js. NE JAMAIS l'inclure dans la version Mainnet.
//
// Règle d'or : on ne renvoie JAMAIS automatiquement un envoi dont le résultat est incertain (statut « a_verifier »).
// Les secrets (clé API, phrase secrète du portefeuille) ne sont ni journalisés, ni renvoyés, ni stockés.

export const NETWORK = 'Pi Testnet';            // fixé en dur : aucun paramètre ne permet de viser le Mainnet
export const HORIZON_TESTNET = 'https://api.testnet.minepi.com';
export const MAX_AMOUNT = 1;                    // plafond en dur (Test-Pi)
export const DEFAULT_AMOUNT = 0.1;
export const STUCK_MS = 60_000;

export const amountFromEnv = (env = process.env) => {
  const n = Number(env.TEST_RECEIVE_AMOUNT);
  const v = Number.isFinite(n) && n > 0 ? n : DEFAULT_AMOUNT;
  return Math.min(v, MAX_AMOUNT);
};

// Une erreur « sûre » = on est certain que rien n'est parti sur la chaîne.
export const safeError = (code) => Object.assign(new Error(code), { code, safe: true });
// Seul un code court est conservé (jamais le texte d'un message d'erreur, qui pourrait contenir un secret).
const codeOf = (e) => { const c = typeof e?.code === 'string' ? e.code.replace(/[^\w.:-]/g, '').slice(0, 40) : ''; return c || 'erreur'; };

/**
 * Dépendances injectées (testables sans réseau) :
 *  repo  : { settings(), reserve(user, piUid, amount), get(id), mine(user), update(id, patch), event(id, step, code), stuck(ms), counts() }
 *  pi    : { createPayment({amount, memo, metadata, uid}), getPayment(id), complete(id, txid), cancel(id) }
 *  chain : { address(), send({ to, amount, memo }) -> { hash } }   (lève safeError si rien n'est parti)
 *  env   : variables d'environnement (lecture seule)
 */
export function createTestReceive({ repo, pi, chain, env = process.env, appName = 'ORQIVANA', log = () => {} }) {
  const amount = () => amountFromEnv(env);
  const enabled = () => {
    if (env.TEST_RECEIVE_ENABLED !== '1' || !env.PI_API_KEY || !env.WALLET_PRIVATE_SEED) return false;
    try { return !!chain.address(); } catch { return false; }   // phrase secrète invalide → éteint
  };
  const note = async (id, step, code = null) => { log(`test-receive: ${step}${code ? ` ${code}` : ''}`); try { await repo.event(id, step, code); } catch { /* journal non bloquant */ } };

  async function status(userId) {
    const c = await repo.counts();
    const mine = await repo.mine(userId);
    return {
      enabled: enabled(), open: !!c.open, max: c.max, remaining: Math.max(0, c.max - c.taken),
      mine: mine ? { status: mine.status, amount: Number(mine.amount_pi), txid: mine.txid || null } : null,
    };
  }

  // Échec sûr : rien n'est parti → on annule le paiement Pi (si créé) et on libère la place.
  async function failSafe(claim, code, paymentId) {
    if (paymentId) { try { await pi.cancel(paymentId); } catch { /* ignoré */ } }
    await repo.update(claim, { status: 'echoue', error_code: code });
    await note(claim, 'echoue', code);
    return { ok: false, error: code, status: 'echoue' };
  }

  // Finalisation chez Pi : 2 essais, « already_completed » compte comme un succès. Idempotente.
  async function finalize(claim, paymentId, txid) {
    for (let i = 0; i < 2; i++) {
      try {
        await pi.complete(paymentId, txid);
        await repo.update(claim, { status: 'complete', error_code: null });
        await note(claim, 'complete');
        return true;
      } catch (e) {
        if (/already_completed/i.test(String(e?.code || e?.message))) {
          await repo.update(claim, { status: 'complete', error_code: null });
          await note(claim, 'complete', 'already_completed');
          return true;
        }
        await note(claim, 'finalize_retry', codeOf(e));
      }
    }
    return false;   // reste « envoye » : la reprise automatique réessaiera (aucun nouvel envoi d'argent)
  }

  async function run({ id: userId, pi_uid: piUid }, accessToken = null) {
    if (!enabled()) return { ok: false, error: 'disabled', http: 403 };
    if (!piUid) return { ok: false, error: 'pi_account_required', http: 403 };
    // Contrôle auprès de Pi (jeton frais du pionnier) : autorisation « payments » accordée et même identifiant que dans la base.
    // Aucune place n'est réservée si ce contrôle échoue. Le jeton n'est ni journalisé ni stocké.
    if (accessToken && pi.me) {
      let me = null;
      try { me = await pi.me(accessToken); } catch (e) { log(`test-receive: controle_pi ${codeOf(e)}`); return { ok: false, error: 'pi_verification_failed', http: 502 }; }
      const scopes = me?.credentials?.scopes || [];
      const same = !!me?.uid && me.uid === piUid;
      log(`test-receive: controle_pi scopes=${scopes.join(',') || 'aucun'} meme_uid=${same}`);
      if (!same) return { ok: false, error: 'uid_mismatch', http: 409 };
      if (!scopes.includes('payments') || !scopes.includes('wallet_address')) return { ok: false, error: 'missing_scope', http: 409 };   // les deux permissions sont exigées pour un paiement application → pionnier
    }
    // 1. Réserver la place.
    const r = await repo.reserve(userId, piUid, amount());
    if (!r.ok) return { ok: false, error: r.reason, http: r.reason === 'busy' ? 409 : r.reason === 'closed' ? 403 : 409 };
    const claim = r.claim_id;
    await note(claim, 'reserve');
    let paymentId = null; let payment = null;
    try {
      // 2. Créer le paiement A2U chez Pi.
      const p = await pi.createPayment({ amount: amount(), memo: `Test de reception ${appName}`, metadata: { type: 'test_receive', claimId: claim }, uid: piUid });
      payment = p; paymentId = p?.identifier || null;
      if (!paymentId) return { ...(await failSafe(claim, 'no_payment_id', null)), http: 502 };
      await repo.update(claim, { payment_id: paymentId });
      await note(claim, 'paiement_cree');
      // 3. Vérifications : réseau Testnet, adresse de destination, expéditeur = portefeuille de l'application.
      if (p.network !== NETWORK) return { ...(await failSafe(claim, 'not_testnet', paymentId)), http: 502 };
      if (!p.to_address) return { ...(await failSafe(claim, 'no_destination', paymentId)), http: 502 };
      if (p.from_address && p.from_address !== chain.address()) return { ...(await failSafe(claim, 'wallet_mismatch', paymentId)), http: 502 };
    } catch (e) {
      if (e?.detail) log(`test-receive: detail_pi ${e.detail.replace(/[\r\n]+/g, ' ')}`);   // message renvoyé par Pi (sans secret)
      return { ...(await failSafe(claim, codeOf(e), paymentId)), http: 502 };
    }
    // 4. Statut « envoi », puis transaction signée par le portefeuille de l'application.
    const row = await repo.get(claim);
    await repo.update(claim, { status: 'envoi' });
    await note(claim, 'envoi');
    let txid;
    try {
      const sent = await chain.send({ to: payment.to_address, amount: Number(row.amount_pi), memo: paymentId });
      txid = sent?.hash;
      if (!txid) throw new Error('no_txid');
    } catch (e) {
      if (e?.safe) return { ...(await failSafe(claim, codeOf(e), paymentId)), http: 502 };
      // Résultat incertain : on ne renvoie JAMAIS, vérification manuelle par l'admin.
      await repo.update(claim, { status: 'a_verifier', error_code: codeOf(e) });
      await note(claim, 'a_verifier', codeOf(e));
      return { ok: false, error: 'a_verifier', status: 'a_verifier', http: 202 };
    }
    // 5. Enregistrer le txid, puis finaliser chez Pi.
    await repo.update(claim, { status: 'envoye', txid });
    await note(claim, 'envoye');
    const done = await finalize(claim, paymentId, txid);
    return { ok: true, status: done ? 'complete' : 'envoye', txid, http: 200 };
  }

  // Reprise automatique des demandes bloquées depuis plus d'une minute.
  async function recover() {
    if (!enabled()) return 0;
    let n = 0;
    for (const c of await repo.stuck(STUCK_MS)) {
      try {
        if (c.status === 'envoye' && c.txid && c.payment_id) { await finalize(c.id, c.payment_id, c.txid); n++; }
        else if (c.status === 'envoi') {
          let p = null;
          try { p = c.payment_id ? await pi.getPayment(c.payment_id) : null; } catch { /* ignoré */ }
          const tx = p?.transaction?.txid || null;
          if (tx) { await repo.update(c.id, { status: 'envoye', txid: tx }); await finalize(c.id, c.payment_id, tx); }
          else { await repo.update(c.id, { status: 'a_verifier', error_code: 'envoi_interrompu' }); await note(c.id, 'a_verifier', 'envoi_interrompu'); }   // jamais de renvoi
          n++;
        } else if (c.status === 'reserve') {
          if (c.payment_id) { try { await pi.cancel(c.payment_id); } catch { /* ignoré */ } }
          await repo.update(c.id, { status: 'echoue', error_code: 'reserve_expiree' }); await note(c.id, 'echoue', 'reserve_expiree'); n++;
        }
      } catch (e) { await note(c.id, 'reprise_erreur', codeOf(e)); }
    }
    return n;
  }

  return { enabled, amount, status, run, recover, finalize };
}

// --- Adaptateurs de production (le réseau n'est touché que par ces fonctions) ---

export function supabaseRepo(supabase) {
  const one = async (q) => { const { data, error } = await q; if (error) throw new Error(error.code || 'database_error'); return data; };
  return {
    async counts() {
      const s = await one(supabase.from('test_receive_settings').select('open, max_slots').eq('id', 1).maybeSingle());
      const rows = await one(supabase.from('test_receive_claims').select('id').neq('status', 'echoue'));
      return { open: s?.open ?? false, max: s?.max_slots ?? 5, taken: rows.length };
    },
    async mine(userId) { return one(supabase.from('test_receive_claims').select('status, amount_pi, txid').eq('user_id', userId).neq('status', 'echoue').maybeSingle()); },
    async reserve(userId, piUid, amount) {
      const { data, error } = await supabase.rpc('reserve_test_receive', { p_user: userId, p_pi_uid: piUid, p_amount: amount });
      if (error) throw new Error(error.code || 'database_error');
      return Array.isArray(data) ? data[0] : data;
    },
    async get(id) { return one(supabase.from('test_receive_claims').select('*').eq('id', id).single()); },
    async update(id, patch) { await one(supabase.from('test_receive_claims').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id)); },
    async event(id, step, code) { await one(supabase.from('test_receive_events').insert({ claim_id: id, step, error_code: code })); },
    async stuck(ms) {
      const before = new Date(Date.now() - ms).toISOString();
      return one(supabase.from('test_receive_claims').select('*').in('status', ['reserve', 'envoi', 'envoye']).lt('updated_at', before));
    },
    async list() { return one(supabase.from('test_receive_claims').select('id, status, amount_pi, txid, error_code, created_at, updated_at').order('created_at', { ascending: false }).limit(20)); },
  };
}

export function piClient(env = process.env, fetchFn = fetch) {
  const call = async (method, path, body) => {
    const r = await fetchFn(`https://api.minepi.com/v2${path}`, {
      method, headers: { Authorization: `Key ${env.PI_API_KEY}`, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined,
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j?.error || `pi_${r.status}`), { code: j?.error || `pi_${r.status}`, status: r.status, detail: typeof j?.error_message === 'string' ? j.error_message.slice(0, 160) : null });
    return j;
  };
  return {
    me: (accessToken) => fetchFn('https://api.minepi.com/v2/me', { headers: { Authorization: `Bearer ${accessToken}` } }).then(async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error('me_failed'), { code: `pi_${r.status}` }); return j; }),
    createPayment: ({ amount, memo, metadata, uid }) => call('POST', '/payments', { payment: { amount, memo, metadata, uid } }),
    getPayment: (id) => call('GET', `/payments/${encodeURIComponent(id)}`),
    complete: (id, txid) => call('POST', `/payments/${encodeURIComponent(id)}/complete`, { txid }),
    cancel: (id) => call('POST', `/payments/${encodeURIComponent(id)}/cancel`),
  };
}

export function chainClient(env = process.env, loadSdk = () => import('@stellar/stellar-sdk')) {
  let cache = null;
  const keys = async () => {
    if (cache) return cache;
    const sdk = await loadSdk();
    cache = { sdk, kp: sdk.Keypair.fromSecret(env.WALLET_PRIVATE_SEED) };
    return cache;
  };
  let pub = null;
  return {
    // Adresse publique du portefeuille de l'application, calculée une fois (synchrone grâce au chargement préalable).
    address() { if (!pub) throw new Error('wallet_not_ready'); return pub; },
    async init() { const { kp } = await keys(); pub = kp.publicKey(); return pub; },
    async send({ to, amount, memo }) {
      const { sdk, kp } = await keys();
      const { Horizon, Asset, Operation, TransactionBuilder, Memo } = sdk;
      let tx; let server;
      try {
        server = new Horizon.Server(HORIZON_TESTNET);
        const acc = await server.loadAccount(kp.publicKey());
        const fee = String(await server.fetchBaseFee());
        tx = new TransactionBuilder(acc, { fee, networkPassphrase: NETWORK })
          .addOperation(Operation.payment({ destination: to, asset: Asset.native(), amount: Number(amount).toFixed(7) }))
          .addMemo(Memo.text(String(memo).slice(0, 28)))
          .setTimeout(180).build();
        tx.sign(kp);
      } catch (e) { throw safeError('prepare_failed'); }   // rien n'a été envoyé
      try {
        const r = await server.submitTransaction(tx);
        return { hash: r.hash };
      } catch (e) {
        const rc = e?.response?.data?.extras?.result_codes;
        if (rc) throw safeError(`rejected_${rc.transaction || 'tx'}`);   // la chaîne a refusé : rien n'est passé
        throw e;                                                          // erreur réseau après envoi possible : incertain
      }
    },
  };
}
