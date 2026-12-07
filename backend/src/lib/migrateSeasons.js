import { ensureFirstSeason, seasonIdOf } from './seasons.js';

const SEASONED_COLLECTIONS = ['teams', 'drivers', 'races', 'results'];

// Convierte los datos actuales en la Temporada 1 de cada campeonato.
// Sin `apply` solo informa; con `apply` escribe. Ejecutarla dos veces no duplica nada.
export async function migrateSeasons(db, { apply = false, code: onlyCode = null } = {}) {
  const report = { championships: 0, stamped: 0, sealedResults: 0, duplicates: [], invalidNumbers: [] };
  // Con `code` solo se migra ese campeonato.
  const championships = await db.collection('championships').find(onlyCode ? { code: onlyCode } : {}).toArray();

  for (const championship of championships) {
    const code = championship.code;
    report.championships += 1;

    const season = apply
      ? await ensureFirstSeason(db, code, { force: true })
      : await db.collection('seasons').findOne({ championshipCode: code }, { sort: { number: -1 } });
    const seasonId = season ? seasonIdOf(season) : null;

    for (const name of SEASONED_COLLECTIONS) {
      // $in: [null] atrapa los documentos sin seasonId y los que lo tienen en null (p. ej. resultados guardados antes).
      const missing = { championshipCode: code, seasonId: { $in: [null] } };
      const count = await db.collection(name).countDocuments(missing);
      report.stamped += count;
      if (apply && count > 0) {
        await db.collection(name).updateMany(missing, { $set: { seasonId } });
      }
    }

    // Identidades que siguen a la persona y a la escudería entre temporadas.
    const teams = await db.collection('teams').find({ championshipCode: code }).toArray();
    if (apply) {
      const ops = teams
        .filter((team) => !team.franchiseId)
        .map((team) => ({ updateOne: { filter: { _id: team._id }, update: { $set: { franchiseId: team._id.toString() } } } }));
      if (ops.length) await db.collection('teams').bulkWrite(ops);
    }

    const drivers = await db.collection('drivers').find({ championshipCode: code }).toArray();
    if (apply) {
      const ops = drivers
        .filter((driver) => !driver.personId)
        .map((driver) => ({ updateOne: { filter: { _id: driver._id }, update: { $set: { personId: driver._id.toString() } } } }));
      if (ops.length) await db.collection('drivers').bulkWrite(ops);
    }

    // Resultados sin escudería guardada: se sella la que tenía cada piloto entonces (la actual).
    const teamByDriverNow = new Map(drivers.map((driver) => [driver._id.toString(), driver.teamId]));
    const results = await db.collection('results').find({ championshipCode: code }).toArray();
    for (const result of results) {
      if (result.teamByDriver) continue;
      const participants = new Set([
        ...(result.race || []),
        ...(result.raceEntries || []).map((entry) => entry.driverId),
        ...(result.qualifying || []).map((entry) => entry.driverId),
      ]);
      const teamByDriver = {};
      for (const driverId of participants) {
        const teamId = teamByDriverNow.get(driverId);
        if (teamId) teamByDriver[driverId] = teamId;
      }
      report.sealedResults += 1;
      if (apply) {
        await db.collection('results').updateOne({ _id: result._id }, { $set: { teamByDriver } });
      }
    }

    // Números repetidos o fuera de 2–99 (el 1 es del campeón): se avisa, no se cambian.
    const byNumber = new Map();
    for (const driver of drivers) {
      const list = byNumber.get(driver.number) || [];
      list.push(driver.name);
      byNumber.set(driver.number, list);
      if (driver.number < 2 || driver.number > 99) {
        report.invalidNumbers.push({ championshipCode: code, number: driver.number, name: driver.name });
      }
    }
    for (const [number, names] of byNumber) {
      if (names.length > 1) report.duplicates.push({ championshipCode: code, number, names });
    }
  }

  return report;
}
