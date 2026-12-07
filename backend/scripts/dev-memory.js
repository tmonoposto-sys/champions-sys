// Arranque local de la API con MongoDB en memoria: no usa MONGODB_URI real ni toca producción.
// Uso: node scripts/dev-memory.js   (desde backend/)
import { MongoMemoryServer } from 'mongodb-memory-server';

const mongod = await MongoMemoryServer.create();
process.env.MONGODB_URI = mongod.getUri();
process.env.MONGODB_DB = 'f1championship_local';
process.env.SUPER_ADMIN_KEY = process.env.SUPER_ADMIN_KEY || 'local-admin-key';
process.env.PORT = process.env.PORT || '3001';
process.env.NODE_ENV = 'development';

console.log(`🧪 MongoDB en memoria: ${mongod.getUri()}`);
console.log(`🔑 SUPER_ADMIN_KEY local: ${process.env.SUPER_ADMIN_KEY}`);

await import('../src/index.js');

const shutdown = async () => {
  await mongod.stop();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
