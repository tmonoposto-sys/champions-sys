import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';

test('la carrera guarda sus fechas y editarla sin enviarlas no las borra', async () => {
  const server = await startTestServer();
  try {
    await server.db.collection('championships').insertOne({ code: 'FECHAS', name: 'Fechas', adminUsername: 'admin' });
    const { id } = (await server.post('/races/create', {
      code: 'FECHAS', circuitId: 'saudi', order: 1, startDate: '2026-12-12', endDate: '2026-12-13',
    })).body;
    const first = (await server.post('/races/list', { code: 'FECHAS' })).body[0];
    assert.equal(first.startDate, '2026-12-12');
    assert.equal(first.endDate, '2026-12-13');

    // Un cliente anterior edita la carrera sin conocer las fechas
    await server.post('/races/update', { id, circuitId: 'saudi', order: 1, isSprint: false, isRain: true });
    const edited = (await server.post('/races/list', { code: 'FECHAS' })).body[0];
    assert.equal(edited.startDate, '2026-12-12');
    assert.equal(edited.isRain, true);

    // Enviarlas vacías sí las quita
    await server.post('/races/update', { id, circuitId: 'saudi', order: 1, startDate: '', endDate: '' });
    assert.equal((await server.post('/races/list', { code: 'FECHAS' })).body[0].startDate, null);
  } finally {
    await server.stop();
  }
});
