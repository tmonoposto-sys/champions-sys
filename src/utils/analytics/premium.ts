import type { Driver, Race, RaceResult, Team } from "@/services/api";
import { scoreRace, championshipRaces, isRaceCompleted } from "../../../shared/scoring.js";

export interface SeasonData {
  teams: Team[];
  drivers: Driver[];
  races: Race[];
  results: RaceResult[];
}

export interface RoundInfo {
  raceId: string;
  round: number;
  circuitId: string;
  isSprint: boolean;
  isRain: boolean;
  isDoublePoints: boolean;
  completed: boolean;
}

export interface DriverRound {
  raceId: string;
  round: number;
  circuitId: string;
  grid: number | null;
  finish: number | null;
  status: "OK" | "DNF" | "DSQ" | "DNS";
  points: number;
  fastestLap: boolean;
  qualiSeconds: number | null;
  teamId: string | null;
  isDoublePoints: boolean;
}

export interface StandingEntry {
  id: string;
  name: string;
  points: number;
  wins: number;
  podiums: number;
  position: number;
}

export interface SeasonSummary {
  driverId: string;
  position: number;
  positionChange: number;
  points: number;
  aboveId: string | null;
  gapToAbove: number | null;
  belowId: string | null;
  gapToBelow: number | null;
  leaderId: string;
  gapToLeader: number;
  wins: number;
  podiums: number;
  avgFinish: number | null;
  dnfs: number;
  bestFinish: number | null;
  racesDone: number;
}

export interface HeadToHeadRow {
  round: number;
  circuitId: string;
  aGrid: number | null;
  aFinish: number | null;
  aStatus: string;
  bGrid: number | null;
  bFinish: number | null;
  bStatus: string;
  aPoints: number;
  bPoints: number;
  ahead: "a" | "b" | null;
}

export interface HeadToHead {
  qualifying: [number, number];
  race: [number, number];
  points: [number, number];
  fastestLaps: [number, number];
  avgQualiGap: number | null;
  rows: HeadToHeadRow[];
}

export interface PositionGain {
  round: number;
  circuitId: string;
  from: number;
  to: number;
  gained: number;
}

type Scored = ReturnType<typeof scoreRace>[number];
type QualiRow = { driverId: string; seconds: number | null; status: "OK" | "DSQ" };

interface CompletedRound {
  race: Race;
  round: number;
  result: RaceResult;
  scored: Scored[];
  quali: QualiRow[];
}

// "m:ss.sss" (coma o punto decimal). Devuelve null si no se puede leer (p. ej. "--:--").
function parseLapTime(value: string | undefined): number | null {
  if (!value) return null;
  const match = /^(\d+):(\d+(?:\.\d+)?)$/.exec(value.trim().replace(",", "."));
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function orderQualifying(
  qualifying: RaceResult["qualifying"]
): Array<{ driverId: string; seconds: number | null; status: "OK" | "DSQ" }> {
  const rows: QualiRow[] = (qualifying ?? []).map((entry) => {
    const base = parseLapTime(entry.time);
    return {
      driverId: entry.driverId,
      seconds: base === null ? null : base + (entry.penaltySeconds ?? 0),
      status: entry.status === "DSQ" ? "DSQ" : "OK",
    };
  });

  // Orden: con tiempo (por tiempo), sin tiempo legible, descalificados al final.
  const rank = (row: QualiRow) => (row.status === "DSQ" ? 2 : row.seconds === null ? 1 : 0);
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => {
      const byRank = rank(a.row) - rank(b.row);
      if (byRank !== 0) return byRank;
      if (rank(a.row) === 0) {
        const byTime = (a.row.seconds ?? 0) - (b.row.seconds ?? 0);
        if (byTime !== 0) return byTime;
      }
      return a.index - b.index;
    })
    .map(({ row }) => row);
}

function championshipOrder(data: SeasonData): Race[] {
  return championshipRaces(data.races).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

function completedRounds(data: SeasonData, uptoRound?: number): CompletedRound[] {
  const resultByRace = new Map(data.results.map((result) => [result.raceId, result] as const));
  const rounds: CompletedRound[] = [];
  championshipOrder(data).forEach((race, index) => {
    const round = index + 1;
    const result = resultByRace.get(race._id);
    if (!result || !isRaceCompleted(result)) return;
    if (uptoRound !== undefined && round > uptoRound) return;
    rounds.push({
      race,
      round,
      result,
      scored: scoreRace(race, result, data.drivers),
      quali: orderQualifying(result.qualifying),
    });
  });
  return rounds;
}

// Posición en parrilla: índice (1-based) entre los clasificados en qualy. Null si falta o está descalificado.
function gridOf(quali: QualiRow[], driverId: string): number | null {
  let position = 0;
  for (const row of quali) {
    if (row.status !== "OK") continue;
    position += 1;
    if (row.driverId === driverId) return position;
  }
  return null;
}

// Null si el piloto no está en qualy, fue descalificado o su tiempo no se puede leer.
function qualiSecondsOf(quali: QualiRow[], driverId: string): number | null {
  const row = quali.find((item) => item.driverId === driverId);
  return row && row.status === "OK" ? row.seconds : null;
}

// Mejor posición: el número más bajo gana. Null pierde frente a cualquier número.
function winnerLower(x: number | null, y: number | null): "a" | "b" | null {
  if (x === null && y === null) return null;
  if (x === null) return "b";
  if (y === null) return "a";
  if (x === y) return null;
  return x < y ? "a" : "b";
}

export function getRounds(data: SeasonData): RoundInfo[] {
  const resultByRace = new Map(data.results.map((result) => [result.raceId, result] as const));
  return championshipOrder(data).map((race, index) => {
    const result = resultByRace.get(race._id);
    return {
      raceId: race._id,
      round: index + 1,
      circuitId: race.circuitId,
      isSprint: Boolean(race.isSprint),
      isRain: Boolean(race.isRain),
      isDoublePoints: Boolean(race.isDoublePoints),
      completed: result !== undefined && isRaceCompleted(result),
    };
  });
}

export function getDriverRounds(data: SeasonData, driverId: string): DriverRound[] {
  const driver = data.drivers.find((item) => item._id === driverId);
  return completedRounds(data).map((cr) => {
    const entry = cr.scored.find((item) => item.driverId === driverId);
    const status: DriverRound["status"] = entry ? entry.status : "DNS";
    return {
      raceId: cr.race._id,
      round: cr.round,
      circuitId: cr.race.circuitId,
      grid: gridOf(cr.quali, driverId),
      finish: entry?.classifiedPosition ?? null,
      status,
      points: entry?.points ?? 0,
      fastestLap: entry?.hasFastestLap ?? false,
      qualiSeconds: qualiSecondsOf(cr.quali, driverId),
      teamId: cr.result.teamByDriver?.[driverId] ?? driver?.teamId ?? null,
      isDoublePoints: Boolean(cr.race.isDoublePoints),
    };
  });
}

interface Totals {
  points: number;
  wins: number;
  podiums: number;
}

function zeroTotals(): Totals {
  return { points: 0, wins: 0, podiums: 0 };
}

function addScored(total: Totals | undefined, entry: Scored): void {
  if (!total) return;
  total.points += entry.points;
  if (entry.classifiedPosition === 1) total.wins += 1;
  if (entry.classifiedPosition !== null && entry.classifiedPosition <= 3) total.podiums += 1;
}

function tally(data: SeasonData, uptoRound?: number) {
  const drivers = new Map<string, Totals>();
  const teams = new Map<string, Totals>();
  for (const driver of data.drivers) {
    if (driver.estado !== "Expiloto") drivers.set(driver._id, zeroTotals());
  }
  for (const team of data.teams) teams.set(team._id, zeroTotals());

  for (const cr of completedRounds(data, uptoRound)) {
    for (const entry of cr.scored) {
      addScored(drivers.get(entry.driverId), entry);
      if (entry.teamId) addScored(teams.get(entry.teamId), entry);
    }
  }
  return { drivers, teams };
}

function rankRows(rows: Array<Omit<StandingEntry, "position">>): StandingEntry[] {
  return rows
    .slice()
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.wins - a.wins ||
        b.podiums - a.podiums ||
        a.name.localeCompare(b.name)
    )
    .map((row, index) => ({ ...row, position: index + 1 }));
}

export function getDriverStandings(data: SeasonData, uptoRound?: number): StandingEntry[] {
  const { drivers } = tally(data, uptoRound);
  return rankRows(
    data.drivers
      .filter((driver) => driver.estado !== "Expiloto")
      .map((driver) => {
        const totals = drivers.get(driver._id) ?? zeroTotals();
        return { id: driver._id, name: driver.name, ...totals };
      })
  );
}

export function getTeamStandings(data: SeasonData, uptoRound?: number): StandingEntry[] {
  const { teams } = tally(data, uptoRound);
  return rankRows(
    data.teams.map((team) => {
      const totals = teams.get(team._id) ?? zeroTotals();
      return { id: team._id, name: team.name, ...totals };
    })
  );
}

export function getSeasonSummary(data: SeasonData, driverId: string): SeasonSummary | null {
  if (!data.drivers.some((driver) => driver._id === driverId)) return null;

  const standings = getDriverStandings(data);
  const index = standings.findIndex((row) => row.id === driverId);
  if (index < 0) return null;
  const me = standings[index];
  const leader = standings[0];
  const above = index > 0 ? standings[index - 1] : null;
  const below = index < standings.length - 1 ? standings[index + 1] : null;

  let positionChange = 0;
  const completed = completedRounds(data);
  if (completed.length >= 2) {
    const previousRound = completed[completed.length - 2].round;
    const previous = getDriverStandings(data, previousRound).find((row) => row.id === driverId);
    if (previous) positionChange = previous.position - me.position;
  }

  const rounds = getDriverRounds(data, driverId);
  const finishes = rounds
    .map((round) => round.finish)
    .filter((finish): finish is number => finish !== null);
  const avgFinish =
    finishes.length > 0
      ? Math.round((finishes.reduce((sum, finish) => sum + finish, 0) / finishes.length) * 10) / 10
      : null;

  return {
    driverId,
    position: me.position,
    positionChange,
    points: me.points,
    aboveId: above ? above.id : null,
    gapToAbove: above ? above.points - me.points : null,
    belowId: below ? below.id : null,
    gapToBelow: below ? me.points - below.points : null,
    leaderId: leader.id,
    gapToLeader: leader.points - me.points,
    wins: me.wins,
    podiums: me.podiums,
    avgFinish,
    dnfs: rounds.filter((round) => round.status === "DNF" || round.status === "DSQ").length,
    bestFinish: finishes.length > 0 ? Math.min(...finishes) : null,
    racesDone: rounds.filter((round) => round.status !== "DNS").length,
  };
}

function formLabel(round: DriverRound): string {
  if (round.status === "DNF" || round.status === "DSQ" || round.status === "DNS") return round.status;
  return round.finish === null ? "DNS" : `P${round.finish}`;
}

export function getRecentForm(
  data: SeasonData,
  driverId: string,
  n = 6
): Array<{ round: number; circuitId: string; label: string }> {
  const rows = getDriverRounds(data, driverId);
  const start = Math.max(0, rows.length - Math.max(0, n));
  return rows.slice(start).map((round) => ({
    round: round.round,
    circuitId: round.circuitId,
    label: formLabel(round),
  }));
}

export function getPointsByRound(
  data: SeasonData,
  driverId: string
): Array<{ round: number; circuitId: string; points: number | null; dnf: boolean; isDoublePoints: boolean }> {
  const completed = new Map(completedRounds(data).map((cr) => [cr.round, cr] as const));
  return championshipOrder(data).map((race, index) => {
    const round = index + 1;
    const cr = completed.get(round);
    const isDoublePoints = Boolean(race.isDoublePoints);
    if (!cr) {
      return { round, circuitId: race.circuitId, points: null, dnf: false, isDoublePoints };
    }
    const entry = cr.scored.find((item) => item.driverId === driverId);
    return {
      round,
      circuitId: race.circuitId,
      points: entry?.points ?? 0,
      dnf: entry?.status === "DNF",
      isDoublePoints,
    };
  });
}

export function getHeadToHead(data: SeasonData, aId: string, bId: string, lastN?: number): HeadToHead {
  const aByRound = new Map(getDriverRounds(data, aId).map((round) => [round.round, round] as const));
  const bByRound = new Map(getDriverRounds(data, bId).map((round) => [round.round, round] as const));
  const allRounds = [...new Set([...aByRound.keys(), ...bByRound.keys()])].sort((x, y) => x - y);
  const selected =
    lastN === undefined
      ? allRounds
      : allRounds.slice(Math.max(0, allRounds.length - Math.max(0, lastN)));

  const qualifying: [number, number] = [0, 0];
  const race: [number, number] = [0, 0];
  const points: [number, number] = [0, 0];
  const fastestLaps: [number, number] = [0, 0];
  const gaps: number[] = [];
  const rows: HeadToHeadRow[] = [];

  for (const round of selected) {
    const a = aByRound.get(round);
    const b = bByRound.get(round);
    const aGrid = a?.grid ?? null;
    const bGrid = b?.grid ?? null;
    const aFinish = a?.finish ?? null;
    const bFinish = b?.finish ?? null;
    const aPoints = a?.points ?? 0;
    const bPoints = b?.points ?? 0;

    const qualiWinner = winnerLower(aGrid, bGrid);
    if (qualiWinner === "a") qualifying[0] += 1;
    if (qualiWinner === "b") qualifying[1] += 1;

    const ahead = winnerLower(aFinish, bFinish);
    if (ahead === "a") race[0] += 1;
    if (ahead === "b") race[1] += 1;

    points[0] += aPoints;
    points[1] += bPoints;
    if (a?.fastestLap) fastestLaps[0] += 1;
    if (b?.fastestLap) fastestLaps[1] += 1;

    if (typeof a?.qualiSeconds === "number" && typeof b?.qualiSeconds === "number") {
      gaps.push(a.qualiSeconds - b.qualiSeconds);
    }

    rows.push({
      round,
      circuitId: a?.circuitId ?? b?.circuitId ?? "",
      aGrid,
      aFinish,
      aStatus: a?.status ?? "DNS",
      bGrid,
      bFinish,
      bStatus: b?.status ?? "DNS",
      aPoints,
      bPoints,
      ahead,
    });
  }

  const avgQualiGap =
    gaps.length > 0
      ? Math.round((gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length) * 1000) / 1000
      : null;

  return { qualifying, race, points, fastestLaps, avgQualiGap, rows };
}

export function getPositionsGained(data: SeasonData): Array<{
  driverId: string;
  total: number;
  best: PositionGain | null;
}> {
  const rows = data.drivers
    .filter((driver) => driver.estado !== "Expiloto")
    .map((driver) => {
      const gains: PositionGain[] = getDriverRounds(data, driver._id).flatMap((round) =>
        round.grid === null || round.finish === null
          ? []
          : [
              {
                round: round.round,
                circuitId: round.circuitId,
                from: round.grid,
                to: round.finish,
                gained: round.grid - round.finish,
              },
            ]
      );

      let best: PositionGain | null = null;
      for (const gain of gains) {
        if (best === null || gain.gained > best.gained) best = gain;
      }
      const total = gains.reduce((sum, gain) => sum + gain.gained, 0);
      return { driverId: driver._id, total, best };
    });

  return rows.sort((a, b) => b.total - a.total);
}
