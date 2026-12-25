import test from 'node:test';
import assert from 'node:assert/strict';
import { challengesFor, secondsToReset } from '../shared/challenges.js';

test('les défis du jour sont identiques pour tous et changent d\'un jour à l\'autre', () => {
  assert.deepEqual(challengesFor('2026-12-17'), challengesFor('2026-12-17'));
  const days = new Set();
  for (let d = 1; d <= 20; d += 1) days.add(JSON.stringify(challengesFor(`2026-12-${String(d).padStart(2, '0')}`).map((c) => c.goal)));
  assert.ok(days.size > 3);
});
test('chaque jeu a un défi, aucun montant promis, seul le Quiz est jouable', () => {
  const l = challengesFor('2026-12-17');
  assert.deepEqual([...new Set(l.map((c) => c.game))].sort(), ['aqua', 'moto', 'quiz']);
  assert.ok(l.every((c) => !/\d+\s*(QIVA|π|Pi)/i.test(c.reward)));
  assert.deepEqual(l.filter((c) => c.live).map((c) => c.game), ['quiz', 'quiz', 'quiz', 'quiz', 'moto', 'moto']);
});
test('compte à rebours : minuit UTC', () => {
  assert.equal(secondsToReset(Date.UTC(2026, 11, 17, 23, 0, 0)), 3600);
  assert.equal(secondsToReset(Date.UTC(2026, 11, 17, 0, 0, 0)), 86400);
});
