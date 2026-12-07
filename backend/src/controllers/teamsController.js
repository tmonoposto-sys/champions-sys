import { getDB } from '../config/database.js';
import { ObjectId } from 'mongodb';
import { resolveSeason, assertWritable, ensureFirstSeason, seasonIdOf, seasonOfDocument, handleError, seasonFilter } from '../lib/seasons.js';

export const listTeams = async (req, res) => {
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

    const teams = await db.collection('teams')
      .find(seasonFilter(championshipCode, season))
      .toArray();

    res.json(teams);
  } catch (error) {
    handleError(res, error, 'Error listando equipos:');
  }
};

export const createTeam = async (req, res) => {
  try {
    const { code, name, color } = req.body;

    if (!code || !name || !color) {
      return res.status(400).json({ error: 'Código, nombre y color son requeridos' });
    }

    const db = getDB();
    const championshipCode = code.toUpperCase();
    const season = await ensureFirstSeason(db, championshipCode);
    assertWritable(season);

    const _id = new ObjectId();
    await db.collection('teams').insertOne({
      _id,
      championshipCode,
      seasonId: seasonIdOf(season),
      franchiseId: _id.toString(),
      name,
      color,
      createdAt: new Date(),
    });

    res.json({ success: true, id: _id.toString() });
  } catch (error) {
    handleError(res, error, 'Error creando equipo:');
  }
};

export const updateTeam = async (req, res) => {
  try {
    const { id, name, color } = req.body;

    if (!id || !name || !color) {
      return res.status(400).json({ error: 'ID, nombre y color son requeridos' });
    }

    const db = getDB();
    const team = await db.collection('teams').findOne({ _id: new ObjectId(id) });
    if (!team) {
      return res.status(404).json({ error: 'Escudería no encontrada' });
    }
    assertWritable(await seasonOfDocument(db, team));

    await db.collection('teams').updateOne(
      { _id: team._id },
      { $set: { name, color, updatedAt: new Date() } }
    );

    res.json({ success: true });
  } catch (error) {
    handleError(res, error, 'Error actualizando equipo:');
  }
};

export const deleteTeam = async (req, res) => {
  try {
    const { id } = req.body;

    if (!id) {
      return res.status(400).json({ error: 'ID es requerido' });
    }

    const db = getDB();
    const team = await db.collection('teams').findOne({ _id: new ObjectId(id) });
    if (team) {
      assertWritable(await seasonOfDocument(db, team));
      await db.collection('teams').deleteOne({ _id: team._id });
    }

    res.json({ success: true });
  } catch (error) {
    handleError(res, error, 'Error eliminando equipo:');
  }
};
