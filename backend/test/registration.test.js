import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';
import { migrateSeasons } from '../src/lib/migrateSeasons.js';

// Campeonato con dos escuderías, un piloto ya inscrito y las inscripciones abiertas.
async function seedOpen(server) {
  await server.db.collection('championships').insertOne({ code: 'INSC', name: 'Inscripciones', adminUsername: 'admin' });
  const t1 = (await server.db.collection('teams').insertOne({ championshipCode: 'INSC', name: 'Cóndor', color: '#f00' })).insertedId.toString();
  const t2 = (await server.db.collection('teams').insertOne({ championshipCode: 'INSC', name: 'Furia', color: '#00f' })).insertedId.toString();
  await server.db.collection('drivers').insertOne({ championshipCode: 'INSC', name: 'J. Rojas', teamId: t1, number: 7, estado: 'Titular' });
  await migrateSeasons(server.db, { apply: true });
  await server.db.collection('seasons').updateOne({ championshipCode: 'INSC' }, { $set: { registrationOpen: true } });
  return { t1, t2 };
}

const payload = (overrides) => ({
  code: 'INSC', name: 'C. Mendoza', color: '#1E41FF', ...overrides,
});

test('con las inscripciones cerradas responde 403', async () => {
  const server = await startTestServer();
  try {
    const { t1 } = await seedOpen(server);
    await server.db.collection('seasons').updateOne({ championshipCode: 'INSC' }, { $set: { registrationOpen: false } });
    const res = await server.post('/registration/submit', payload({ teamId: t1, number: 16 }));
    assert.equal(res.status, 403);
  } finally {
    await server.stop();
  }
});

test('un número ocupado responde 409 con el campo número', async () => {
  const server = await startTestServer();
  try {
    const { t1 } = await seedOpen(server);
    const res = await server.post('/registration/submit', payload({ teamId: t1, number: 7 }));
    assert.equal(res.status, 409);
    assert.equal(res.body.field, 'number');
    assert.equal(res.body.error, 'El número 7 ya lo usa J. Rojas. Elige otro.');
  } finally {
    await server.stop();
  }
});

test('dos envíos simultáneos del mismo número: uno entra y el otro se rechaza', async () => {
  const server = await startTestServer();
  try {
    const { t1, t2 } = await seedOpen(server);
    const [a, b] = await Promise.all([
      server.post('/registration/submit', payload({ teamId: t1, number: 16, name: 'Uno' })),
      server.post('/registration/submit', payload({ teamId: t2, number: 16, name: 'Dos' })),
    ]);
    const statuses = [a.status, b.status].sort();
    assert.deepEqual(statuses, [200, 409]);
  } finally {
    await server.stop();
  }
});

test('un nombre repetido, sin importar mayúsculas, responde 409', async () => {
  const server = await startTestServer();
  try {
    const { t2 } = await seedOpen(server);
    const res = await server.post('/registration/submit', payload({ teamId: t2, number: 16, name: 'j. rojas' }));
    assert.equal(res.status, 409);
    assert.equal(res.body.field, 'name');
  } finally {
    await server.stop();
  }
});

test('el número 1 no se puede elegir por el enlace público', async () => {
  const server = await startTestServer();
  try {
    const { t2 } = await seedOpen(server);
    const res = await server.post('/registration/submit', payload({ teamId: t2, number: 1 }));
    assert.equal(res.status, 409);
    assert.equal(res.body.field, 'number');
  } finally {
    await server.stop();
  }
});

test('un tercer titular de la escudería entra como Reserva', async () => {
  const server = await startTestServer();
  try {
    const { t1 } = await seedOpen(server);
    await server.post('/registration/submit', payload({ teamId: t1, number: 16, name: 'Segundo' }));
    const res = await server.post('/registration/submit', payload({ teamId: t1, number: 23, name: 'Tercero' }));
    assert.equal(res.status, 200);
    assert.equal(res.body.estado, 'Reserva');
  } finally {
    await server.stop();
  }
});

test('una escudería de otro campeonato responde 400', async () => {
  const server = await startTestServer();
  try {
    await seedOpen(server);
    await server.db.collection('championships').insertOne({ code: 'OTRO', name: 'Otro', adminUsername: 'admin' });
    const ajena = (await server.db.collection('teams').insertOne({ championshipCode: 'OTRO', name: 'Ajena', color: '#000' })).insertedId.toString();
    const res = await server.post('/registration/submit', payload({ teamId: ajena, number: 16 }));
    assert.equal(res.status, 400);
    assert.equal(res.body.field, 'team');
  } finally {
    await server.stop();
  }
});

test('nombre vacío o demasiado largo responde 400', async () => {
  const server = await startTestServer();
  try {
    const { t2 } = await seedOpen(server);
    const vacio = await server.post('/registration/submit', payload({ teamId: t2, number: 16, name: '   ' }));
    assert.equal(vacio.status, 400);
    const largo = await server.post('/registration/submit', payload({ teamId: t2, number: 16, name: 'x'.repeat(41) }));
    assert.equal(largo.status, 400);
  } finally {
    await server.stop();
  }
});
