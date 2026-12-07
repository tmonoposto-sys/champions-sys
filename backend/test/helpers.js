import { MongoMemoryServer } from 'mongodb-memory-server';

// Levanta MongoDB en memoria y la API Express en un puerto libre.
// Nunca toca MONGODB_URI real: la URI se sobrescribe antes de conectar.
export async function startTestServer() {
  const mongod = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongod.getUri();
  process.env.MONGODB_DB = `test_${Date.now()}`;

  let closeDB;
  let server;
  let db;
  try {
    const database = await import('../src/config/database.js');
    closeDB = database.closeDB;
    const { default: app } = await import('../src/app.js');

    await database.connectDB();
    server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    db = database.getDB();
  } catch (error) {
    // Si algo falla al arrancar, no dejamos mongod corriendo: el proceso de pruebas no terminaría.
    await closeDB?.().catch(() => {});
    await mongod.stop();
    throw error;
  }
  const url = `http://127.0.0.1:${server.address().port}`;

  return {
    url,
    db,
    async post(path, body = {}) {
      const res = await fetch(`${url}/api${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      return { status: res.status, body: await res.json() };
    },
    async stop() {
      await new Promise((resolve) => server.close(resolve));
      await closeDB();
      await mongod.stop();
    },
  };
}
