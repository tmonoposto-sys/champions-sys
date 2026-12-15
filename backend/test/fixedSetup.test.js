import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';

// Crea un campeonato con su Temporada 1 activa (como en seasons.test.js).
async function startWithChampionship() {
  process.env.SUPER_ADMIN_KEY = 'clave-de-prueba';
  const server = await startTestServer();
  const res = await server.post('/championships/create', {
    adminKey: 'clave-de-prueba', name: 'Liga Ajustes', adminUsername: 'admin',
  });
  assert.equal(res.status, 200);
  return { server, code: res.body.code };
}

const VALID = { grip: 50, antispin: 10, wing: -50, legacy: 1 };

test('el admin guarda los ajustes fijos y se devuelven en seasons/list', async () => {
  const { server, code } = await startWithChampionship();
  try {
    const res = await server.post('/seasons/setFixedSetup', { code, username: 'admin', fixedSetup: VALID });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { success: true, fixedSetup: VALID });

    const list = await server.post('/seasons/list', { code });
    assert.equal(list.status, 200);
    const active = list.body.find((s) => s.status === 'active');
    assert.deepEqual(active.fixedSetup, VALID);
  } finally {
    await server.stop();
  }
});

test('un usuario que no es el admin recibe 401 y no se guarda nada', async () => {
  const { server, code } = await startWithChampionship();
  try {
    const res = await server.post('/seasons/setFixedSetup', { code, username: 'intruso', fixedSetup: VALID });
    assert.equal(res.status, 401);

    const season = await server.db.collection('seasons').findOne({ championshipCode: code, status: 'active' });
    assert.equal(season.fixedSetup, undefined);
  } finally {
    await server.stop();
  }
});

test('valores no válidos reciben 400 con mensaje y no se guarda nada', async () => {
  const { server, code } = await startWithChampionship();
  try {
    const cases = [
      { wing: 47 },
      { grip: 150 },
      { turbo: 1 },
    ];
    for (const fixedSetup of cases) {
      const res = await server.post('/seasons/setFixedSetup', { code, username: 'admin', fixedSetup });
      assert.equal(res.status, 400, JSON.stringify(fixedSetup));
      assert.equal(typeof res.body.error, 'string');
      assert.ok(res.body.error.length > 0);
    }

    const season = await server.db.collection('seasons').findOne({ championshipCode: code, status: 'active' });
    assert.equal(season.fixedSetup, undefined);
  } finally {
    await server.stop();
  }
});

test('guardar {} borra los ajustes fijos', async () => {
  const { server, code } = await startWithChampionship();
  try {
    await server.post('/seasons/setFixedSetup', { code, username: 'admin', fixedSetup: VALID });

    const res = await server.post('/seasons/setFixedSetup', { code, username: 'admin', fixedSetup: {} });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { success: true, fixedSetup: {} });

    const list = await server.post('/seasons/list', { code });
    const active = list.body.find((s) => s.status === 'active');
    assert.deepEqual(active.fixedSetup, {});
  } finally {
    await server.stop();
  }
});

test('sin temporada en curso responde 409', async () => {
  const { server, code } = await startWithChampionship();
  try {
    await server.db.collection('seasons').updateOne({ championshipCode: code }, { $set: { status: 'closed' } });

    const res = await server.post('/seasons/setFixedSetup', { code, username: 'admin', fixedSetup: VALID });
    assert.equal(res.status, 409);
  } finally {
    await server.stop();
  }
});

test('el admin guarda el máximo junto a los fijos y se devuelve en seasons/list', async () => {
  const { server, code } = await startWithChampionship();
  try {
    const res = await server.post('/seasons/setFixedSetup', {
      code, username: 'admin', fixedSetup: VALID, maxSetup: { help: 1 },
    });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { success: true, fixedSetup: VALID, maxSetup: { help: 1 } });

    const list = await server.post('/seasons/list', { code });
    const active = list.body.find((s) => s.status === 'active');
    assert.deepEqual(active.maxSetup, { help: 1 });
  } finally {
    await server.stop();
  }
});

test('guardar sin maxSetup conserva el máximo guardado', async () => {
  const { server, code } = await startWithChampionship();
  try {
    await server.post('/seasons/setFixedSetup', { code, username: 'admin', fixedSetup: VALID, maxSetup: { help: 1 } });

    const res = await server.post('/seasons/setFixedSetup', { code, username: 'admin', fixedSetup: VALID });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { success: true, fixedSetup: VALID });

    const list = await server.post('/seasons/list', { code });
    const active = list.body.find((s) => s.status === 'active');
    assert.deepEqual(active.maxSetup, { help: 1 });
  } finally {
    await server.stop();
  }
});

test('un mismo ajuste en fijos y máximos recibe 400 y no se guarda nada', async () => {
  const { server, code } = await startWithChampionship();
  try {
    const res = await server.post('/seasons/setFixedSetup', {
      code, username: 'admin', fixedSetup: VALID, maxSetup: { grip: 80 },
    });
    assert.equal(res.status, 400);
    assert.match(res.body.error, /no puede ser fijo y tener máximo a la vez/);

    const season = await server.db.collection('seasons').findOne({ championshipCode: code, status: 'active' });
    assert.equal(season.fixedSetup, undefined);
    assert.equal(season.maxSetup, undefined);
  } finally {
    await server.stop();
  }
});

test('un máximo fuera de rango (help: 9) recibe 400 y no se guarda nada', async () => {
  const { server, code } = await startWithChampionship();
  try {
    const res = await server.post('/seasons/setFixedSetup', {
      code, username: 'admin', fixedSetup: VALID, maxSetup: { help: 9 },
    });
    assert.equal(res.status, 400);
    assert.match(res.body.error, /Ayuda de conducción/);

    const season = await server.db.collection('seasons').findOne({ championshipCode: code, status: 'active' });
    assert.equal(season.fixedSetup, undefined);
    assert.equal(season.maxSetup, undefined);
  } finally {
    await server.stop();
  }
});
