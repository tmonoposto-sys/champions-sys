import { getDB } from '../config/database.js';
import { ObjectId } from 'mongodb';
import { buildStandings, isTiedForFirst, isRaceCompleted } from '../../../shared/scoring.js';
import { validateFixedSetup, validateMaxSetup } from '../../../shared/setup.js';
import { seasonIdOf, handleError, ensureFirstSeason } from '../lib/seasons.js';

// Datos de una temporada con los ids como texto (así llegan a la lógica compartida).
async function loadSeasonData(db, championshipCode, seasonId) {
  const [teams, drivers, races, results] = await Promise.all([
    db.collection('teams').find({ championshipCode, seasonId }).toArray(),
    db.collection('drivers').find({ championshipCode, seasonId }).toArray(),
    db.collection('races').find({ championshipCode, seasonId }).toArray(),
    db.collection('results').find({ championshipCode, seasonId }).toArray(),
  ]);
  return {
    teams: teams.map((team) => ({ ...team, _id: team._id.toString() })),
    drivers: drivers.map((driver) => ({ ...driver, _id: driver._id.toString() })),
    races: races.map((race) => ({ ...race, _id: race._id.toString() })),
    results,
  };
}

async function authorize(db, code, username) {
  const championship = await db.collection('championships').findOne({ code });
  if (!championship) return { status: 404, error: 'Campeonato no encontrado' };
  if (championship.adminUsername !== username) return { status: 401, error: 'Usuario no autorizado' };
  return null;
}

const sendFailure = (res, failure) => res.status(failure.status).json({ error: failure.error });

export const listSeasons = async (req, res) => {
  try {
    const { code } = req.body;
    if (!code) {
      return res.status(400).json({ error: 'Código es requerido' });
    }

    const db = getDB();
    const seasons = await db.collection('seasons')
      .find({ championshipCode: code.toUpperCase() })
      .sort({ number: -1 })
      .toArray();

    res.json(seasons.map((season) => ({
      id: seasonIdOf(season),
      number: season.number,
      name: season.name,
      status: season.status,
      registrationOpen: Boolean(season.registrationOpen),
      champion: season.champion ?? null,
      constructorChampion: season.constructorChampion ?? null,
      closedAt: season.closedAt ?? null,
      fixedSetup: season.fixedSetup ?? {},
      maxSetup: season.maxSetup ?? {},
    })));
  } catch (error) {
    handleError(res, error, 'Error listando temporadas:');
  }
};

// Cierra la temporada en curso: guarda campeones y la clasificación final, y la congela.
export const closeSeason = async (req, res) => {
  try {
    const { code, username, championDriverId } = req.body;
    if (!code || !username) {
      return res.status(400).json({ error: 'Código y usuario son requeridos' });
    }

    const db = getDB();
    const championshipCode = code.toUpperCase();
    const failure = await authorize(db, championshipCode, username);
    if (failure) return sendFailure(res, failure);

    const season = await db.collection('seasons').findOne({ championshipCode, status: 'active' });
    if (!season) {
      return res.status(409).json({ error: 'No hay una temporada en curso' });
    }

    const data = await loadSeasonData(db, championshipCode, seasonIdOf(season));
    const completedRaceIds = new Set(data.results.filter((r) => isRaceCompleted(r)).map((r) => r.raceId));
    const completed = data.races.filter((race) => !race.isPreseason && completedRaceIds.has(race._id));
    if (completed.length === 0) {
      return res.status(409).json({ error: 'Termina al menos una carrera antes de cerrar la temporada' });
    }

    const standings = buildStandings(data.teams, data.drivers, data.races, data.results);
    const [first] = standings.drivers;
    if (!first) {
      return res.status(409).json({ error: 'La temporada no tiene pilotos' });
    }

    const tied = standings.drivers.filter((row) =>
      row.points === first.points && row.wins === first.wins && row.second === first.second && row.third === first.third
    );
    let champion = first;
    if (isTiedForFirst(standings.drivers)) {
      if (!championDriverId) {
        return res.status(409).json({
          error: 'Hay empate en el primer puesto: elige al campeón',
          tiedDriverIds: tied.map((row) => row.driverId),
        });
      }
      champion = tied.find((row) => row.driverId === championDriverId);
      if (!champion) {
        return res.status(400).json({ error: 'El campeón elegido no está empatado en el primer puesto' });
      }
    }

    const constructorChampion = standings.constructors[0] ?? null;
    const championRecord = {
      driverId: champion.driverId,
      personId: champion.personId,
      name: champion.name,
      number: champion.number,
      teamName: champion.teamName,
      points: champion.points,
      wins: champion.wins,
    };
    const constructorRecord = constructorChampion
      ? { teamId: constructorChampion.teamId, name: constructorChampion.name, points: constructorChampion.points, wins: constructorChampion.wins }
      : null;

    await db.collection('seasons').updateOne(
      { _id: season._id },
      {
        $set: {
          status: 'closed',
          registrationOpen: false,
          closedAt: new Date(),
          champion: championRecord,
          constructorChampion: constructorRecord,
          finalStandings: standings,
        },
      }
    );

    res.json({ success: true, champion: championRecord, constructorChampion: constructorRecord });
  } catch (error) {
    handleError(res, error, 'Error cerrando temporada:');
  }
};

// Reabre la última temporada cerrada, solo si no hay otra posterior ni una en curso.
export const reopenSeason = async (req, res) => {
  try {
    const { code, username, seasonId } = req.body;
    if (!code || !username || !seasonId || !ObjectId.isValid(seasonId)) {
      return res.status(400).json({ error: 'Código, usuario y temporada son requeridos' });
    }

    const db = getDB();
    const championshipCode = code.toUpperCase();
    const failure = await authorize(db, championshipCode, username);
    if (failure) return sendFailure(res, failure);

    const season = await db.collection('seasons').findOne({ _id: new ObjectId(seasonId), championshipCode });
    if (!season || season.status !== 'closed') {
      return res.status(409).json({ error: 'Solo se puede reabrir una temporada cerrada' });
    }
    const newer = await db.collection('seasons').findOne({ championshipCode, number: { $gt: season.number } });
    const active = await db.collection('seasons').findOne({ championshipCode, status: 'active' });
    if (newer || active) {
      return res.status(409).json({ error: 'Ya existe una temporada posterior o en curso' });
    }

    await db.collection('seasons').updateOne({ _id: season._id }, { $set: { status: 'active', closedAt: null } });
    res.json({ success: true });
  } catch (error) {
    handleError(res, error, 'Error reabriendo temporada:');
  }
};

// Crea la siguiente temporada con las escuderías y pilotos que continúan.
export const createSeason = async (req, res) => {
  try {
    const { code, username, teamIds = [], driverIds = [], championUsesNumberOne = false } = req.body;
    if (!code || !username) {
      return res.status(400).json({ error: 'Código y usuario son requeridos' });
    }

    const db = getDB();
    const championshipCode = code.toUpperCase();
    const failure = await authorize(db, championshipCode, username);
    if (failure) return sendFailure(res, failure);

    const active = await db.collection('seasons').findOne({ championshipCode, status: 'active' });
    if (active) {
      return res.status(409).json({ error: 'Cierra la temporada en curso antes de crear otra' });
    }

    const previous = await db.collection('seasons').findOne({ championshipCode }, { sort: { number: -1 } });
    if (!previous) {
      await ensureFirstSeason(db, championshipCode);
      return res.status(409).json({ error: 'Todavía no hay una temporada cerrada para continuar' });
    }

    const previousId = seasonIdOf(previous);
    const previousTeams = await db.collection('teams').find({ championshipCode, seasonId: previousId }).toArray();
    const previousDrivers = await db.collection('drivers').find({ championshipCode, seasonId: previousId }).toArray();

    const teamSet = new Set(teamIds);
    const selectedDrivers = previousDrivers.filter((driver) => driverIds.includes(driver._id.toString()));
    if (selectedDrivers.some((driver) => !teamSet.has(driver.teamId))) {
      return res.status(400).json({ error: 'Un piloto seleccionado pertenece a una escudería que no continúa' });
    }

    const championPersonId = previous.champion?.personId;

    // Números de la temporada nueva, calculados antes de escribir nada.
    // El 1 solo lo toma el campeón si lo pidió; quien lo tuvo y ya no es campeón vuelve a su número base.
    const usedNumbers = new Set();
    const assignments = new Map();
    for (const driver of selectedDrivers) {
      const personId = driver.personId ?? driver._id.toString();
      const keepsNumberOne = Boolean(championUsesNumberOne && championPersonId && personId === championPersonId);
      const baseNumber = driver.originalNumber ?? driver.number;
      let number = keepsNumberOne ? 1 : (driver.number === 1 ? baseNumber : driver.number);
      if (!keepsNumberOne && (!Number.isInteger(number) || number < 2 || number > 99 || usedNumbers.has(number))) {
        number = null;
        for (let candidate = 2; candidate <= 99; candidate++) {
          if (!usedNumbers.has(candidate)) {
            number = candidate;
            break;
          }
        }
        if (number === null) {
          return res.status(409).json({ error: 'No hay números libres para los pilotos que continúan' });
        }
      }
      usedNumbers.add(number);
      assignments.set(driver._id.toString(), { number, baseNumber, personId });
    }
    const newSeasonId = new ObjectId();
    const number = previous.number + 1;
    const newSeasonIdText = newSeasonId.toString();

    await db.collection('seasons').insertOne({
      _id: newSeasonId,
      championshipCode,
      number,
      name: `Temporada ${number}`,
      status: 'active',
      registrationOpen: false,
      champion: null,
      constructorChampion: null,
      finalStandings: null,
      createdAt: new Date(),
    });

    const teamMap = new Map();
    for (const team of previousTeams.filter((t) => teamSet.has(t._id.toString()))) {
      const _id = new ObjectId();
      teamMap.set(team._id.toString(), _id.toString());
      await db.collection('teams').insertOne({
        _id,
        championshipCode,
        seasonId: newSeasonIdText,
        franchiseId: team.franchiseId ?? team._id.toString(),
        name: team.name,
        color: team.color,
        createdAt: new Date(),
      });
    }

    for (const driver of selectedDrivers) {
      const assignment = assignments.get(driver._id.toString());
      await db.collection('drivers').insertOne({
        championshipCode,
        seasonId: newSeasonIdText,
        personId: assignment.personId,
        name: driver.name,
        teamId: teamMap.get(driver.teamId),
        number: assignment.number,
        originalNumber: assignment.baseNumber,
        previousNumber: driver.number,
        estado: driver.estado,
        color: driver.color ?? null,
        createdAt: new Date(),
      });
    }

    res.json({ success: true, id: newSeasonIdText, number });
  } catch (error) {
    handleError(res, error, 'Error creando temporada:');
  }
};

// Abre o cierra las inscripciones públicas de la temporada en curso.
export const setRegistration = async (req, res) => {
  try {
    const { code, username, open } = req.body;
    if (!code || !username || typeof open !== 'boolean') {
      return res.status(400).json({ error: 'Código, usuario y open (booleano) son requeridos' });
    }

    const db = getDB();
    const championshipCode = code.toUpperCase();
    const failure = await authorize(db, championshipCode, username);
    if (failure) return sendFailure(res, failure);

    const season = await db.collection('seasons').findOne({ championshipCode, status: 'active' });
    if (!season) {
      return res.status(409).json({ error: 'No hay una temporada en curso' });
    }

    await db.collection('seasons').updateOne({ _id: season._id }, { $set: { registrationOpen: open } });
    res.json({ success: true, registrationOpen: open });
  } catch (error) {
    handleError(res, error, 'Error cambiando inscripciones:');
  }
};

// Guarda los ajustes de coche que el torneo fija para todos los pilotos de la temporada en curso,
// y, si se envían, los máximos permitidos. Sin maxSetup en el cuerpo, el máximo guardado no cambia.
export const setFixedSetup = async (req, res) => {
  try {
    const { code, username, fixedSetup, maxSetup } = req.body;
    if (!code || !username) {
      return res.status(400).json({ error: 'Código y usuario son requeridos' });
    }

    const checked = validateFixedSetup(fixedSetup);
    if (!checked.ok) {
      return res.status(400).json({ error: checked.error });
    }

    const checkedMax = maxSetup === undefined ? null : validateMaxSetup(maxSetup, checked.value);
    if (checkedMax && !checkedMax.ok) {
      return res.status(400).json({ error: checkedMax.error });
    }

    const db = getDB();
    const championshipCode = code.toUpperCase();
    const failure = await authorize(db, championshipCode, username);
    if (failure) return sendFailure(res, failure);

    const season = await db.collection('seasons').findOne({ championshipCode, status: 'active' });
    if (!season) {
      return res.status(409).json({ error: 'No hay una temporada en curso' });
    }

    const $set = { fixedSetup: checked.value };
    if (checkedMax) $set.maxSetup = checkedMax.value;
    await db.collection('seasons').updateOne({ _id: season._id }, { $set });
    if (!checkedMax) return res.json({ success: true, fixedSetup: checked.value });
    res.json({ success: true, fixedSetup: checked.value, maxSetup: checkedMax.value });
  } catch (error) {
    handleError(res, error, 'Error guardando ajustes fijos:');
  }
};
