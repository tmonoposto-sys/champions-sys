import { getDB } from '../config/database.js';
import { ObjectId } from 'mongodb';
import { normalizeRaceDates } from '../../../shared/dates.js';
import { resolveSeason, assertWritable, ensureFirstSeason, seasonIdOf, seasonOfDocument, handleError, seasonFilter } from '../lib/seasons.js';

export const listRaces = async (req, res) => {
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

    const races = await db.collection('races')
      .find(seasonFilter(championshipCode, season))
      .sort({ order: 1 })
      .toArray();

    res.json(races);
  } catch (error) {
    handleError(res, error, 'Error listando carreras:');
  }
};

// El orden del calendario es único dentro de cada temporada.
async function normalizeOrders(db, championshipCode, seasonId) {
  const races = await db.collection('races')
    .find({ championshipCode, seasonId })
    .sort({ order: 1 })
    .toArray();

  const ops = races.map((race, i) => ({
    updateOne: {
      filter: { _id: race._id },
      update: { $set: { order: i + 1 } },
    },
  }));

  if (ops.length > 0) {
    await db.collection('races').bulkWrite(ops);
  }
}

export const createRace = async (req, res) => {
  try {
    const { code, circuitId, order, isSprint, isRain, isDoublePoints, isPreseason, startDate, endDate } = req.body;

    if (!code || !circuitId || order === undefined) {
      return res.status(400).json({ error: 'Código, circuitId y orden son requeridos' });
    }

    const championshipCode = code.toUpperCase();
    const db = getDB();
    const season = await ensureFirstSeason(db, championshipCode);
    assertWritable(season);
    const seasonId = seasonIdOf(season);

    await db.collection('races').updateMany(
      { championshipCode, seasonId, order: { $gte: order } },
      { $inc: { order: 1 } }
    );

    const result = await db.collection('races').insertOne({
      championshipCode,
      seasonId,
      circuitId,
      order,
      isPreseason: Boolean(isPreseason),
      isSprint: !isPreseason && Boolean(isSprint),
      isRain: isRain || false,
      isDoublePoints: !isPreseason && Boolean(isDoublePoints),
      ...normalizeRaceDates(startDate, endDate),
      createdAt: new Date(),
    });

    await normalizeOrders(db, championshipCode, seasonId);

    res.json({ success: true, id: result.insertedId.toString() });
  } catch (error) {
    handleError(res, error, 'Error creando carrera:');
  }
};

export const updateRace = async (req, res) => {
  try {
    const { id, circuitId, order, isSprint, isRain, isDoublePoints, isPreseason, startDate, endDate } = req.body;

    if (!id || !circuitId || order === undefined) {
      return res.status(400).json({ error: 'ID, circuitId y orden son requeridos' });
    }

    const db = getDB();
    const existing = await db.collection('races').findOne({ _id: new ObjectId(id) });
    if (!existing) {
      return res.status(404).json({ error: 'Carrera no encontrada' });
    }
    assertWritable(await seasonOfDocument(db, existing));

    const preseason = Boolean(isPreseason ?? existing.isPreseason);
    const oldOrder = existing.order;
    const championshipCode = existing.championshipCode;
    const seasonId = existing.seasonId;

    if (oldOrder !== order) {
      if (order > oldOrder) {
        await db.collection('races').updateMany(
          { championshipCode, seasonId, _id: { $ne: new ObjectId(id) }, order: { $gt: oldOrder, $lte: order } },
          { $inc: { order: -1 } }
        );
      } else {
        await db.collection('races').updateMany(
          { championshipCode, seasonId, _id: { $ne: new ObjectId(id) }, order: { $gte: order, $lt: oldOrder } },
          { $inc: { order: 1 } }
        );
      }
    }

    await db.collection('races').updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          circuitId,
          order,
          isPreseason: preseason,
          isSprint: !preseason && Boolean(isSprint),
          isRain,
          isDoublePoints: !preseason && Boolean(isDoublePoints),
          // Si no se envían, las fechas se conservan
          ...(startDate === undefined ? {} : normalizeRaceDates(startDate, endDate)),
          updatedAt: new Date(),
        },
      }
    );

    await normalizeOrders(db, championshipCode, seasonId);

    res.json({ success: true });
  } catch (error) {
    handleError(res, error, 'Error actualizando carrera:');
  }
};

export const deleteRace = async (req, res) => {
  try {
    const { id } = req.body;

    if (!id) {
      return res.status(400).json({ error: 'ID es requerido' });
    }

    const db = getDB();
    const existing = await db.collection('races').findOne({ _id: new ObjectId(id) });
    if (existing) {
      assertWritable(await seasonOfDocument(db, existing));
    }
    await db.collection('races').deleteOne({ _id: new ObjectId(id) });

    if (existing) {
      await normalizeOrders(db, existing.championshipCode, existing.seasonId);
    }

    res.json({ success: true });
  } catch (error) {
    handleError(res, error, 'Error eliminando carrera:');
  }
};
