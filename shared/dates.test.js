import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatRaceDates, normalizeRaceDates } from './dates.js';

test('un solo día', () => {
  assert.equal(formatRaceDates({ startDate: '2026-12-08' }), '08 dic');
});

test('fin de semana del mismo mes', () => {
  assert.equal(formatRaceDates({ startDate: '2026-12-12', endDate: '2026-12-13' }), '12–13 dic');
});

test('fin de semana entre dos meses', () => {
  assert.equal(formatRaceDates({ startDate: '2027-01-31', endDate: '2027-02-01' }), '31 ene – 01 feb');
});

test('sin fecha no muestra nada', () => {
  assert.equal(formatRaceDates({}), '');
});

test('descarta fechas imposibles y un final anterior al inicio', () => {
  assert.deepEqual(normalizeRaceDates('2027-02-30', '2027-03-01'), { startDate: null, endDate: null });
  assert.deepEqual(normalizeRaceDates('2027-02-06', '2027-02-01'), { startDate: '2027-02-06', endDate: null });
  assert.deepEqual(normalizeRaceDates('2027-02-06', '2027-02-07'), { startDate: '2027-02-06', endDate: '2027-02-07' });
});
