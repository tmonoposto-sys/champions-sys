import { ObjectId } from 'mongodb';

// Temporada en curso de un campeonato; si no hay ninguna activa, la más reciente.
export async function resolveSeason(db, championshipCode, seasonId) {
  if (seasonId) {
    if (!ObjectId.isValid(seasonId)) return null;
    return db.collection('seasons').findOne({ _id: new ObjectId(seasonId), championshipCode });
  }
  const active = await db.collection('seasons').findOne({ championshipCode, status: 'active' });
  if (active) return active;
  return db.collection('seasons').findOne({ championshipCode }, { sort: { number: -1 } });
}

// Las temporadas cerradas se congelan: ninguna escritura las toca.
export function assertWritable(season) {
  if (season?.status === 'closed') {
    const error = new Error('Esta temporada está cerrada');
    error.status = 409;
    throw error;
  }
}

// Crea la Temporada 1 si el campeonato todavía no tiene ninguna. Devuelve la temporada existente o la nueva.
export async function ensureFirstSeason(db, championshipCode) {
  const existing = await db.collection('seasons').findOne({ championshipCode }, { sort: { number: -1 } });
  if (existing) return existing;

  const _id = new ObjectId();
  const season = {
    _id,
    championshipCode,
    number: 1,
    name: 'Temporada 1',
    status: 'active',
    registrationOpen: false,
    champion: null,
    constructorChampion: null,
    finalStandings: null,
    createdAt: new Date(),
  };
  await db.collection('seasons').insertOne(season);
  return season;
}

// Id de la temporada como texto, que es como lo guardan los documentos y lo envía el frontend.
export const seasonIdOf = (season) => season?._id?.toString();

// Temporada a la que pertenece un documento (null si aún no está migrado).
export async function seasonOfDocument(db, document) {
  if (!document?.seasonId || !ObjectId.isValid(document.seasonId)) return null;
  return db.collection('seasons').findOne({ _id: new ObjectId(document.seasonId) });
}

// Responde el error: 409 si la temporada está cerrada, 500 en cualquier otro caso.
export function handleError(res, error, message) {
  if (error?.status) {
    return res.status(error.status).json({ error: error.message });
  }
  console.error(message, error);
  return res.status(500).json({ error: 'Error interno del servidor' });
}
