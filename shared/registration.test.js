import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkNumber, plateTextColor, normalizePlateColor, validateStep } from './registration.js';

const info = { taken: [{ number: 7, name: 'J. Rojas' }], championName: null, seasonName: 'Temporada 1' };

test('nombre vacío no avanza', () => {
  assert.equal(validateStep('name', { name: '  ' }, info), 'Escribe tu nombre.');
});

test('sin escudería no avanza', () => {
  assert.equal(validateStep('team', { teamId: '' }, info), 'Elige una escudería.');
});

test('número ocupado devuelve el mensaje del número', () => {
  assert.equal(validateStep('number', { number: 7 }, info), 'El número 7 ya lo usa J. Rojas. Elige otro.');
});

test('color inválido no avanza', () => {
  assert.equal(validateStep('color', { color: 'azul' }, info), 'Elige un color para tu placa.');
});

const ctx = { taken: [{ number: 7, name: 'J. Rojas' }], championName: null, seasonName: 'Temporada 1', allowOne: false };

test('ocupado', () => {
  assert.equal(checkNumber(7, ctx).message, 'El número 7 ya lo usa J. Rojas. Elige otro.');
});

test('el 1 sin campeón', () => {
  assert.equal(checkNumber(1, ctx).message, 'El 1 está reservado para el campeón. Se asigna al cerrar la Temporada 1.');
});

test('el 1 con campeón', () => {
  assert.equal(checkNumber(1, { ...ctx, championName: 'J. Rojas' }).message, 'El 1 está reservado para J. Rojas, el campeón.');
});

test('el 1 lo puede usar el campeón cuando se permite', () => {
  assert.deepEqual(checkNumber(1, { ...ctx, allowOne: true }), { ok: true });
});

test('rango', () => {
  assert.equal(checkNumber(100, ctx).message, 'Elige un número del 2 al 99.');
  assert.equal(checkNumber(0, ctx).message, 'Elige un número del 2 al 99.');
});

test('contraste de placa', () => {
  assert.equal(plateTextColor('#FACC15'), '#121212');
  assert.equal(plateTextColor('#1E3A8A'), '#FFFFFF');
});

test('normaliza el color de dorsal', () => {
  assert.equal(normalizePlateColor('#ff8800'), '#FF8800');
  assert.equal(normalizePlateColor('rojo'), null);
});
