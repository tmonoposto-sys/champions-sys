import 'dotenv/config';
import { connectDB } from './config/database.js';
import app from './app.js';

const PORT = process.env.PORT || 3001;

// Start server
async function startServer() {
  try {
    // Conectar a MongoDB
    await connectDB();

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
