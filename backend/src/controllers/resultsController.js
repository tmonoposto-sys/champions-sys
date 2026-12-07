import { getDB } from '../config/database.js';
import { ObjectId } from 'mongodb';
import { mergeTeamSnapshot } from '../../../shared/scoring.js';
import { parseSector, lapFromSectors } from '../../../shared/sectors.js';
import { resolveSeason, assertWritable, seasonIdOf, seasonOfDocument, handleError, seasonFilter } from '../lib/seasons.js';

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

// La carrera define la temporada de su resultado. Sin carrera válida no se guarda nada.
async function raceOf(db, raceId) {
  if (!ObjectId.isValid(raceId)) return null;
  return db.collection('races').findOne({ _id: new ObjectId(raceId) });
}

export const listResults = async (req, res) => {
  try {
    const { code, seasonId } = req.body;

    if (!code) {
      return res.status(400).json({ error: 'Código es requerido' });
    }

    const db = getDB();
    const championshipCode = code.toUpperCase();
    const season = await resolveSeason(db, championshipCode, seasonId);
    if (!season && seasonId) {
      return res.json([]);
    }

    const results = await db.collection('results')
      .find(seasonFilter(championshipCode, season))
      .toArray();

    res.json(results);
  } catch (error) {
    handleError(res, error, 'Error listando resultados:');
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
    handleError(res, error, 'Error obteniendo resultado:');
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
    const race = await raceOf(db, raceId);
    if (!race) {
      return res.status(404).json({ error: 'Carrera no encontrada' });
    }
    assertWritable(await seasonOfDocument(db, race));

    // Sectores: formato 00.000. Con los tres, la vuelta se calcula aquí y no se acepta otra.
    const badSector = qualifying.some((q) => ['s1', 's2', 's3'].some((key) => q[key] && parseSector(q[key]) === null));
    if (badSector) {
      return res.status(400).json({ error: 'Los sectores van en formato 00.000 (ej. 28.412)', field: 'sectors' });
    }
    const withLaps = qualifying.map((q) => (q.s1 && q.s2 && q.s3 ? { ...q, time: lapFromSectors(q.s1, q.s2, q.s3) } : q));

    const teamByDriver = await buildTeamSnapshot(db, championshipCode, raceId, withLaps.map((q) => q.driverId));
    await db.collection('results').updateOne(
      { championshipCode, raceId },
      {
        $set: {
          championshipCode,
          seasonId: race.seasonId,
          raceId,
          qualifying: withLaps,
          teamByDriver,
          updatedAt: new Date()
        }
      },
      { upsert: true }
    );

    res.json({ success: true });
  } catch (error) {
    handleError(res, error, 'Error guardando clasificación:');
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
    const raceDoc = await raceOf(db, raceId);
    if (!raceDoc) {
      return res.status(404).json({ error: 'Carrera no encontrada' });
    }
    assertWritable(await seasonOfDocument(db, raceDoc));

    const entries = Array.isArray(raceEntries) ? raceEntries : [];
    const participants = [...race, ...entries.map((entry) => entry.driverId)].filter(Boolean);
    const teamByDriver = await buildTeamSnapshot(db, championshipCode, raceId, participants);
    await db.collection('results').updateOne(
      { championshipCode, raceId },
      {
        $set: {
          championshipCode,
          seasonId: raceDoc.seasonId,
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
    handleError(res, error, 'Error guardando resultado de carrera:');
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
    assertWritable(await seasonOfDocument(db, existing));

    await db.collection('results').updateOne(
      { championshipCode, raceId },
      { $set: { teamByDriver: { ...(existing.teamByDriver || {}), ...teamByDriver }, updatedAt: new Date() } }
    );

    res.json({ success: true });
  } catch (error) {
    handleError(res, error, 'Error corrigiendo escuderías de la carrera:');
  }
};
