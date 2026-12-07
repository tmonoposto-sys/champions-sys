// Uso:
//   node scripts/migrate-seasons.js           → solo muestra lo que cambiaría (prueba)
//   node scripts/migrate-seasons.js --apply   → escribe los cambios
//   añade --code=CODIGO para limitarlo a un campeonato
// Requiere MONGODB_URI (y MONGODB_DB) en backend/.env. Haz un respaldo antes de usar --apply.
import 'dotenv/config';
import { connectDB, getDB, closeDB } from '../src/config/database.js';
import { migrateSeasons } from '../src/lib/migrateSeasons.js';

const apply = process.argv.includes('--apply');
const code = process.argv.find((a) => a.startsWith('--code='))?.slice('--code='.length).toUpperCase() || null;

try {
  await connectDB();
  const report = await migrateSeasons(getDB(), { apply, code });
  console.log(JSON.stringify(report, null, 2));
  console.log(apply ? '✅ Migración aplicada' : '🔎 Prueba: no se escribió nada. Usa --apply para aplicar');
} catch (error) {
  console.error('❌ Migración fallida:', error);
  process.exitCode = 1;
} finally {
  await closeDB();
}
