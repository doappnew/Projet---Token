import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { registerHelpRoutes, faqAnswer } from '../server/help/helpRoutes.js';

function sse(...texts) {
  const enc = new TextEncoder();
  return new Response(new ReadableStream({ start(c) { for (const t of texts) c.enqueue(enc.encode(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: t }] } }] })}\n\n`)); c.close(); } }));
}
async function boot(fetchImpl) {
  const app = express(); app.use(express.json());
  registerHelpRoutes(app, { requireAuth: (req, res, next) => { req.playerId = req.get('x-player'); req.playerId ? next() : res.status(401).end(); }, fetchImpl });
  const server = await new Promise((r) => { const s = app.listen(0, () => r(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const ask = (message, player = 'p1', extra = {}) => fetch(`${base}/api/help/ask`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-player': player }, body: JSON.stringify({ message, ...extra }) }).then(async (r) => ({ status: r.status, text: await r.text() }));
  return { ask, close: () => server.close(), base };
}

test('assistant : sans clé Gemini, réponses de secours exactes', async () => {
  delete process.env.GEMINI_API_KEY;
  const t = await boot(() => { throw new Error('ne doit pas être appelé'); });
  const r = await t.ask('Comment marche le QIVA ?');
  assert.equal(r.status, 200); assert.match(r.text, /1 QIVA par question/);
  assert.match((await t.ask('blabla xyz')).text, /Essaie par exemple/);
  assert.equal((await t.ask('')).status, 400);
  t.close();
});

test('assistant : réponse Gemini diffusée en continu, avec règles et clé dans les en-têtes (pas dans l’URL)', async () => {
  process.env.GEMINI_API_KEY = 'cle-de-test';
  let seen;
  const t = await boot(async (url, init) => { seen = { url, init }; return sse('Le QIVA ', 'est de l’essence.'); });
  const r = await t.ask('C’est quoi le QIVA ?', 'p2', { history: [{ role: 'user', text: 'salut' }, { role: 'bot', text: 'coucou' }] });
  assert.equal(r.text, 'Le QIVA est de l’essence.');
  assert.ok(!seen.url.includes('cle-de-test') && seen.init.headers['x-goog-api-key'] === 'cle-de-test');
  const body = JSON.parse(seen.init.body);
  assert.match(body.systemInstruction.parts[0].text, /ne promets jamais/i);
  assert.equal(body.contents.at(-1).role, 'user');
  t.close(); delete process.env.GEMINI_API_KEY;
});

test('assistant : si Gemini échoue, on bascule sur la réponse de secours ; limites par minute et par jour', async () => {
  process.env.GEMINI_API_KEY = 'k'; process.env.HELP_DAILY_MAX = '2';
  const t = await boot(async () => new Response('x', { status: 500 }));
  const r = await t.ask('Comment recharger avec Pi ?', 'p3');
  assert.equal(r.status, 200); assert.match(r.text, /Recharger avec Pi/);
  await t.ask('qiva', 'p3');
  assert.match((await t.ask('qiva', 'p3')).text, /Limite quotidienne/);
  for (let i = 0; i < 9; i++) await t.ask('qiva', 'p4');
  assert.equal((await t.ask('qiva', 'p4')).status, 429);
  t.close(); delete process.env.GEMINI_API_KEY; delete process.env.HELP_DAILY_MAX;
  assert.match(faqAnswer('how do I top up', 'en'), /Top up/);
});
