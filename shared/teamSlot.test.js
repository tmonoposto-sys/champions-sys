import { test } from 'node:test';
import assert from 'node:assert/strict';
import { teamSlot, validateStep } from './registration.js';

test('con menos de dos titulares se entra como Titular, aunque haya reservas', () => {
  assert.equal(teamSlot(0, 0), 'Titular');
  assert.equal(teamSlot(1, 1), 'Titular');
});

test('con dos titulares y sin reserva se entra como Reserva', () => {
  assert.equal(teamSlot(2, 0), 'Reserva');
});

test('con dos titulares y un reserva no queda cupo', () => {
  assert.equal(teamSlot(2, 1), null);
  assert.equal(teamSlot(3, 2), null);
});

test('no se avanza con una escudería completa', () => {
  const info = { teams: [{ id: 'T1', titulares: 2, reservas: 1 }, { id: 'T2', titulares: 2, reservas: 0 }] };
  assert.equal(validateStep('team', { teamId: 'T1' }, info), 'Esa escudería ya está completa. Elige otra.');
  assert.equal(validateStep('team', { teamId: 'T2' }, info), null);
});
