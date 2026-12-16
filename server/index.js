import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import jwt from 'jsonwebtoken';
import { startKeepAlive } from './keepalive.js';
import { registerGameRoutes } from './game/routes.js';
import { registerAquaRoutes } from './game/aquaRoutes.js';
import {
  hashPassword, verifyPassword, burnTime,
  normalizeEmail, validEmail, validPassword, validUsername,
  isBlocked, recordFailure, clearFailures,
} from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const { SUPABASE_URL, SUPABASE_SERVICE_KEY, JWT_SECRET, PI_VALIDATION_KEY } = process.env;

const supabase =
  SUPABASE_URL && SUPABASE_SERVICE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, { auth: { persistSession: false } })
    : null;

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // Render place un proxy devant le serveur : nécessaire pour lire la vraie IP
const smallJson = express.json({ limit: '100kb' });
// la fin de partie Aqua Hunt (liste de tirs d'une longue partie) a sa propre limite, plus large, dans aquaRoutes.js
app.use((req, res, next) => (/^\/api\/aqua\/sessions\/[^/]+\/finish$/.test(req.path) ? next() : smallJson(req, res, next)));
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()'); // pas de CSP stricte ni X-Frame-Options : Pi Browser et sa sandbox chargent l'app dans un cadre
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const PLAYER_FIELDS = 'id, username, points, email, pi_uid';
const publicPlayer = (p) => ({
  id: p.id,
  username: p.username,
  points: p.points,
  email: p.email || null,
  hasPi: Boolean(p.pi_uid),
});
const sign = (player) => jwt.sign({ sub: player.id }, JWT_SECRET, { expiresIn: '7d' });
const configured = () => Boolean(supabase && JWT_SECRET);
const isUnique = (error, index) => error?.code === '23505' && String(error.message).includes(index);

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
app.get('/validation-key.txt', (req, res) => {
  if (!PI_VALIDATION_KEY) return res.status(404).send('Clé de validation non configurée');
  res.type('text/plain').send(PI_VALIDATION_KEY);
});

// --- Inscription par email (hors Pi) ---
app.post('/api/auth/register', async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
  const password = req.body?.password;

  if (!validEmail(email)) return res.status(400).json({ error: 'invalid_email' });
  if (!validUsername(username)) return res.status(400).json({ error: 'invalid_username' });
  if (!validPassword(password)) return res.status(400).json({ error: 'invalid_password' });
  if (!configured()) return res.status(503).json({ error: 'server_not_configured' });

  // Limite large : sur mobile, beaucoup de joueurs partagent la même adresse IP.
  const key = `register:${req.ip}`;
  if (isBlocked(key, 30)) return res.status(429).json({ error: 'too_many_attempts' });
  recordFailure(key);

  const { data: player, error } = await supabase
    .from('players')
    .insert({ email, username, password_hash: await hashPassword(password) })
    .select(PLAYER_FIELDS)
    .single();

  if (isUnique(error, 'players_email_key')) return res.status(409).json({ error: 'email_taken' });
  if (isUnique(error, 'players_username_key')) return res.status(409).json({ error: 'username_taken' });
  if (error) {
    console.log(`register: base de données ${error.code || ''} ${error.message}`);
    return res.status(500).json({ error: 'database_error' });
  }
  res.status(201).json({ token: sign(player), player: publicPlayer(player) });
});

// --- Connexion par email (hors Pi) ---
app.post('/api/auth/login', async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;
  if (!validEmail(email) || typeof password !== 'string' || password.length > 128) {
    return res.status(400).json({ error: 'invalid_credentials' });
  }
  if (!configured()) return res.status(503).json({ error: 'server_not_configured' });

  const key = `login:${req.ip}:${email}`;
  if (isBlocked(key)) return res.status(429).json({ error: 'too_many_attempts' });

  const { data: row } = await supabase
    .from('players')
    .select(`${PLAYER_FIELDS}, password_hash`)
    .eq('email', email)
    .maybeSingle();

  const ok = row?.password_hash ? await verifyPassword(password, row.password_hash) : (await burnTime(password), false);
  if (!ok) {
    recordFailure(key);
    return res.status(401).json({ error: 'invalid_credentials' });
  }
  clearFailures(key);
  await supabase.from('players').update({ last_seen_at: new Date().toISOString() }).eq('id', row.id);
  res.json({ token: sign(row), player: publicPlayer(row) });
});

// --- Pi : vérification du jeton auprès de Pi (jamais de confiance envers le navigateur) ---
async function verifyPi(accessToken) {
  if (typeof accessToken !== 'string' || accessToken.length < 10) return { status: 400, error: 'missing_access_token' };
  try {
    const piRes = await fetch('https://api.minepi.com/v2/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(15000),
    });
    if (!piRes.ok) {
      console.log(`auth: API Pi GET /v2/me ${piRes.status}`);
      return { status: 401, error: 'pi_verification_failed' };
    }
    const me = await piRes.json();
    if (!me?.uid || !me?.username) return { status: 401, error: 'pi_verification_failed' };
    return { me };
  } catch (err) {
    console.log(`auth: API Pi injoignable (${err.name})`);
    return { status: 502, error: 'pi_unreachable' };
  }
}

// --- Connexion avec Pi : retrouve le compte lié, ou en crée un ---
app.post('/api/auth/pi', async (req, res) => {
  if (!configured()) return res.status(503).json({ error: 'server_not_configured' });
  const check = await verifyPi(req.body?.accessToken);
  if (check.error) return res.status(check.status).json({ error: check.error });
  const { me } = check;

  const { data: existing } = await supabase
    .from('players').select(PLAYER_FIELDS).eq('pi_uid', me.uid).maybeSingle();
  if (existing) {
    await supabase.from('players').update({ last_seen_at: new Date().toISOString() }).eq('id', existing.id);
    return res.json({ token: sign(existing), player: publicPlayer(existing) });
  }

  // Nouveau joueur Pi. Si le pseudo est déjà pris par un autre compte, on ajoute un suffixe.
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const username = attempt === 0 ? me.username : `${me.username}_${crypto.randomInt(100, 999)}`;
    const { data: player, error } = await supabase
      .from('players')
      .insert({ pi_uid: me.uid, pi_username: me.username, username })
      .select(PLAYER_FIELDS)
      .single();
    if (!error) return res.status(201).json({ token: sign(player), player: publicPlayer(player) });
    if (!isUnique(error, 'players_username_key')) {
      console.log(`auth: base de données ${error.code || ''} ${error.message}`);
      return res.status(500).json({ error: 'database_error' });
    }
  }
  res.status(500).json({ error: 'database_error' });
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
  const { data, error } = await supabase.from('players').select(PLAYER_FIELDS).eq('id', req.playerId).single();
  if (error) return res.status(404).json({ error: 'player_not_found' });
  res.json({ player: publicPlayer(data) });
});

// --- Lier un compte Pi à un compte web existant ---
app.post('/api/link/pi', requireAuth, async (req, res) => {
  const check = await verifyPi(req.body?.accessToken);
  if (check.error) return res.status(check.status).json({ error: check.error });
  const { me } = check;

  const { data: current } = await supabase.from('players').select(PLAYER_FIELDS).eq('id', req.playerId).single();
  if (!current) return res.status(404).json({ error: 'player_not_found' });
  if (current.pi_uid) return res.status(409).json({ error: 'already_linked' });

  const { data: owner } = await supabase.from('players').select('id').eq('pi_uid', me.uid).maybeSingle();
  if (owner) return res.status(409).json({ error: 'pi_already_used' });

  const { data: player, error } = await supabase
    .from('players')
    .update({ pi_uid: me.uid, pi_username: me.username })
    .eq('id', req.playerId)
    .select(PLAYER_FIELDS)
    .single();
  if (error) {
    console.log(`link: base de données ${error.code || ''} ${error.message}`);
    return res.status(error.code === '23505' ? 409 : 500).json({ error: error.code === '23505' ? 'pi_already_used' : 'database_error' });
  }
  res.json({ player: publicPlayer(player) });
});

// --- Jeu (parties solo validées par le serveur) ---
if (supabase) { registerGameRoutes(app, { supabase, requireAuth }); registerAquaRoutes(app, { supabase, requireAuth }); }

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
