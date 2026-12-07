import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  scoreRace, getRemainingRaces, maxDriverPoints, maxTeamPoints, pointsByTeam,
  buildStandings, roundLabel, championshipRaces,
} from './scoring.js';

const races = [
  { _id: 'p1', order: 1, isPreseason: true },
  { _id: 'p2', order: 2, isPreseason: true },
  { _id: 'r1', order: 3 },
  { _id: 'r2', order: 4 },
];
const drivers = [{ _id: 'a', name: 'A', number: 1, teamId: 'T1', estado: 'Titular' }];
const teams = [{ _id: 'T1', name: 'Cóndor' }];
const preseasonResult = { raceId: 'p1', race: ['a'], fastestLap: 'a', raceEntries: [] };

test('la pretemporada no da puntos, victorias ni vuelta rápida', () => {
  const [entry] = scoreRace(races[0], preseasonResult, drivers);
  assert.equal(entry.points, 0);
  assert.equal(entry.classifiedPosition, null);
  assert.equal(entry.hasFastestLap, false);
});

test('la pretemporada no cuenta como carrera pendiente ni aporta puntos posibles', () => {
  assert.deepEqual(getRemainingRaces(races, []).map((r) => r._id), ['r1', 'r2']);
  assert.equal(maxDriverPoints(races[0]), 0);
  assert.equal(maxTeamPoints(races[0]), 0);
});

test('la clasificación final ignora la pretemporada', () => {
  const standings = buildStandings(teams, drivers, races, [preseasonResult]);
  assert.equal(standings.drivers[0].points, 0);
  assert.equal(standings.drivers[0].wins, 0);
  assert.equal(standings.constructors[0].points, 0);
});

test('las rondas por escudería cuentan solo carreras del torneo', () => {
  const results = [preseasonResult, { raceId: 'r1', race: ['a'] }];
  assert.deepEqual(pointsByTeam('a', races, results, drivers), [{ teamId: 'T1', rounds: [1], points: 25 }]);
});

test('la pretemporada se numera aparte del torneo', () => {
  assert.deepEqual(races.map((r) => roundLabel(r, races)), ['PT1', 'PT2', 'R01', 'R02']);
  assert.equal(championshipRaces(races).length, 2);
});
