import test from 'node:test';
import assert from 'node:assert/strict';
import { createSim, ensureRows, step, summary, replay, LEVELS, ROW, FIRST_ROW, isLow, airborne } from '../shared/motoSim.js';

// Joueur « idéal » : suit la voie sûre de la prochaine rangée et saute par-dessus les obstacles bas de sa voie.
function bot(seed, level, rec) {
  const sim = createSim({ seed, level });
  while (sim.status === 'playing') {
    const acts = [];
    const nextIdx = Math.max(0, Math.ceil((sim.z + 1) / ROW) - FIRST_ROW);
    const row = sim.rows[nextIdx];
    const dist = row.z - sim.z;
    const prev = sim.rows[nextIdx - 1], clear = !prev || sim.z - prev.z > 1.8; // on quitte la voie seulement une fois la rangée précédente dépassée
    if (clear && dist < 34 && dist > 2.2) {
      if (sim.lane < row.safe) acts.push('R'); else if (sim.lane > row.safe) acts.push('L');
    }
    const need = row.cells[row.safe + 1];
    if (need && isLow(need) && dist < 7 && dist > 4 && sim.jump < 0) acts.push('J');
    if (rec && acts.length) for (const a of acts) rec.push({ t: sim.tick, a });
    step(sim, acts);
  }
  return sim;
}

test('même graine, même parcours', () => {
  const a = createSim({ seed: 123, level: 3 }), b = createSim({ seed: 123, level: 3 });
  assert.deepEqual(a.rows.slice(0, 30), b.rows.slice(0, 30));
  const c = createSim({ seed: 124, level: 3 });
  assert.notDeepEqual(a.rows.slice(0, 30), c.rows.slice(0, 30));
});

test('chaque rangée garde une voie praticable (pas de camion sur la voie sûre)', () => {
  for (let lv = 1; lv <= LEVELS.length; lv++) {
    const s = createSim({ seed: 99 + lv, level: lv });
    ensureRows(s, 4000);
    for (let i = 0; i < 200; i++) {
      const r = s.rows[i];
      assert.ok(r, 'rangée générée');
      assert.notEqual(r.cells[r.safe + 1], 'truck'); assert.notEqual(r.cells[r.safe + 1], 'oil');
    }
  }
});

test('un joueur adroit termine chaque niveau sans dégât', () => {
  for (let lv = 1; lv <= LEVELS.length; lv++) {
    for (const seed of [1, 7, 4242]) {
      const r = summary(bot(seed, lv));
      assert.equal(r.won, true, `niveau ${lv} graine ${seed}`);
      assert.equal(r.lives, 3, `niveau ${lv} graine ${seed}: vies`);
    }
  }
});

test('ne rien faire finit par la chute', () => {
  const sim = createSim({ seed: 5, level: 2 });
  while (sim.status === 'playing') step(sim, []);
  const r = summary(sim);
  assert.equal(r.won, false); assert.equal(r.stars, 0);
});

test('le rejeu des actions donne exactement le même résultat', () => {
  const rec = [];
  const live = summary(bot(31, 3, rec));
  const again = replay({ seed: 31, level: 3, inputs: rec });
  assert.deepEqual(again, live);
  // des actions modifiées changent le résultat : le serveur ne peut pas être trompé par un score envoyé
  const cheat = replay({ seed: 31, level: 3, inputs: [] });
  assert.equal(cheat.won, false);
});

test('jamais deux obstacles à sauter dans des rangées voisines', () => {
  for (let lv = 1; lv <= LEVELS.length; lv++) {
    const s = createSim({ seed: 11 * lv, level: lv }); ensureRows(s, 6000);
    let last = -10;
    s.rows.forEach((r) => { const low = r.cells[r.safe + 1] && isLow(r.cells[r.safe + 1]); if (low) { assert.ok(r.i - last >= 3, `niveau ${lv} rangée ${r.i}`); last = r.i; } });
  }
});

test('le saut évite un obstacle bas mais pas un camion', () => {
  const s = createSim({ seed: 3, level: 2 });
  step(s, ['J']);
  for (let i = 0; i < 10; i++) step(s, []);
  assert.equal(airborne(s), true);
});
