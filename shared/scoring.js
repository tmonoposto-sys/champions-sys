// Cálculo de puntos único: lo usan el frontend (Vite) y el backend (Node).
// Sin dependencias: solo JavaScript plano.

export const POINTS_RACE = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
export const POINTS_SPRINT = [8, 7, 6, 5, 4, 3, 2, 1];
export const FASTEST_LAP_POINTS = 1;
export const FASTEST_LAP_MAX_POSITION = 10;

const parseRaceTimeToSeconds = (value) => {
  if (!value) return null;
  const normalized = value.trim().replace(',', '.');
  if (normalized === '--:--') return null;
  if (!normalized.includes(':')) return null;

  const [minutesPart, secondsPart] = normalized.split(':');
  const minutes = Number(minutesPart);
  const seconds = Number(secondsPart);
  if (Number.isNaN(minutes) || Number.isNaN(seconds)) return null;
  return minutes * 60 + seconds;
};

// Clasificados primero (por tiempo), luego DNF/DSQ. Sin entradas de carrera usa el orden de `race`.
export const getOrderedRaceEntries = (result) => {
  if (!result) return [];

  if (result.raceEntries?.length) {
    const normalized = result.raceEntries.map((entry, index) => {
      const baseSeconds = parseRaceTimeToSeconds(entry.baseTime || '');
      const fallbackByLegacyOrder = result.race?.indexOf(entry.driverId);
      const fallbackSeconds =
        fallbackByLegacyOrder !== undefined && fallbackByLegacyOrder >= 0
          ? 100000 + fallbackByLegacyOrder
          : 100000 + index;
      const status = entry.status || 'OK';

      return {
        driverId: entry.driverId,
        baseTime: entry.baseTime || '--:--',
        status,
        finalSeconds: baseSeconds ?? fallbackSeconds,
      };
    });

    const classified = normalized
      .filter((entry) => entry.status === 'OK')
      .sort((a, b) => a.finalSeconds - b.finalSeconds);
    const nonClassified = normalized
      .filter((entry) => entry.status !== 'OK')
      .sort((a, b) => a.status.localeCompare(b.status));

    return [...classified, ...nonClassified];
  }

  return (result.race || []).map((driverId, index) => ({
    driverId,
    baseTime: '--:--',
    status: 'OK',
    finalSeconds: index,
  }));
};

export const getOrderedRaceDriverIds = (result) =>
  getOrderedRaceEntries(result).map((entry) => entry.driverId);

// Una carrera cuenta como terminada si tiene orden de llegada (no basta con la clasificación).
export const isRaceCompleted = (result) => Boolean(result?.race?.length);

export const racePointsTable = (race) => (race?.isSprint ? POINTS_SPRINT : POINTS_RACE);

// "Puntos dobles" multiplica por dos todo lo que reparte la carrera (posiciones y vuelta rápida).
export const doublePointsMultiplier = (race) => (race?.isDoublePoints ? 2 : 1);

// Las carreras de pretemporada solo sirven para registrar tiempos: no puntúan ni cuentan en indicadores.
export const isPreseason = (race) => Boolean(race?.isPreseason);
export const championshipRaces = (races = []) => races.filter((race) => !isPreseason(race));

// Pretemporada y torneo se numeran por separado, aunque compartan el orden del calendario.
export const roundNumber = (race, races = []) =>
  races.filter((item) => isPreseason(item) === isPreseason(race) && (item.order ?? 0) <= (race.order ?? 0)).length;
export const roundLabel = (race, races = []) =>
  isPreseason(race) ? `PT${roundNumber(race, races)}` : `R${String(roundNumber(race, races)).padStart(2, '0')}`;

// Puntos por carrera. Solo los clasificados (status OK) puntúan; DNF y DSQ dan 0.
// La vuelta rápida suma 1 punto si la marca un clasificado dentro del top 10.
export const scoreRace = (race, result, drivers = []) => {
  const ordered = getOrderedRaceEntries(result);
  const table = racePointsTable(race);
  const multiplier = doublePointsMultiplier(race);
  const driverById = new Map(drivers.map((driver) => [driver._id, driver]));
  const fastestLapId = result?.fastestLap || null;

  let classifiedCount = 0;
  return ordered.map((entry, index) => {
    const driver = driverById.get(entry.driverId);
    const teamId = result?.teamByDriver?.[entry.driverId] ?? driver?.teamId ?? null;
    const isClassified = !isPreseason(race) && entry.status === 'OK';
    const classifiedPosition = isClassified ? classifiedCount + 1 : null;

    const racePoints = isClassified ? (table[classifiedCount] || 0) * multiplier : 0;
    const hasFastestLap = Boolean(
      isClassified && fastestLapId === entry.driverId && classifiedCount < FASTEST_LAP_MAX_POSITION
    );
    const fastestLapPoints = hasFastestLap ? FASTEST_LAP_POINTS * multiplier : 0;

    if (isClassified) classifiedCount += 1;

    return {
      driverId: entry.driverId,
      teamId,
      position: index + 1,
      classifiedPosition,
      status: entry.status,
      racePoints,
      fastestLapPoints,
      points: racePoints + fastestLapPoints,
      hasFastestLap,
    };
  });
};

// Guarda la escudería de cada piloto en esta carrera. Lo ya guardado no cambia; a quien falte le asigna la actual.
export const mergeTeamSnapshot = (existing, participantIds, drivers = []) => {
  const driverById = new Map(drivers.map((driver) => [driver._id, driver]));
  const merged = { ...(existing || {}) };
  for (const driverId of participantIds) {
    if (merged[driverId]) continue;
    const teamId = driverById.get(driverId)?.teamId;
    if (teamId) merged[driverId] = teamId;
  }
  return merged;
};

// Puntos de un piloto agrupados por escudería: cada escudería conserva lo que sumó mientras el piloto corría para ella.
export const pointsByTeam = (driverId, races, results, drivers = []) => {
  const raceById = new Map(championshipRaces(races).map((race) => [race._id, race]));
  const completed = results
    .filter((result) => isRaceCompleted(result) && raceById.has(result.raceId))
    .map((result) => ({ result, race: raceById.get(result.raceId) }))
    .sort((a, b) => (a.race.order ?? 0) - (b.race.order ?? 0));

  const groups = new Map();
  for (const { race, result } of completed) {
    const entry = scoreRace(race, result, drivers).find((item) => item.driverId === driverId);
    if (!entry || !entry.teamId) continue;
    const group = groups.get(entry.teamId) ?? { teamId: entry.teamId, rounds: [], points: 0 };
    group.rounds.push(roundNumber(race, races));
    group.points += entry.points;
    groups.set(entry.teamId, group);
  }
  return [...groups.values()];
};

// Clasificación final de una temporada. Desempate: puntos, victorias, segundos y terceros puestos.
const compareTiebreak = (a, b) =>
  b.points - a.points || b.wins - a.wins || b.second - a.second || b.third - a.third;

export const buildStandings = (teams = [], drivers = [], races = [], results = []) => {
  const driverById = new Map(drivers.map((driver) => [driver._id, driver]));
  const teamById = new Map(teams.map((team) => [team._id, team]));
  const driverRows = new Map();
  const teamRows = new Map();

  for (const driver of drivers) {
    if (driver.estado === 'Expiloto') continue;
    driverRows.set(driver._id, { driverId: driver._id, personId: driver.personId ?? driver._id, name: driver.name, number: driver.number, teamId: driver.teamId, points: 0, wins: 0, second: 0, third: 0 });
  }
  for (const team of teams) {
    teamRows.set(team._id, { teamId: team._id, name: team.name, driverNames: [], points: 0, wins: 0, second: 0, third: 0 });
  }

  const raceById = new Map(races.map((race) => [race._id, race]));
  for (const result of results) {
    const race = raceById.get(result.raceId);
    if (!race || isPreseason(race) || !isRaceCompleted(result)) continue;
    for (const entry of scoreRace(race, result, drivers)) {
      const row = driverRows.get(entry.driverId);
      if (row) {
        row.points += entry.points;
        if (entry.classifiedPosition === 1) row.wins += 1;
        if (entry.classifiedPosition === 2) row.second += 1;
        if (entry.classifiedPosition === 3) row.third += 1;
      }
      if (entry.teamId && teamRows.has(entry.teamId)) {
        const team = teamRows.get(entry.teamId);
        team.points += entry.points;
        if (entry.classifiedPosition === 1) team.wins += 1;
        if (entry.classifiedPosition === 2) team.second += 1;
        if (entry.classifiedPosition === 3) team.third += 1;
      }
    }
  }

  for (const row of driverRows.values()) {
    const team = teamById.get(row.teamId);
    row.teamName = team?.name ?? 'Sin equipo';
  }
  for (const driver of driverById.values()) {
    const team = teamRows.get(driver.teamId);
    if (team && driver.estado !== 'Expiloto') team.driverNames.push(driver.name);
  }

  const driversSorted = [...driverRows.values()].sort(compareTiebreak);
  const constructorsSorted = [...teamRows.values()].sort(compareTiebreak);
  return { drivers: driversSorted, constructors: constructorsSorted };
};

// Orden del campeonato de pilotos justo antes de una carrera (ids). Ordena en la parrilla a quien no marcó tiempo;
// al no contar esa carrera ni las siguientes, la parrilla de una carrera ya corrida no cambia después.
export const championshipOrderBefore = (race, teams = [], drivers = [], races = [], results = []) => {
  const previous = races.filter((item) => (item.order ?? 0) < (race?.order ?? 0));
  return buildStandings(teams, drivers, previous, results).drivers.map((row) => row.driverId);
};

// Dos o más primeros con todo igual: no hay campeón automático.
export const isTiedForFirst = (sortedRows) =>
  sortedRows.length > 1 && compareTiebreak(sortedRows[0], sortedRows[1]) === 0;

export const getRemainingRaces = (races, results) => {
  const completedIds = new Set(
    results.filter((result) => isRaceCompleted(result)).map((result) => result.raceId)
  );
  return championshipRaces(races).filter((race) => !completedIds.has(race._id));
};

// Máximo de puntos que un piloto puede sumar en una carrera (ganar + vuelta rápida).
export const maxDriverPoints = (race) =>
  isPreseason(race) ? 0 : (racePointsTable(race)[0] + FASTEST_LAP_POINTS) * doublePointsMultiplier(race);

// Máximo de puntos que una escudería puede sumar en una carrera (sus dos mejores pilotos + vuelta rápida).
export const maxTeamPoints = (race) => {
  if (isPreseason(race)) return 0;
  const table = racePointsTable(race);
  return ((table[0] || 0) + (table[1] || 0) + FASTEST_LAP_POINTS) * doublePointsMultiplier(race);
};
