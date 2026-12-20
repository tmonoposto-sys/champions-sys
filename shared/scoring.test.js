import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  scoreRace,
  getRemainingRaces,
  maxDriverPoints,
  maxTeamPoints,
  mergeTeamSnapshot,
  pointsByTeam,
  buildStandings,
  championshipOrderBefore,
  isTiedForFirst,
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

test('la clasificación final desempata por victorias y luego por segundos', () => {
  const teams = [{ _id: 'T1', name: 'Cóndor' }, { _id: 'T2', name: 'Furia' }];
  const drv = [
    { _id: 'a', name: 'A', number: 7, teamId: 'T1', estado: 'Titular' },
    { _id: 'b', name: 'B', number: 11, teamId: 'T2', estado: 'Titular' },
  ];
  const rs = [{ _id: 'r1', order: 1 }];
  // a gana y b es segundo: a queda primero por victorias con los mismos puntos totales
  const res = [{ raceId: 'r1', race: ['a', 'b'], raceEntries: [] }];
  const standings = buildStandings(teams, drv, rs, res);
  assert.equal(standings.drivers[0].driverId, 'a');
  assert.equal(standings.constructors[0].teamId, 'T1');
});

test('dos pilotos con todo igual no tienen campeón automático', () => {
  const rows = [{ points: 10, wins: 1, second: 0, third: 0 }, { points: 10, wins: 1, second: 0, third: 0 }];
  assert.equal(isTiedForFirst(rows), true);
});

test('el snapshot de escuderías no cambia al transferir', () => {
  assert.deepEqual(
    mergeTeamSnapshot({ a: 'T1' }, ['a', 'b'], [{ _id: 'a', teamId: 'T9' }, { _id: 'b', teamId: 'T2' }]),
    { a: 'T1', b: 'T2' }
  );
});

test('la escudería conserva sus puntos y el piloto suma todo', () => {
  const races = [{ _id: 'r1', order: 1 }, { _id: 'r2', order: 2 }];
  const results = [
    { raceId: 'r1', race: ['a'], teamByDriver: { a: 'T1' } },
    { raceId: 'r2', race: ['a'], teamByDriver: { a: 'T2' } },
  ];
  assert.deepEqual(pointsByTeam('a', races, results, [{ _id: 'a', teamId: 'T2' }]), [
    { teamId: 'T1', rounds: [1], points: 25 },
    { teamId: 'T2', rounds: [2], points: 25 },
  ]);
});

test('championshipOrderBefore ordena por el campeonato previo y no cuenta esa carrera ni las siguientes', () => {
  const grid = ['a', 'b', 'c'].map((id) => ({ _id: id, teamId: 'T1', estado: 'Titular' }));
  const calendar = [{ _id: 'p0', order: 1, isPreseason: true }, { _id: 'g1', order: 2 }, { _id: 'g2', order: 3 }, { _id: 'g3', order: 4 }];
  const done = [
    { raceId: 'p0', race: ['b', 'a', 'c'] },
    { raceId: 'g1', race: ['c', 'a', 'b'] },
    { raceId: 'g2', race: ['b', 'a', 'c'] },
  ];
  const order = (race) => championshipOrderBefore(race, [], grid, calendar, done);
  assert.deepEqual(order(calendar[1]), ['a', 'b', 'c']); // sin puntos: orden de registro (la pretemporada no cuenta)
  assert.deepEqual(order(calendar[2]), ['c', 'a', 'b']);
  assert.deepEqual(order(calendar[3]), ['b', 'c', 'a']); // b y c empatan en todo: orden de registro
});
