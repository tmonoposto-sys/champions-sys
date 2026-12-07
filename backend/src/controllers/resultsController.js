import { getDB } from '../config/database.js';
import { ObjectId } from 'mongodb';
import { mergeTeamSnapshot } from '../../../shared/scoring.js';

// Escudería de cada piloto en esta carrera. Los _id de la base son ObjectId; la lógica compartida usa texto.
async function buildTeamSnapshot(db, championshipCode, raceId, participantIds) {
  const existing = await db.collection('results').findOne({ championshipCode, raceId });
  const drivers = await db.collection('drivers').find({ championshipCode }).toArray();
  const plainDrivers = drivers.map((driver) => ({
    _id: driver._id.toString(),
    teamId: driver.teamId,
  }));
  return mergeTeamSnapshot(existing?.teamByDriver, participantIds, plainDrivers);
}

export const listResults = async (req, res) => {
  try {
    const { code } = req.body;

    if (!code) {
      return res.status(400).json({ error: 'Código es requerido' });
    }

    const db = getDB();
    const results = await db.collection('results')
      .find({ championshipCode: code.toUpperCase() })
      .toArray();

    res.json(results);
  } catch (error) {
    console.error('Error listando resultados:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

export const getRaceResult = async (req, res) => {
  try {
    const { code, raceId } = req.body;

    if (!code || !raceId) {
      return res.status(400).json({ error: 'Código y raceId son requeridos' });
    }

    const db = getDB();
    const result = await db.collection('results').findOne({ 
      championshipCode: code.toUpperCase(),
      raceId 
    });

    res.json(result || { 
      championshipCode: code.toUpperCase(),
      raceId,
      qualifying: [], 
      race: [], 
      raceEntries: [],
      fastestLap: null 
    });
  } catch (error) {
    console.error('Error obteniendo resultado:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

export const saveQualifyingResult = async (req, res) => {
  try {
    const { code, raceId, qualifying } = req.body;

    if (!code || !raceId || !qualifying) {
      return res.status(400).json({ error: 'Código, raceId y qualifying son requeridos' });
    }

    const db = getDB();
    const championshipCode = code.toUpperCase();
    const teamByDriver = await buildTeamSnapshot(db, championshipCode, raceId, qualifying.map((q) => q.driverId));
    await db.collection('results').updateOne(
      { championshipCode, raceId },
      {
        $set: {
          championshipCode,
          raceId,
          qualifying,
          teamByDriver,
          updatedAt: new Date()
        }
      },
      { upsert: true }
    );

    res.json({ success: true });
  } catch (error) {
    console.error('Error guardando clasificación:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

export const saveRaceResult = async (req, res) => {
  try {
    const { code, raceId, race, fastestLap, raceEntries } = req.body;

    if (!code || !raceId || !race) {
      return res.status(400).json({ error: 'Código, raceId y race son requeridos' });
    }

    const db = getDB();
    const championshipCode = code.toUpperCase();
    const entries = Array.isArray(raceEntries) ? raceEntries : [];
    const participants = [...race, ...entries.map((entry) => entry.driverId)].filter(Boolean);
    const teamByDriver = await buildTeamSnapshot(db, championshipCode, raceId, participants);
    await db.collection('results').updateOne(
      { championshipCode, raceId },
      {
        $set: {
          championshipCode,
          raceId,
          race,
          raceEntries: entries,
          fastestLap: fastestLap || null,
          teamByDriver,
          updatedAt: new Date()
        }
      },
      { upsert: true }
    );

    res.json({ success: true });
  } catch (error) {
    console.error('Error guardando resultado de carrera:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};

// Corrige la escudería guardada de un piloto en una carrera (no cambia la del piloto ni sus otras carreras).
export const setResultTeams = async (req, res) => {
  try {
    const { code, username, raceId, teamByDriver } = req.body;

    if (!code || !username || !raceId || !teamByDriver || typeof teamByDriver !== 'object') {
      return res.status(400).json({ error: 'Código, usuario, raceId y teamByDriver son requeridos' });
    }

    const db = getDB();
    const championshipCode = code.toUpperCase();
    const championship = await db.collection('championships').findOne({ code: championshipCode });
    if (!championship) {
      return res.status(404).json({ error: 'Campeonato no encontrado' });
    }
    if (championship.adminUsername !== username) {
      return res.status(401).json({ error: 'Usuario no autorizado' });
    }

    const teamIds = Object.values(teamByDriver);
    const validTeams = await db.collection('teams').find({
      championshipCode,
      _id: { $in: teamIds.filter((id) => ObjectId.isValid(id)).map((id) => new ObjectId(id)) },
    }).toArray();
    if (validTeams.length !== new Set(teamIds).size) {
      return res.status(400).json({ error: 'Alguna escudería no pertenece a este campeonato' });
    }

    const existing = await db.collection('results').findOne({ championshipCode, raceId });
    if (!existing) {
      return res.status(404).json({ error: 'Esta carrera todavía no tiene resultados' });
    }

    await db.collection('results').updateOne(
      { championshipCode, raceId },
      { $set: { teamByDriver: { ...(existing.teamByDriver || {}), ...teamByDriver }, updatedAt: new Date() } }
    );

    res.json({ success: true });
  } catch (error) {
    console.error('Error corrigiendo escuderías de la carrera:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
};
