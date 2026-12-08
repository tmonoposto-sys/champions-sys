import { getDB } from '../config/database.js';
import { ObjectId } from 'mongodb';
import { ensureFirstSeason, seasonIdOf, handleError } from '../lib/seasons.js';
import { checkNumber, normalizePlateColor, teamSlot, MAX_TITULARES } from '../../../shared/registration.js';

const MAX_NAME = 40;

// Un envío a la vez por campeonato: evita que dos inscripciones simultáneas tomen el mismo número.
// Vale para una sola instancia del servidor; con varias haría falta un índice único en la base.
const queues = new Map();
function withLock(key, task) {
  const previous = queues.get(key) ?? Promise.resolve();
  const next = previous.catch(() => {}).then(task);
  queues.set(key, next.finally(() => {
    if (queues.get(key) === next) queues.delete(key);
  }));
  return next;
}

// Cuántos pilotos de la escudería hay con ese estado.
const countInTeam = (drivers, teamId, estado) =>
  drivers.filter((driver) => driver.teamId === teamId && driver.estado === estado).length;

async function activeSeasonWithData(db, championshipCode) {
  const season = await ensureFirstSeason(db, championshipCode);
  if (!season) return null;
  const seasonId = seasonIdOf(season);
  const [teams, drivers] = await Promise.all([
    db.collection('teams').find({ championshipCode, seasonId }).toArray(),
    db.collection('drivers').find({ championshipCode, seasonId, estado: { $ne: 'Expiloto' } }).toArray(),
  ]);
  const previousChampion = await db.collection('seasons').findOne(
    { championshipCode, status: 'closed', number: { $lt: season.number } },
    { sort: { number: -1 } }
  );
  return { season, seasonId, teams, drivers, championName: previousChampion?.champion?.name ?? null };
}

// Lo que necesita el formulario público: escuderías con sus cupos y números ocupados.
export const registrationInfo = async (req, res) => {
  try {
    const { code } = req.body;
    if (!code) {
      return res.status(400).json({ error: 'Código es requerido' });
    }

    const db = getDB();
    const championshipCode = code.toUpperCase();
    const championship = await db.collection('championships').findOne({ code: championshipCode });
    if (!championship) {
      return res.status(404).json({ error: 'Campeonato no encontrado' });
    }

    const data = await activeSeasonWithData(db, championshipCode);
    if (!data) {
      return res.json({ championshipName: championship.name, seasonName: '', open: false, teams: [], taken: [], championName: null, maxTitulares: MAX_TITULARES });
    }
    const { season, teams, drivers, championName } = data;
    res.json({
      championshipName: championship.name,
      seasonName: season.name,
      open: Boolean(season.registrationOpen),
      teams: teams.map((team) => ({
        id: team._id.toString(),
        name: team.name,
        color: team.color,
        titulares: countInTeam(drivers, team._id.toString(), 'Titular'),
        reservas: countInTeam(drivers, team._id.toString(), 'Reserva'),
      })),
      taken: drivers.map((driver) => ({ number: driver.number, name: driver.name })),
      championName,
      maxTitulares: MAX_TITULARES,
    });
  } catch (error) {
    handleError(res, error, 'Error cargando inscripción:');
  }
};

// Alta de un piloto desde el enlace público. Entra directo; si la escudería ya tiene 2 titulares, como Reserva.
export const submitRegistration = (req, res) => {
  const { code, name, teamId, number, color } = req.body;
  const championshipCode = String(code || '').toUpperCase();
  if (!championshipCode) {
    return res.status(400).json({ error: 'Código es requerido' });
  }

  return withLock(championshipCode, async () => {
    try {
      const db = getDB();
      const championship = await db.collection('championships').findOne({ code: championshipCode });
      if (!championship) {
        return res.status(404).json({ error: 'Campeonato no encontrado' });
      }

      const data = await activeSeasonWithData(db, championshipCode);
      if (!data?.season.registrationOpen) {
        return res.status(403).json({ error: 'Las inscripciones están cerradas' });
      }
      const { season, seasonId, teams, drivers, championName } = data;

      const cleanName = String(name || '').trim();
      if (!cleanName || cleanName.length > MAX_NAME) {
        return res.status(400).json({ error: `El nombre debe tener entre 1 y ${MAX_NAME} caracteres`, field: 'name' });
      }
      const nameTaken = drivers.some((driver) => driver.name.trim().toLowerCase() === cleanName.toLowerCase());
      if (nameTaken) {
        return res.status(409).json({ error: 'Ya hay un piloto con ese nombre en esta temporada', field: 'name' });
      }

      const team = teams.find((item) => item._id.toString() === teamId);
      if (!team) {
        return res.status(400).json({ error: 'Elige una escudería de la lista', field: 'team' });
      }
      // Dos titulares y un reserva como máximo
      const estado = teamSlot(countInTeam(drivers, teamId, 'Titular'), countInTeam(drivers, teamId, 'Reserva'));
      if (!estado) {
        return res.status(409).json({ error: 'Esa escudería ya está completa. Elige otra.', field: 'team' });
      }

      const plateColor = normalizePlateColor(color);
      if (!plateColor) {
        return res.status(400).json({ error: 'Elige un color para tu placa', field: 'color' });
      }

      const numberCheck = checkNumber(Number(number), {
        taken: drivers.map((driver) => ({ number: driver.number, name: driver.name })),
        championName,
        seasonName: season.name,
        allowOne: false,
      });
      if (!numberCheck.ok) {
        return res.status(409).json({ error: numberCheck.message, field: 'number' });
      }

      const _id = new ObjectId();
      await db.collection('drivers').insertOne({
        _id,
        championshipCode,
        seasonId,
        personId: _id.toString(),
        name: cleanName,
        teamId,
        number: Number(number),
        estado,
        color: plateColor,
        createdAt: new Date(),
        source: 'registration',
      });

      return res.json({ success: true, id: _id.toString(), estado });
    } catch (error) {
      return handleError(res, error, 'Error registrando piloto:');
    }
  });
};
