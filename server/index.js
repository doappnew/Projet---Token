import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import jwt from 'jsonwebtoken';
import { startKeepAlive } from './keepalive.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const { SUPABASE_URL, SUPABASE_SERVICE_KEY, JWT_SECRET, PI_VALIDATION_KEY } = process.env;

const supabase =
  SUPABASE_URL && SUPABASE_SERVICE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, { auth: { persistSession: false } })
    : null;

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// --- Santé du serveur (utilisé aussi par le réveil automatique) ---
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    time: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    database: Boolean(supabase),
  });
});

// --- Vérification du domaine dans le Pi Developer Portal ---
// La clé est donnée par Pi ; elle est stockée dans la variable PI_VALIDATION_KEY.
app.get('/validation-key.txt', (req, res) => {
  if (!PI_VALIDATION_KEY) return res.status(404).send('Clé de validation non configurée');
  res.type('text/plain').send(PI_VALIDATION_KEY);
});

// --- Connexion Pi ---
// Le navigateur envoie seulement l'accessToken. Le serveur le vérifie auprès de Pi
// et ne fait jamais confiance à l'identité envoyée par le navigateur.
app.post('/api/auth/pi', async (req, res) => {
  if (!supabase || !JWT_SECRET) {
    return res.status(503).json({ error: 'server_not_configured' });
  }
  const accessToken = req.body?.accessToken;
  if (typeof accessToken !== 'string' || accessToken.length < 10) {
    return res.status(400).json({ error: 'missing_access_token' });
  }

  let me;
  try {
    const piRes = await fetch('https://api.minepi.com/v2/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(15000),
    });
    if (!piRes.ok) {
      console.log(`auth: API Pi GET /v2/me ${piRes.status}`);
      return res.status(401).json({ error: 'pi_verification_failed' });
    }
    me = await piRes.json();
  } catch (err) {
    console.log(`auth: API Pi injoignable (${err.name})`);
    return res.status(502).json({ error: 'pi_unreachable' });
  }

  if (!me?.uid || !me?.username) {
    return res.status(401).json({ error: 'pi_verification_failed' });
  }

  const { data: player, error } = await supabase
    .from('players')
    .upsert(
      { pi_uid: me.uid, username: me.username, last_seen_at: new Date().toISOString() },
      { onConflict: 'pi_uid' },
    )
    .select('id, username, points')
    .single();

  if (error) {
    console.log(`auth: base de données ${error.code || ''} ${error.message}`);
    return res.status(500).json({ error: 'database_error' });
  }

  const token = jwt.sign({ sub: player.id }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, player });
});

function requireAuth(req, res, next) {
  const header = req.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  try {
    req.playerId = jwt.verify(token, JWT_SECRET).sub;
    next();
  } catch {
    res.status(401).json({ error: 'unauthorized' });
  }
}

app.get('/api/me', requireAuth, async (req, res) => {
  const { data, error } = await supabase
    .from('players')
    .select('id, username, points')
    .eq('id', req.playerId)
    .single();
  if (error) return res.status(404).json({ error: 'player_not_found' });
  res.json({ player: data });
});

// --- Site (React construit par Vite) ---
const dist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.listen(PORT, () => {
  console.log(`server: démarré sur le port ${PORT}`);
  startKeepAlive();
});
