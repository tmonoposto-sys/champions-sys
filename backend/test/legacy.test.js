import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';

// Campeonato anterior a las temporadas: tiene datos pero ninguna temporada. Debe funcionar como siempre.
async function seedLegacy(db) {
  await db.collection('championships').insertOne({ code: 'VIEJO', name: 'Viejo', adminUsername: 'admin' });
  const team = (await db.collection('teams').insertOne({ championshipCode: 'VIEJO', name: 'Cóndor', color: '#f00' })).insertedId.toString();
  const driver = (await db.collection('drivers').insertOne({ championshipCode: 'VIEJO', name: 'A', teamId: team, number: 0, estado: 'Titular' })).insertedId.toString();
  const race = (await db.collection('races').insertOne({ championshipCode: 'VIEJO', circuitId: 'monza', order: 1 })).insertedId.toString();
  await db.collection('results').insertOne({ championshipCode: 'VIEJO', raceId: race, race: [driver], raceEntries: [], fastestLap: null });
  return { team, driver, race };
}

test('un campeonato sin temporadas sigue mostrando todos sus datos', async () => {
  const server = await startTestServer();
  try {
    await seedLegacy(server.db);
    for (const name of ['teams', 'drivers', 'races', 'results']) {
      const res = await server.post(`/${name}/list`, { code: 'VIEJO' });
      assert.equal(res.body.length, 1, name);
    }
  } finally {
    await server.stop();
  }
});

test('crear datos en un campeonato sin temporadas no oculta los anteriores', async () => {
  const server = await startTestServer();
  try {
    const { team } = await seedLegacy(server.db);
    assert.equal((await server.post('/teams/create', { code: 'VIEJO', name: 'Nueva', color: '#0f0' })).status, 200);
    // Como antes: se puede crear un piloto con número 0
    assert.equal((await server.post('/drivers/create', { code: 'VIEJO', name: 'B', teamId: team, number: 0 })).status, 200);
    assert.equal((await server.post('/races/create', { code: 'VIEJO', circuitId: 'spa', order: 2 })).status, 200);

    assert.equal((await server.post('/teams/list', { code: 'VIEJO' })).body.length, 2);
    assert.equal((await server.post('/drivers/list', { code: 'VIEJO' })).body.length, 2);
    assert.equal((await server.post('/races/list', { code: 'VIEJO' })).body.length, 2);
    assert.equal(await server.db.collection('seasons').countDocuments({ championshipCode: 'VIEJO' }), 0);
  } finally {
    await server.stop();
  }
});

test('la inscripción de un campeonato sin temporadas aparece cerrada y no escribe', async () => {
  const server = await startTestServer();
  try {
    const { team } = await seedLegacy(server.db);
    const info = await server.post('/registration/info', { code: 'VIEJO' });
    assert.equal(info.status, 200);
    assert.equal(info.body.open, false);
    const submit = await server.post('/registration/submit', { code: 'VIEJO', name: 'C', teamId: team, number: 16, color: '#1E41FF' });
    assert.equal(submit.status, 403);
    assert.equal(await server.db.collection('seasons').countDocuments({ championshipCode: 'VIEJO' }), 0);
  } finally {
    await server.stop();
  }
});

test('reiniciar resultados sigue funcionando sin temporadas', async () => {
  const server = await startTestServer();
  try {
    await seedLegacy(server.db);
    const res = await server.post('/championships/resetData', { code: 'VIEJO', username: 'admin', target: 'results' });
    assert.equal(res.status, 200);
    assert.equal(await server.db.collection('results').countDocuments({ championshipCode: 'VIEJO' }), 0);
  } finally {
    await server.stop();
  }
});
