// Routes du TEST DE RÉCEPTION (Pi Testnet uniquement). Amovible : voir l'en-tête de testReceive.js.
import { createTestReceive, supabaseRepo, piClient, chainClient, amountFromEnv, NETWORK, MAX_AMOUNT } from './testReceive.js';

export function registerTestReceiveRoutes(app, { supabase, requireAuth, makeGuard, deps = {} }) {
  const repo = deps.repo || supabaseRepo(supabase);
  const chain = deps.chain || chainClient();
  const pi = deps.pi || piClient();
  const tr = createTestReceive({ repo, pi, chain, appName: 'ORQIVANA', log: (m) => console.log(m) });

  // Calcule l'adresse publique du portefeuille de l'application (une phrase secrète invalide éteint la fonction).
  if (!deps.chain && process.env.WALLET_PRIVATE_SEED && process.env.TEST_RECEIVE_ENABLED === '1') {
    chain.init().then(() => console.log('test-receive: actif (Pi Testnet)')).catch(() => console.log('test-receive: phrase secrète invalide, fonction éteinte'));
  }

  const hits = new Map();
  const tooMany = (id) => { const now = Date.now(); const a = (hits.get(id) || []).filter((t) => now - t < 60000); a.push(now); hits.set(id, a); return a.length > 10; };
  const player = async (id) => {
    const { data } = await supabase.from('players').select('id, pi_uid').eq('id', id).maybeSingle();
    return data;
  };

  app.get('/api/test-receive/status', requireAuth, async (req, res) => {
    if (tooMany(req.playerId)) return res.status(429).json({ error: 'too_many_requests' });
    try { res.json(await tr.status(req.playerId)); }
    catch (e) { console.log('test-receive: status', e?.message); res.status(500).json({ error: 'server_error' }); }
  });

  app.post('/api/test-receive', requireAuth, async (req, res) => {
    if (tooMany(req.playerId)) return res.status(429).json({ error: 'too_many_requests' });
    try {
      const me = await player(req.playerId);
      if (!me) return res.status(404).json({ error: 'not_found' });
      const at = typeof req.body?.accessToken === 'string' ? req.body.accessToken.slice(0, 2000) : null;
      const r = await tr.run(me, at);      // le pi_uid vient de la base ; le jeton sert seulement à contrôler le compte auprès de Pi
      const { http, ...out } = r;
      res.status(http || 200).json(out);
    } catch (e) { console.log('test-receive: erreur', String(e?.code || e?.message || 'erreur').slice(0, 60)); res.status(500).json({ error: 'server_error' }); }
  });

  // Vue administrateur : demandes en cours ou à vérifier, et rappel des prérequis.
  if (makeGuard) {
    app.get('/api/admin/test-receive', requireAuth, makeGuard, async (req, res) => {
      try {
        res.json({
          enabled: tr.enabled(), network: NETWORK, amount: amountFromEnv(), maxAmount: MAX_AMOUNT, claims: await repo.list(),
          prerequisites: ['URL de l’application validée dans le Developer Portal', 'Portefeuille de l’application créé sur Testnet et approvisionné en Test-Pi', 'PI_API_KEY de CETTE application', 'Variables : TEST_RECEIVE_ENABLED=1, WALLET_PRIVATE_SEED (secret), TEST_RECEIVE_AMOUNT (optionnel)'],
        });
      } catch (e) { res.status(500).json({ error: 'server_error' }); }
    });
  }

  // Reprise automatique toutes les 60 s.
  if (!deps.noTimer) { const t = setInterval(() => { tr.recover().catch(() => {}); }, 60000); t.unref?.(); }
  return tr;
}
