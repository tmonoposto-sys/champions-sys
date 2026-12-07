import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSector, lapFromSectors, sessionBests, compareSectors } from './sectors.js';

const A = { s1: '28.412', s2: '33.087', s3: '26.954' };
const B = { s1: '28.530', s2: '32.981', s3: '27.102' };
const C = { s1: '28.377', s2: '33.145', s3: '27.020' };

test('suma de sectores', () => {
  assert.equal(lapFromSectors(A.s1, A.s2, A.s3), '1:28.453');
});

test('vuelta ideal con los mejores sectores de la sesión', () => {
  assert.equal(sessionBests([A, B, C]).idealLap, '1:28.312');
});

test('comparación sector a sector y acumulado', () => {
  const comparison = compareSectors(A, B);
  assert.deepEqual(comparison.map((c) => [c.faster, c.deltaMs]), [['a', 118], ['b', 106], ['a', 148]]);
  assert.deepEqual(comparison.map((c) => c.cumulativeMs), [118, 12, 160]);
});

test('formato de sector: solo 00.000', () => {
  assert.equal(parseSector('33:087'), null);
  assert.equal(parseSector('33,0'), null);
  assert.equal(parseSector('33.087'), 33087);
});

test('sin los tres sectores no hay vuelta', () => {
  assert.equal(lapFromSectors('28.412', '33.087', ''), null);
});

test('un DSQ no cuenta para los mejores sectores', () => {
  const dsq = { s1: '20.000', s2: '20.000', s3: '20.000', status: 'DSQ' };
  assert.equal(sessionBests([A, dsq]).s1, 28412);
});
