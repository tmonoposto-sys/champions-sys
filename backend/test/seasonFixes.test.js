import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';
import { migrateSeasons } from '../src/lib/migrateSeasons.js';

// Liga con Temporada 1 cerrada (campeón J. Rojas con el 1) y Temporada 2 sin crear.
async function seedClosedLeague(server) {
  await server.db.collection('championships').insertOne({ code: 'FIX', name: 'Fix', adminUsername: 'admin' });
  const t1 = (await server.db.collection('teams').insertOne({ championshipCode: 'FIX', name: 'Cóndor', color: '#f00' })).insertedId.toString();
  const rojas = (await server.db.collection('drivers').insertOne({ championshipCode: 'FIX', name: 'J. Rojas', teamId: t1, number: 7, estado: 'Titular', color: '#1E41FF' })).insertedId.toString();
  const race = (await server.db.collection('races').insertOne({ championshipCode: 'FIX', circuitId: 'monza', order: 1 })).insertedId.toString();
  await server.db.collection('results').insertOne({ championshipCode: 'FIX', raceId: race, race: [rojas], raceEntries: [], fastestLap: null });
  await migrateSeasons(server.db, { apply: true });
  await server.db.collection('seasons').updateOne({ championshipCode: 'FIX' }, {
    $set: { status: 'closed', champion: { personId: rojas, name: 'J. Rojas', number: 7, teamName: 'Cóndor', points: 25, wins: 1 } },
  });
  return { t1, rojas, race };
}

test('reiniciar resultados sin temporada en curso responde 409 y no toca la cerrada', async () => {
  const server = await startTestServer();
  try {
    await seedClosedLeague(server);
    const res = await server.post('/championships/resetData', { code: 'FIX', username: 'admin', target: 'results' });
    assert.equal(res.status, 409);
    assert.equal(await server.db.collection('results').countDocuments({ championshipCode: 'FIX' }), 1);
  } finally {
    await server.stop();
  }
});

test('el campeón anterior conserva el 1 y quien ya no lo es vuelve a su número', async () => {
  const server = await startTestServer();
  try {
    const { t1, rojas } = await seedClosedLeague(server);
    // Temporada 2: el campeón usa el 1 y entra otro piloto con el 1 heredado
    const seasonOne = await server.db.collection('seasons').findOne({ championshipCode: 'FIX' });
    assert.ok(seasonOne);
    const created = await server.post('/seasons/create', {
      code: 'FIX', username: 'admin', teamIds: [t1], driverIds: [rojas], championUsesNumberOne: true,
    });
    assert.equal(created.status, 200);
    // Cerrar Temporada 2 con otro campeón: se fuerza el cierre con una carrera terminada
    const s2 = created.body.id;
    const newRace = (await server.db.collection('races').insertOne({ championshipCode: 'FIX', seasonId: s2, circuitId: 'spa', order: 1 })).insertedId.toString();
    const driverS2 = (await server.db.collection('drivers').findOne({ championshipCode: 'FIX', seasonId: s2 }))._id.toString();
    await server.db.collection('results').insertOne({ championshipCode: 'FIX', seasonId: s2, raceId: newRace, race: [driverS2], raceEntries: [], fastestLap: null });
    const closed2 = await server.post('/seasons/close', { code: 'FIX', username: 'admin' });
    assert.equal(closed2.status, 200);

    // Temporada 3: la escudería que continúa es la copia de la Temporada 2 (distinto id que en la 1)
    const teamS2 = (await server.db.collection('teams').findOne({ championshipCode: 'FIX', seasonId: s2 }))._id.toString();
    const created3 = await server.post('/seasons/create', {
      code: 'FIX', username: 'admin', teamIds: [teamS2], driverIds: [driverS2], championUsesNumberOne: false,
    });
    assert.equal(created3.status, 200);
    const d3 = await server.db.collection('drivers').findOne({ championshipCode: 'FIX', seasonId: created3.body.id });
    assert.notEqual(d3.number, 1);
    assert.ok(d3.originalNumber !== undefined);
  } finally {
    await server.stop();
  }
});

test('el color del piloto sobrevive al cambio de temporada', async () => {
  const server = await startTestServer();
  try {
    const { t1, rojas } = await seedClosedLeague(server);
    const res = await server.post('/seasons/create', {
      code: 'FIX', username: 'admin', teamIds: [t1], driverIds: [rojas], championUsesNumberOne: false,
    });
    assert.equal(res.status, 200);
    const copy = await server.db.collection('drivers').findOne({ championshipCode: 'FIX', seasonId: res.body.id });
    assert.equal(copy.color, '#1E41FF');
  } finally {
    await server.stop();
  }
});
