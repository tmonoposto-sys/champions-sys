import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ObjectId } from 'mongodb';
import { startTestServer } from './helpers.js';

async function seed(server) {
  await server.db.collection('championships').insertOne({ code: 'TEST', name: 'Test', adminUsername: 'admin' });
  const t1 = (await server.db.collection('teams').insertOne({ championshipCode: 'TEST', name: 'T1', color: '#f00' })).insertedId;
  const t2 = (await server.db.collection('teams').insertOne({ championshipCode: 'TEST', name: 'T2', color: '#0f0' })).insertedId;
  const d = (await server.db.collection('drivers').insertOne({
    championshipCode: 'TEST', name: 'Piloto', teamId: t1.toString(), number: 7, estado: 'Titular',
  })).insertedId;
  const r = (await server.db.collection('races').insertOne({ championshipCode: 'TEST', circuitId: 'monza', order: 1 })).insertedId;
  return { t1: t1.toString(), t2: t2.toString(), driverId: d.toString(), raceId: r.toString() };
}

test('cambiar de escudería no mueve los resultados ya guardados', async () => {
  const server = await startTestServer();
  try {
    const { t1, t2, driverId, raceId } = await seed(server);

    await server.post('/results/saveRace', { code: 'TEST', raceId, race: [driverId], raceEntries: [{ driverId, baseTime: '1:30.000', status: 'OK' }] });
    await server.db.collection('drivers').updateOne({ _id: new ObjectId(driverId) }, { $set: { teamId: t2 } });

    const res = await server.post('/results/get', { code: 'TEST', raceId });
    assert.equal(res.body.teamByDriver[driverId], t1);
  } finally {
    await server.stop();
  }
});

test('una carrera nueva usa la escudería actual del piloto', async () => {
  const server = await startTestServer();
  try {
    const { t2, driverId, raceId } = await seed(server);
    await server.db.collection('drivers').updateOne({ _id: new ObjectId(driverId) }, { $set: { teamId: t2 } });

    await server.post('/results/saveQualifying', { code: 'TEST', raceId, qualifying: [{ driverId, time: '1:30.000' }] });
    const res = await server.post('/results/get', { code: 'TEST', raceId });
    assert.equal(res.body.teamByDriver[driverId], t2);
  } finally {
    await server.stop();
  }
});

test('setTeams exige el usuario administrador', async () => {
  const server = await startTestServer();
  try {
    const { t2, driverId, raceId } = await seed(server);
    await server.post('/results/saveRace', { code: 'TEST', raceId, race: [driverId] });

    const res = await server.post('/results/setTeams', { code: 'TEST', username: 'otro', raceId, teamByDriver: { [driverId]: t2 } });
    assert.equal(res.status, 401);
  } finally {
    await server.stop();
  }
});
