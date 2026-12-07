import { getDB } from '../config/database.js';
import { ObjectId } from 'mongodb';
import { resolveSeason, assertWritable, ensureFirstSeason, seasonIdOf, seasonOfDocument, handleError } from '../lib/seasons.js';

export const listDrivers = async (req, res) => {
  try {
    const { code, seasonId } = req.body;

    if (!code) {
      return res.status(400).json({ error: 'Código es requerido' });
    }

    const db = getDB();
    const championshipCode = code.toUpperCase();
    const season = await resolveSeason(db, championshipCode, seasonId);
    if (!season) {
      return res.json([]);
    }

    const drivers = await db.collection('drivers')
      .find({ championshipCode, seasonId: seasonIdOf(season) })
      .toArray();

    res.json(drivers);
  } catch (error) {
    handleError(res, error, 'Error listando pilotos:');
  }
};

export const createDriver = async (req, res) => {
  try {
    const { code, name, teamId, number, estado } = req.body;

    if (!code || !name || !teamId || number === undefined) {
      return res.status(400).json({ error: 'Código, nombre, teamId y número son requeridos' });
    }

    const db = getDB();
    const championshipCode = code.toUpperCase();
    const season = await ensureFirstSeason(db, championshipCode);
    assertWritable(season);

    const _id = new ObjectId();
    await db.collection('drivers').insertOne({
      _id,
      championshipCode,
      seasonId: seasonIdOf(season),
      personId: _id.toString(),
      name,
      teamId,
      number,
      estado: estado || 'Titular',
      createdAt: new Date(),
    });

    res.json({ success: true, id: _id.toString() });
  } catch (error) {
    handleError(res, error, 'Error creando piloto:');
  }
};

export const updateDriver = async (req, res) => {
  try {
    const { id, name, teamId, number, estado } = req.body;

    if (!id || !name || !teamId || number === undefined || !estado) {
      return res.status(400).json({ error: 'Todos los campos son requeridos' });
    }

    const db = getDB();
    const driver = await db.collection('drivers').findOne({ _id: new ObjectId(id) });
    if (!driver) {
      return res.status(404).json({ error: 'Piloto no encontrado' });
    }
    assertWritable(await seasonOfDocument(db, driver));

    await db.collection('drivers').updateOne(
      { _id: driver._id },
      { $set: { name, teamId, number, estado, updatedAt: new Date() } }
    );

    res.json({ success: true });
  } catch (error) {
    handleError(res, error, 'Error actualizando piloto:');
  }
};

export const deleteDriver = async (req, res) => {
  try {
    const { id } = req.body;

    if (!id) {
      return res.status(400).json({ error: 'ID es requerido' });
    }

    const db = getDB();
    const driver = await db.collection('drivers').findOne({ _id: new ObjectId(id) });
    if (driver) {
      assertWritable(await seasonOfDocument(db, driver));
      await db.collection('drivers').deleteOne({ _id: driver._id });
    }

    res.json({ success: true });
  } catch (error) {
    handleError(res, error, 'Error eliminando piloto:');
  }
};
