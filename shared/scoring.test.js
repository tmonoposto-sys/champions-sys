import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  scoreRace,
  getRemainingRaces,
  maxDriverPoints,
  maxTeamPoints,
} from './scoring.js';

const race = { _id: 'r1', isSprint: false };
const drivers = [
  { _id: 'a', teamId: 'T1' },
  { _id: 'b', teamId: 'T2' },
  { _id: 'c', teamId: 'T1' },
];
const result = {
  raceId: 'r1',
  race: ['a', 'b', 'c'],
  fastestLap: 'c',
  raceEntries: [
    { driverId: 'a', baseTime: '1:30.000', status: 'OK' },
    { driverId: 'b', baseTime: '1:31.000', status: 'OK' },
    { driverId: 'c', baseTime: '', status: 'DNF' },
  ],
};

test('DNF no suma ni por posición ni por vuelta rápida', () => {
  assert.deepEqual(scoreRace(race, result, drivers).map((s) => s.points), [25, 18, 0]);
});

test('solo clasificación sigue pendiente', () => {
  assert.equal(
    getRemainingRaces([race], [{ raceId: 'r1', qualifying: [{ driverId: 'a' }], race: [] }]).length,
    1
  );
});

test('máximos', () => {
  assert.equal(maxDriverPoints(race), 26);
  assert.equal(maxTeamPoints(race), 44);
});

test('×2 aplica a posiciones y vuelta rápida', () => {
  const doubled = { ...race, isDoublePoints: true };
  const r = { ...result, fastestLap: 'a' };
  assert.deepEqual(scoreRace(doubled, r, drivers).map((s) => s.points), [52, 36, 0]);
});

test('×2 en sprint', () => {
  assert.equal(maxDriverPoints({ isSprint: true, isDoublePoints: true }), 18);
});
