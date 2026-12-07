import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ObjectId } from 'mongodb';
import { startTestServer } from './helpers.js';
import { migrateSeasons } from '../src/lib/migrateSeasons.js';

// Liga con una temporada en curso, dos escuderías, tres pilotos y una carrera con resultado.
async function seedLeague(server) {
  await server.db.collection('championships').insertOne({ code: 'LIGA', name: 'Liga', adminUsername: 'admin' });
  const t1 = (await server.db.collection('teams').insertOne({ championshipCode: 'LIGA', name: 'Cóndor', color: '#f00' })).insertedId.toString();
  const t2 = (await server.db.collection('teams').insertOne({ championshipCode: 'LIGA', name: 'Furia', color: '#00f' })).insertedId.toString();
  const rojas = (await server.db.collection('drivers').insertOne({ championshipCode: 'LIGA', name: 'J. Rojas', teamId: t1, number: 7, estado: 'Titular' })).insertedId.toString();
  const duarte = (await server.db.collection('drivers').insertOne({ championshipCode: 'LIGA', name: 'M. Duarte', teamId: t2, number: 23, estado: 'Titular' })).insertedId.toString();
  const race = (await server.db.collection('races').insertOne({ championshipCode: 'LIGA', circuitId: 'monza', order: 1 })).insertedId.toString();
  await server.db.collection('results').insertOne({ championshipCode: 'LIGA', raceId: race, race: [rojas, duarte], raceEntries: [], fastestLap: null });
  await migrateSeasons(server.db, { apply: true });
  return { t1, t2, rojas, duarte, race };
}

test('cerrar sin carreras terminadas responde 409', async () => {
  const server = await startTestServer();
  try {
    await server.db.collection('championships').insertOne({ code: 'VACIA', name: 'Vacía', adminUsername: 'admin' });
    await migrateSeasons(server.db, { apply: true });
    const res = await server.post('/seasons/close', { code: 'VACIA', username: 'admin' });
    assert.equal(res.status, 409);
  } finally {
    await server.stop();
  }
});

test('cerrar guarda campeones y congela la clasificación final', async () => {
  const server = await startTestServer();
  try {
    const { rojas } = await seedLeague(server);
    const res = await server.post('/seasons/close', { code: 'LIGA', username: 'admin' });
    assert.equal(res.status, 200);
    assert.equal(res.body.champion.personId, rojas);

    const season = await server.db.collection('seasons').findOne({ championshipCode: 'LIGA' });
    assert.equal(season.status, 'closed');
    assert.ok(season.finalStandings);
  } finally {
    await server.stop();
  }
});

test('crear una temporada copia solo lo elegido y da el 1 al campeón si lo pidió', async () => {
  const server = await startTestServer();
  try {
    const { t1, rojas } = await seedLeague(server);
    await server.post('/seasons/close', { code: 'LIGA', username: 'admin' });

    const res = await server.post('/seasons/create', {
      code: 'LIGA', username: 'admin', teamIds: [t1], driverIds: [rojas], championUsesNumberOne: true,
    });
    assert.equal(res.status, 200);

    const drivers = await server.db.collection('drivers').find({ championshipCode: 'LIGA', seasonId: res.body.id }).toArray();
    assert.equal(drivers.length, 1);
    assert.equal(drivers[0].number, 1);
    assert.equal(drivers[0].personId, rojas);
    const teams = await server.db.collection('teams').find({ championshipCode: 'LIGA', seasonId: res.body.id }).toArray();
    assert.equal(teams.length, 1);
  } finally {
    await server.stop();
  }
});

test('no se puede crear una temporada si hay una en curso', async () => {
  const server = await startTestServer();
  try {
    await seedLeague(server);
    const res = await server.post('/seasons/create', { code: 'LIGA', username: 'admin', teamIds: [], driverIds: [] });
    assert.equal(res.status, 409);
  } finally {
    await server.stop();
  }
});

test('un piloto cuya escudería no continúa responde 400', async () => {
  const server = await startTestServer();
  try {
    const { rojas } = await seedLeague(server);
    await server.post('/seasons/close', { code: 'LIGA', username: 'admin' });
    const res = await server.post('/seasons/create', { code: 'LIGA', username: 'admin', teamIds: [], driverIds: [rojas] });
    assert.equal(res.status, 400);
  } finally {
    await server.stop();
  }
});

test('empate en el primer puesto exige elegir al campeón', async () => {
  const server = await startTestServer();
  try {
    const { t1, t2, rojas, duarte, race } = await seedLeague(server);
    // Segunda carrera con el mismo resultado invertido: mismos puntos, mismas victorias
    // La carrera nueva debe ir en la temporada en curso, como las que crea la app
    const season = await server.db.collection('seasons').findOne({ championshipCode: 'LIGA', status: 'active' });
    const seasonId = season._id.toString();
    const race2 = (await server.db.collection('races').insertOne({ championshipCode: 'LIGA', seasonId, circuitId: 'spa', order: 2 })).insertedId.toString();
    await server.db.collection('results').insertOne({ championshipCode: 'LIGA', seasonId, raceId: race2, race: [duarte, rojas], raceEntries: [], fastestLap: null });
    const res = await server.post('/seasons/close', { code: 'LIGA', username: 'admin' });
    assert.equal(res.status, 409);
    assert.ok(Array.isArray(res.body.tiedDriverIds));
    assert.ok(t1 && t2 && race);
    assert.ok(ObjectId.isValid(rojas));
  } finally {
    await server.stop();
  }
});
