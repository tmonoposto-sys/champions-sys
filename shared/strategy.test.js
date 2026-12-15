import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from './strategy.js';
import { GAME_TRACKS, CIRCUIT_TO_GAME_TRACK, gameTrackByName, gameTrackForCircuit } from './gameTracks.js';

const close = (a, b) => assert.ok(Math.abs(a - b) < 0.011, `${a} != ${b}`);

test('desgaste: blando medido con consumo 100; medio y duro salen de la diferencia', () => {
  const w = L.wearRates(100, 100, 100);
  close(w[2], 3.16); close(w[3], 2.37); close(w[4], 1.58); close(w[7], 0.79); close(w[8], 0.395);
  close(L.wearRates(100, 100, 50)[2], 6.32); // carrera al 50 % -> x2
  close(L.wearRates(10, 100, 100)[2], 0.316); // consumo mínimo del menú
  close(L.clampPct(5, 100, 10), 10);
  const diff50 = L.wearRates(100, 50, 100);
  close(diff50[2], 3.16); close(diff50[4], 2.37);
});

test('clima: los tramos cambian solo si la vuelta de cambio cae dentro de la carrera', () => {
  assert.deepStrictEqual(L.segments(70, 'dry', '', 'wet'), [{ w: 'dry', from: 1, to: 70 }]);
  assert.strictEqual(L.segments(70, 'dry', 30, 'inter')[1].from, 31);
  assert.strictEqual(L.segments(70, 'dry', 70, 'inter').length, 1);
});

test('toda combinación cubre la carrera, sin tandas vacías ni por debajo de la salud mínima', () => {
  let checked = 0;
  for (const laps of [3, 7, 18, 35, 44, 50, 70, 78])
    for (const [cons, diff, dist] of [[10, 100, 100], [50, 50, 100], [100, 100, 100], [150, 150, 25], [100, 100, 35]])
      for (const [start, change, next] of [['dry', '', ''], ['inter', '', ''], ['wet', '', ''], ['dry', 2, 'inter'], ['inter', 2, 'dry']]) {
        const wear = L.wearRates(cons, diff, dist);
        const segs = L.segments(laps, start, change, next);
        for (const plan of L.strategy({ laps, wear, floor: 40, segs })) {
          assert.strictEqual(plan.stints.reduce((a, s) => a + s.len, 0), laps);
          assert.strictEqual(plan.stints[plan.stints.length - 1].to, laps);
          for (const s of plan.stints) { assert.ok(s.len > 0); assert.ok(s.health >= 40 - 1e-6, `salud ${s.health}`); }
          checked++;
        }
        const ai = L.aiGroup(laps, wear, segs, true, 50);
        assert.ok(ai.share.length > 0);
      }
  assert.ok(checked > 100, `solo ${checked} planes`);
});

test('el cambio de clima obliga a parar en esa vuelta y cambia de familia de neumático', () => {
  const wear = L.wearRates(100, 100, 100);
  const [plan] = L.strategy({ laps: 70, wear, floor: 40, segs: L.segments(70, 'dry', 30, 'inter') });
  const change = plan.stints.find((s) => s.from === 31);
  assert.strictEqual(change.t, 7);
  assert.ok(plan.stints.filter((s) => s.to <= 30).every((s) => s.t <= 4));
});

test('Canadá al 100 %: duro + duro', () => {
  const wear = L.wearRates(100, 100, 100);
  const [dry] = L.strategy({ laps: 70, wear, floor: 40, segs: L.segments(70, 'dry') });
  assert.deepStrictEqual(dry.stints.map((s) => [s.t, s.len]), [[4, 35], [4, 35]]);
});

// ---------- gameTracks ----------
test('gameTracks: hay 36 circuitos con nombre, vueltas y lluvia', () => {
  assert.equal(GAME_TRACKS.length, 36);
  for (const track of GAME_TRACKS) {
    assert.equal(typeof track.name, 'string');
    assert.ok(Number.isInteger(track.laps) && track.laps > 0);
    assert.ok(track.rain >= 0 && track.rain <= 1);
  }
});

test('gameTracks: Canadá tiene 70 vueltas', () => {
  assert.equal(gameTrackByName('Canadá').laps, 70);
  assert.equal(gameTrackForCircuit('canada').name, 'Canadá');
});

test('gameTracks: circuito desconocido devuelve null', () => {
  assert.equal(gameTrackForCircuit('no-existe'), null);
  assert.equal(gameTrackForCircuit('constructor'), null);
  assert.equal(gameTrackByName('No existe'), null);
});

test('gameTracks: cada circuito del mapa apunta a un trazado existente', () => {
  for (const name of Object.values(CIRCUIT_TO_GAME_TRACK)) assert.ok(gameTrackByName(name), name);
});
