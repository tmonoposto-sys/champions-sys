import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';

test('una escudería con dos titulares y un reserva no admite más inscripciones', async () => {
  const server = await startTestServer();
  try {
    await server.db.collection('championships').insertOne({ code: 'CUPO', name: 'Cupo', adminUsername: 'admin' });
    const team = (await server.post('/teams/create', { code: 'CUPO', name: 'Cóndor', color: '#f00' })).body.id;
    await server.post('/seasons/setRegistration', { code: 'CUPO', username: 'admin', open: true });
    const register = (name, number) =>
      server.post('/registration/submit', { code: 'CUPO', name, teamId: team, number, color: '#1E41FF' });

    assert.equal((await register('Uno', 11)).body.estado, 'Titular');
    assert.equal((await register('Dos', 12)).body.estado, 'Titular');
    assert.equal((await register('Tres', 13)).body.estado, 'Reserva');

    const full = await register('Cuatro', 14);
    assert.equal(full.status, 409);
    assert.equal(full.body.field, 'team');

    const info = await server.post('/registration/info', { code: 'CUPO' });
    assert.equal(info.body.teams[0].titulares, 2);
    assert.equal(info.body.teams[0].reservas, 1);
  } finally {
    await server.stop();
  }
});
