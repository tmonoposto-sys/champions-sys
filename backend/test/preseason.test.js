import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';

test('una carrera de pretemporada nunca queda con puntos dobles ni sprint', async () => {
  const server = await startTestServer();
  try {
    await server.db.collection('championships').insertOne({ code: 'PRE', name: 'Pre', adminUsername: 'admin' });
    const res = await server.post('/races/create', { code: 'PRE', circuitId: 'bahrain', order: 1, isPreseason: true, isDoublePoints: true, isSprint: true });
    assert.equal(res.status, 200);
    const [race] = (await server.post('/races/list', { code: 'PRE' })).body;
    assert.equal(race.isPreseason, true);
    assert.equal(race.isDoublePoints, false);
    assert.equal(race.isSprint, false);
  } finally {
    await server.stop();
  }
});

test('no se puede cerrar la temporada solo con carreras de pretemporada', async () => {
  const server = await startTestServer();
  try {
    await server.db.collection('championships').insertOne({ code: 'PRE', name: 'Pre', adminUsername: 'admin' });
    const team = (await server.post('/teams/create', { code: 'PRE', name: 'Cóndor', color: '#f00' })).body.id;
    const driver = (await server.post('/drivers/create', { code: 'PRE', name: 'A', teamId: team, number: 7 })).body.id;
    const race = (await server.post('/races/create', { code: 'PRE', circuitId: 'bahrain', order: 1, isPreseason: true })).body.id;
    await server.post('/results/saveRace', { code: 'PRE', raceId: race, race: [driver] });

    const res = await server.post('/seasons/close', { code: 'PRE', username: 'admin' });
    assert.equal(res.status, 409);
  } finally {
    await server.stop();
  }
});
