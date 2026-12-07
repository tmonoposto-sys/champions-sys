import 'dotenv/config';
import { connectDB, getDB } from './config/database.js';
import app from './app.js';

const PORT = process.env.PORT || 3001;

// Start server
async function startServer() {
  try {
    // Conectar a MongoDB
    await connectDB();

    // Datos sin temporada: las listas aparecen vacías hasta correr la migración.
    const unmigrated = await getDB().collection('drivers').countDocuments({ seasonId: { $in: [null] } });
    if (unmigrated > 0) {
      console.warn(`⚠️  Hay ${unmigrated} pilotos sin temporada. Ejecuta: node scripts/migrate-seasons.js --apply`);
    }

    // Iniciar servidor
    app.listen(PORT, () => {
      console.log(`
╔═══════════════════════════════════════════════╗
║  🏎️  Monoposto Championship                  ║
║  ✅ Servidor corriendo en puerto ${PORT}        ║
║  ✅ MongoDB Atlas conectado                   ║
║  🌐 Aplicación: http://localhost:${PORT}      ║
║  📡 API: http://localhost:${PORT}/api         ║
╚═══════════════════════════════════════════════╝
      `);
    });
  } catch (error) {
    console.error('❌ Error iniciando el servidor:', error);
    process.exit(1);
  }
}

startServer();
