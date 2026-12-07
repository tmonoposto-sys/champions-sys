import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';
import { migrateSeasons } from '../src/lib/migrateSeasons.js';
import { ensureFirstSeason, seasonIdOf } from '../src/lib/seasons.js';

// Datos "de antes" de las temporadas: nada tiene seasonId, personId, franchiseId ni teamByDriver.
async function seedLegacy(db) {
  await db.collection('championships').insertOne({ code: 'LEG', name: 'Legado', adminUsername: 'admin' });
  const team = (await db.collection('teams').insertOne({ championshipCode: 'LEG', name: 'Cóndor', color: '#f00' })).insertedId;
  const a = (await db.collection('drivers').insertOne({ championshipCode: 'LEG', name: 'A', teamId: team.toString(), number: 7, estado: 'Titular' })).insertedId;
  await db.collection('drivers').insertOne({ championshipCode: 'LEG', name: 'B', teamId: team.toString(), number: 7, estado: 'Titular' });
  await db.collection('drivers').insertOne({ championshipCode: 'LEG', name: 'C', teamId: team.toString(), number: 0, estado: 'Titular' });
  const race = (await db.collection('races').insertOne({ championshipCode: 'LEG', circuitId: 'monza', order: 1 })).insertedId;
  await db.collection('results').insertOne({ championshipCode: 'LEG', raceId: race.toString(), race: [a.toString()], raceEntries: [], fastestLap: null });
  return { teamId: team.toString(), driverAId: a.toString() };
}

test('la migración crea la Temporada 1, sella los datos y es idempotente', async () => {
  const server = await startTestServer();
  try {
    await seedLegacy(server.db);

    const first = await migrateSeasons(server.db, { apply: true });
    assert.equal(first.duplicates.length, 1);
    assert.equal(first.duplicates[0].number, 7);
    assert.deepEqual(first.invalidNumbers.map((d) => d.number), [0]);

    const seasons = await server.db.collection('seasons').find({ championshipCode: 'LEG' }).toArray();
    assert.equal(seasons.length, 1);
    assert.equal(seasons[0].name, 'Temporada 1');

    const drivers = await server.db.collection('drivers').find({ championshipCode: 'LEG' }).toArray();
    assert.ok(drivers.every((d) => d.seasonId === seasonIdOf(seasons[0]) && d.personId));

    const result = await server.db.collection('results').findOne({ championshipCode: 'LEG' });
    assert.ok(result.teamByDriver);

    const second = await migrateSeasons(server.db, { apply: true });
    assert.equal(second.stamped, 0);
    assert.equal(await server.db.collection('seasons').countDocuments({ championshipCode: 'LEG' }), 1);
  } finally {
    await server.stop();
  }
});

test('una temporada cerrada responde 409 a cualquier escritura', async () => {
  const server = await startTestServer();
  try {
    await seedLegacy(server.db);
    await migrateSeasons(server.db, { apply: true });
    await server.db.collection('seasons').updateOne({ championshipCode: 'LEG' }, { $set: { status: 'closed' } });

    const res = await server.post('/teams/create', { code: 'LEG', name: 'Nueva', color: '#0f0' });
    assert.equal(res.status, 409);
  } finally {
    await server.stop();
  }
});

test('crear un campeonato crea su Temporada 1', async () => {
  process.env.SUPER_ADMIN_KEY = 'clave-de-prueba';
  const server = await startTestServer();
  try {
    const res = await server.post('/championships/create', {
      adminKey: 'clave-de-prueba', name: 'Liga Prueba', adminUsername: 'admin',
    });
    assert.equal(res.status, 200);

    const seasons = await server.db.collection('seasons').find({ championshipCode: res.body.code }).toArray();
    assert.equal(seasons.length, 1);
    assert.equal(seasons[0].status, 'active');
  } finally {
    await server.stop();
  }
});

test('reiniciar resultados solo borra la temporada en curso', async () => {
  const server = await startTestServer();
  try {
    const { driverAId } = await seedLegacy(server.db);
    await migrateSeasons(server.db, { apply: true });

    const closed = await server.db.collection('seasons').insertOne({
      championshipCode: 'LEG', number: 0, name: 'Temporada 0', status: 'closed', createdAt: new Date(),
    });
    const oldRace = (await server.db.collection('races').insertOne({
      championshipCode: 'LEG', seasonId: closed.insertedId.toString(), circuitId: 'spa', order: 1,
    })).insertedId;
    await server.db.collection('results').insertOne({
      championshipCode: 'LEG', seasonId: closed.insertedId.toString(), raceId: oldRace.toString(),
      race: [driverAId], teamByDriver: { [driverAId]: 'X' },
    });

    const res = await server.post('/championships/resetData', { code: 'LEG', username: 'admin', target: 'results' });
    assert.equal(res.status, 200);
    assert.equal(await server.db.collection('results').countDocuments({ championshipCode: 'LEG', seasonId: closed.insertedId.toString() }), 1);
  } finally {
    await server.stop();
  }
});

test('ensureFirstSeason no duplica temporadas', async () => {
  const server = await startTestServer();
  try {
    const a = await ensureFirstSeason(server.db, 'UNO');
    const b = await ensureFirstSeason(server.db, 'UNO');
    assert.equal(seasonIdOf(a), seasonIdOf(b));
  } finally {
    await server.stop();
  }
});

test('la migración con code no toca otros campeonatos', async () => {
  const server = await startTestServer();
  try {
    await seedLegacy(server.db);
    await server.db.collection('championships').insertOne({ code: 'OTRA', name: 'Otra', adminUsername: 'admin' });
    await server.db.collection('teams').insertOne({ championshipCode: 'OTRA', name: 'Ajena', color: '#000' });

    const report = await migrateSeasons(server.db, { apply: true, code: 'LEG' });
    assert.equal(report.championships, 1);
    assert.equal(await server.db.collection('seasons').countDocuments({ championshipCode: 'OTRA' }), 0);
    assert.equal(await server.db.collection('teams').countDocuments({ championshipCode: 'OTRA', seasonId: { $exists: true } }), 0);
  } finally {
    await server.stop();
  }
});
