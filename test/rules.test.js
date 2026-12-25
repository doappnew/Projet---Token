import test from 'node:test';
import assert from 'node:assert/strict';
import {
  xpToReach, xpForNext, levelFromXp, rankFromLevel, progress,
  judgeAnswer, scoreForAnswer, xpForAnswer, shuffledOrder, MODES,
} from '../server/game/rules.js';

test('XP cumulé : valeurs de référence', () => {
  assert.equal(xpToReach(1), 0);
  assert.equal(xpToReach(2), 250);
  assert.equal(xpToReach(10), 4050);
  assert.equal(xpToReach(25), 19800);
  assert.equal(xpToReach(45), 58300);
  assert.equal(xpToReach(70), 134550);
});

test('xpToReach est cohérent avec xpForNext', () => {
  for (let n = 1; n < 100; n++) assert.equal(xpToReach(n + 1) - xpToReach(n), xpForNext(n));
});

test('niveau selon XP aux bornes', () => {
  assert.equal(levelFromXp(0), 1);
  assert.equal(levelFromXp(249), 1);
  assert.equal(levelFromXp(250), 2);
  assert.equal(levelFromXp(4049), 9);
  assert.equal(levelFromXp(4050), 10);
});

test('rangs', () => {
  assert.equal(rankFromLevel(1), 'Débutant');
  assert.equal(rankFromLevel(9), 'Débutant');
  assert.equal(rankFromLevel(10), 'Explorateur');
  assert.equal(rankFromLevel(25), 'Expert');
  assert.equal(rankFromLevel(45), 'Maître');
  assert.equal(rankFromLevel(70), 'Légende');
});

test('progression dans le niveau', () => {
  const p = progress(300);
  assert.equal(p.level, 2);
  assert.equal(p.xpInLevel, 50);
  assert.equal(p.xpNeeded, 300);
});

test('réponse juste, fausse et hors délai', () => {
  assert.deepEqual(judgeAnswer({ chosenIndex: 2, correctIndex: 2, elapsedMs: 3000, seconds: 15 }), { correct: true, timedOut: false });
  assert.equal(judgeAnswer({ chosenIndex: 1, correctIndex: 2, elapsedMs: 3000, seconds: 15 }).correct, false);
  const late = judgeAnswer({ chosenIndex: 2, correctIndex: 2, elapsedMs: 25_000, seconds: 15 });
  assert.deepEqual(late, { correct: false, timedOut: true });
  assert.equal(judgeAnswer({ chosenIndex: -1, correctIndex: 0, elapsedMs: 1000, seconds: 15 }).correct, false);
});

test('score : 100 à 150 par bonne réponse, 0 sinon', () => {
  assert.equal(scoreForAnswer(false, 1000), 0);
  assert.equal(scoreForAnswer(true, 0), 150);
  assert.equal(scoreForAnswer(true, 15_000), 100);
  assert.equal(scoreForAnswer(true, 17_000), 100);
  assert.equal(scoreForAnswer(true, 5_000, 10), 125);
});

test('XP par réponse selon le niveau', () => {
  assert.equal(xpForAnswer(true, 'debutant'), 10);
  assert.equal(xpForAnswer(true, 'intermediaire'), 15);
  assert.equal(xpForAnswer(true, 'avance'), 20);
  assert.equal(xpForAnswer(true, 'expert'), 30);
  assert.equal(xpForAnswer(false, 'expert'), 0);
});

test('mélange : permutation de 0..3', () => {
  for (let i = 0; i < 200; i++) {
    assert.deepEqual([...shuffledOrder()].sort(), [0, 1, 2, 3]);
  }
});

test('modes : réglages', () => {
  assert.equal(MODES.solo.seconds, 12);
  assert.equal(MODES.chrono.totalSeconds, 60);
  assert.equal(MODES.survie.lives, 3);
  assert.equal(judgeAnswer({ chosenIndex: 1, correctIndex: 1, elapsedMs: 14_000, seconds: 10 }).timedOut, true);
});
