import { getDB } from '../config/database.js';
import { ObjectId } from 'mongodb';
import { resolveSeason, assertWritable, ensureFirstSeason, seasonIdOf, seasonOfDocument, handleError, seasonFilter } from '../lib/seasons.js';
import { checkNumber, normalizePlateColor } from '../../../shared/registration.js';

// Números ocupados en la temporada y el campeón de la anterior (para el aviso del número 1).
// personId: si es el campeón anterior, puede conservar o recibir el 1 al editarse.
async function numberContext(db, championshipCode, season, excludeDriverId, personId = null) {
  const seasonId = seasonIdOf(season);
  const others = await db.collection('drivers').find({ championshipCode, seasonId, estado: { $ne: 'Expiloto' } }).toArray();
  const taken = others
    .filter((driver) => !excludeDriverId || driver._id.toString() !== excludeDriverId)
    .map((driver) => ({ number: driver.number, name: driver.name }));
  const previousChampion = await db.collection('seasons').findOne(
    { championshipCode, status: 'closed', number: { $lt: season.number } },
    { sort: { number: -1 } }
  );
  return {
    taken,
    championName: previousChampion?.champion?.name ?? null,
    seasonName: season.name ?? 'temporada',
    allowOne: Boolean(personId && previousChampion?.champion?.personId === personId),
  };
}

export const listDrivers = async (req, res) => {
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

    const drivers = await db.collection('drivers')
      .find(seasonFilter(championshipCode, season))
      .toArray();

    res.json(drivers);
  } catch (error) {
    handleError(res, error, 'Error listando pilotos:');
  }
};

export const createDriver = async (req, res) => {
  try {
    const { code, name, teamId, number, estado, color } = req.body;

    if (!code || !name || !teamId || number === undefined) {
      return res.status(400).json({ error: 'Código, nombre, teamId y número son requeridos' });
    }

    const db = getDB();
    const championshipCode = code.toUpperCase();
    const season = await ensureFirstSeason(db, championshipCode);
    assertWritable(season);

    const estadoFinal = estado || 'Titular';
    if (season && estadoFinal !== 'Expiloto') {
      const check = checkNumber(number, await numberContext(db, championshipCode, season, null));
      if (!check.ok) {
        return res.status(409).json({ error: check.message, field: 'number' });
      }
    }

    const _id = new ObjectId();
    await db.collection('drivers').insertOne({
      _id,
      championshipCode,
      seasonId: seasonIdOf(season),
      personId: _id.toString(),
      name,
      teamId,
      number: Number(number),
      estado: estadoFinal,
      color: normalizePlateColor(color),
      createdAt: new Date(),
    });

    res.json({ success: true, id: _id.toString() });
  } catch (error) {
    handleError(res, error, 'Error creando piloto:');
  }
};

export const updateDriver = async (req, res) => {
  try {
    const { id, name, teamId, number, estado, color } = req.body;

    if (!id || !name || !teamId || number === undefined || !estado) {
      return res.status(400).json({ error: 'Todos los campos son requeridos' });
    }

    const db = getDB();
    const driver = await db.collection('drivers').findOne({ _id: new ObjectId(id) });
    if (!driver) {
      return res.status(404).json({ error: 'Piloto no encontrado' });
    }
    const season = await seasonOfDocument(db, driver);
    assertWritable(season);

    // Solo se revisa el número si cambia: así un número antiguo fuera de regla no bloquea otras ediciones.
    if (season && Number(number) !== driver.number && estado !== 'Expiloto') {
      const check = checkNumber(number, await numberContext(db, driver.championshipCode, season, id, driver.personId));
      if (!check.ok) {
        return res.status(409).json({ error: check.message, field: 'number' });
      }
    }

    await db.collection('drivers').updateOne(
      { _id: driver._id },
      { $set: { name, teamId, number: Number(number), estado, color: normalizePlateColor(color), updatedAt: new Date() } }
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
