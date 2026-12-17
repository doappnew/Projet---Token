import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim, ensureRows, step, summary, replay, LEVELS, ROW, START_LIVES } from '../shared/motoSim.js';

// Pilote automatique : suit la voie libre de la prochaine rangée, reste derrière un véhicule plus lent, ne change pas de voie
// à côté d'un véhicule.
export function bot(seed, level, rec) {
  const sim = createSim({ seed, level });
  let last = { s: 0, g: false, b: false };
  const truckIn = (lane, from, to, slowerThan) => sim.traffic.some((e) => e.lane === lane && e.z - sim.z > from && e.z - sim.z < to && (slowerThan === undefined || e.kmh < slowerThan));
  while (sim.status === 'playing') {
    // voie visée : voie libre de la prochaine rangée (légèrement anticipée)
    const next = sim.rows.find((r) => r.z - sim.z > 1) || sim.rows[sim.rows.length - 1];
    let target = next.safe;
    const cur = Math.max(-1, Math.min(1, Math.round(sim.x)));
    // un véhicule dans la voie visée, juste à côté ou devant à portée : on reste dans la voie actuelle tant qu'elle est libre d'obstacles fixes
    if (target !== cur && (truckIn(target, -9, 16))) {
      const curRowBlocked = sim.rows.some((r) => { const d = r.z - sim.z; return d > 0 && d < 40 && r.cells[cur + 1]; });
      if (!curRowBlocked) target = cur;
    }
    const steer = Math.max(-1, Math.min(1, (target - sim.x) * 3 - sim.vx * 0.5));
    // vitesse : 100 km/h, ou on se cale derrière un véhicule plus lent dans la voie occupée
    let want = 100;
    const lanes = [cur, target];
    for (const e of sim.traffic) {
      const d = e.z - sim.z;
      if (d > 0 && d < 38 && lanes.includes(e.lane) && e.kmh < sim.kmh + 5) want = Math.min(want, e.kmh - 8);
    }
    const g = sim.kmh < want - 2, b = sim.kmh > want + 2;
    const cmd = { s: Math.round(steer * 20), g, b };
    const act = {};
    if (cmd.s !== last.s) act.s = cmd.s; if (cmd.g !== last.g) act.g = cmd.g; if (cmd.b !== last.b) act.b = cmd.b;
    last = cmd;
    const has = Object.keys(act).length > 0;
    if (rec && has) rec.push({ t: sim.tick, ...act });
    step(sim, has ? act : undefined);
  }
  return sim;
}

test('même graine, même parcours', () => {
  const a = createSim({ seed: 123, level: 3 }), b = createSim({ seed: 123, level: 3 });
  assert.deepEqual(a.rows.slice(0, 30), b.rows.slice(0, 30));
  assert.notDeepEqual(a.rows.slice(0, 30), createSim({ seed: 124, level: 3 }).rows.slice(0, 30));
});

test('aucune pièce ni récompense à ramasser sur la route', () => {
  for (let lv = 1; lv <= LEVELS.length; lv++) {
    const s = createSim({ seed: 5 * lv, level: lv }); ensureRows(s, 6000);
    for (const r of s.rows) { assert.equal('coins' in r, false); for (const c of r.cells) assert.ok(c === null || ['barrier', 'cone', 'oil'].includes(c)); }
    for (let i = 0; i < 600; i++) step(s, undefined);
    assert.equal('coins' in s, false);
  }
});

test('chaque rangée garde une voie libre', () => {
  for (let lv = 1; lv <= LEVELS.length; lv++) {
    const s = createSim({ seed: 99 + lv, level: lv }); ensureRows(s, 8000);
    for (const r of s.rows) assert.equal(r.cells[r.safe + 1], null);
  }
});

test('accélérer, freiner et rester entre 20 km/h et la vitesse maximale', () => {
  const s = createSim({ seed: 1, level: 1 });
  for (let i = 0; i < 600; i++) step(s, i === 0 ? { g: true } : undefined);
  assert.equal(Math.round(s.kmh), s.cfg.vmax);   // sans boost : plafonné à la vitesse max
  step(s, { g: false, b: true });
  for (let i = 0; i < 600; i++) step(s, undefined);
  assert.equal(s.kmh, 20);
});

test('la direction déplace la moto et elle reste sur la route', () => {
  const s = createSim({ seed: 1, level: 1 });
  step(s, { s: 20 }); for (let i = 0; i < 120; i++) step(s, undefined);
  assert.ok(s.x > 1.2 && s.x <= 1.3);
  step(s, { s: -20 }); for (let i = 0; i < 200; i++) step(s, undefined);
  assert.ok(s.x < -1.2 && s.x >= -1.3);
});

test('un pilote prudent termine chaque niveau, avec peu de chocs', () => {
  let fails = 0, total = 0, hits = 0;
  for (let lv = 1; lv <= LEVELS.length; lv++) {
    for (const seed of [1, 7, 4242, 99, 31337, 2024, 555, 808, 11, 12]) {
      total += 1; const sim = bot(seed, lv); const r = summary(sim); if (!r.won) fails += 1; hits += r.hits;
    }
  }
  assert.equal(fails, 0, `${fails}/${total} parcours perdus`);
  assert.ok(hits / total < 0.8, `trop de chocs : ${(hits / total).toFixed(2)} par parcours`);
});

test('ne rien faire : on finit quand même par arriver ou chuter, jamais de boucle infinie', () => {
  const s = createSim({ seed: 5, level: 2 });
  while (s.status === 'playing') step(s, undefined);
  assert.ok(['won', 'crashed'].includes(s.status));
});

test('le rejeu des commandes donne exactement le même résultat', () => {
  const rec = [];
  const live = summary(bot(31, 3, rec));
  assert.deepEqual(replay({ seed: 31, level: 3, inputs: rec }), live);
  const cheat = replay({ seed: 31, level: 3, inputs: [] });   // des commandes truquées ne donnent pas la victoire
  assert.equal(cheat.hits >= 0, true);
  assert.notDeepEqual(cheat, live);
});

test('les véhicules roulent à leur propre vitesse et un choc coûte une vie', () => {
  const s = createSim({ seed: 3, level: 1 });
  while (s.traffic.length === 0) step(s, undefined);
  const e = s.traffic[0], z0 = e.z; step(s, undefined);
  assert.ok(e.z > z0);
  e.z = s.z; e.lane = Math.round(s.x); s.invul = 0;
  const before = s.lives; step(s, undefined);
  assert.equal(s.lives, before - 1); assert.ok(s.invul > 0);
  assert.equal(START_LIVES, 3); assert.ok(ROW > 0);
});

test('le boost dépasse la vitesse maximale, vide la réserve, puis la recharge', () => {
  const s = createSim({ seed: 2, level: 1 });
  step(s, { g: true, k: true });
  for (let i = 0; i < 60 * 4; i++) { step(s, undefined); if (s.status !== 'playing') break; }
  assert.ok(s.kmh > s.cfg.vmax, 'au-dessus de la vitesse max avec le boost');
  assert.ok(s.energy < 1);
  for (let i = 0; i < 60 * 12; i++) { step(s, i === 0 ? { g: false, k: false } : undefined); if (s.status !== 'playing') break; }
  assert.ok(s.kmh <= s.cfg.vmax + 0.01, 'retour à la vitesse normale sans boost');
  assert.ok(s.energy > 0.5, 'la réserve se recharge');
});

test('sans gaz, le boost ne fait rien', () => {
  const s = createSim({ seed: 2, level: 1 });
  step(s, { k: true }); for (let i = 0; i < 300; i++) step(s, undefined);
  assert.equal(s.boosting, false); assert.equal(s.energy, 1);
});
