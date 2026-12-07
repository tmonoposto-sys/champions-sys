import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';

async function seedRace(server) {
  await server.db.collection('championships').insertOne({ code: 'SECT', name: 'Sectores', adminUsername: 'admin' });
  const driver = (await server.db.collection('drivers').insertOne({ championshipCode: 'SECT', name: 'A', teamId: 'T', number: 7, estado: 'Titular' })).insertedId.toString();
  const race = (await server.db.collection('races').insertOne({ championshipCode: 'SECT', circuitId: 'monza', order: 1 })).insertedId.toString();
  return { driver, race };
}

test('con los tres sectores, el backend calcula la vuelta', async () => {
  const server = await startTestServer();
  try {
    const { driver, race } = await seedRace(server);
    const res = await server.post('/results/saveQualifying', {
      code: 'SECT', raceId: race,
      qualifying: [{ driverId: driver, time: '9:99.999', s1: '28.412', s2: '33.087', s3: '26.954' }],
    });
    assert.equal(res.status, 200);

    const saved = await server.post('/results/get', { code: 'SECT', raceId: race });
    assert.equal(saved.body.qualifying[0].time, '1:28.453');
  } finally {
    await server.stop();
  }
});

test('un sector con formato inválido responde 400', async () => {
  const server = await startTestServer();
  try {
    const { driver, race } = await seedRace(server);
    const res = await server.post('/results/saveQualifying', {
      code: 'SECT', raceId: race,
      qualifying: [{ driverId: driver, time: '', s1: '33:087', s2: '33.087', s3: '26.954' }],
    });
    assert.equal(res.status, 400);
    assert.equal(res.body.field, 'sectors');
  } finally {
    await server.stop();
  }
});
