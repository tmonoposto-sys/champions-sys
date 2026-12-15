import type { Driver, Race, RaceResult } from "@/services/api";
import {
  championshipRaces,
  isRaceCompleted,
  maxDriverPoints,
  racePointsTable,
  scoreRace,
} from "../../../shared/scoring.js";
import { getDriverRounds, getDriverStandings, getTeamStandings, orderQualifying } from "./premium.ts";
import type { SeasonData, StandingEntry } from "./premium.ts";

export interface TeamDuelRow {
  round: number;
  circuitId: string;
  aBestGrid: number | null;
  aBestFinish: number | null;
  bBestGrid: number | null;
  bBestFinish: number | null;
  aPoints: number;
  bPoints: number;
  ahead: "a" | "b" | null;
}

export interface TeamDuel {
  points: [number, number];
  wins: [number, number];
  podiums: [number, number];
  bestQualified: [number, number];
  bestFinish: [number, number];
  doublePoints: [number, number];
  dnfs: [number, number];
  share: [number, number];
  rows: TeamDuelRow[];
  drivers: {
    a: Array<{ driverId: string; points: number; position: number }>;
    b: Array<{ driverId: string; points: number; position: number }>;
  };
}

export interface SimRow extends StandingEntry {
  previousPosition: number;
  change: number;
  gained: number;
}

export type NeedGoal = { type: "title" } | { type: "podium" } | { type: "pass"; targetId: string };

export interface WhatINeed {
  targetId: string | null;
  myPoints: number;
  targetPoints: number;
  gap: number;
  remainingRaces: number;
  maxAvailable: number;
  perRaceNeeded: number;
  status: "secured" | "possible" | "depends" | "impossible";
  rows: Array<{ round: number; circuitId: string; maxPoints: number; myMaxTotal: number; isDoublePoints: boolean }>;
}

interface ChampionshipRound {
  race: Race;
  round: number;
  result: RaceResult | undefined;
  completed: boolean;
}

interface DriverFacts {
  driverId: string;
  teamId: string | null;
  grid: number | null;
  finish: number | null;
  points: number;
  dnf: boolean;
}

interface TeamRoundSummary {
  points: number;
  bestGrid: number | null;
  bestFinish: number | null;
  doublePoints: boolean;
  wins: number;
  podiums: number;
  dnfs: number;
}

// Rondas del campeonato (sin pretemporada) en orden de calendario, con su estado.
function championshipSlots(data: SeasonData): ChampionshipRound[] {
  const resultByRace = new Map(data.results.map((result) => [result.raceId, result] as const));
  const races: Race[] = championshipRaces(data.races).sort(
    (a: Race, b: Race) => (a.order ?? 0) - (b.order ?? 0)
  );
  return races.map((race, index) => {
    const result = resultByRace.get(race._id);
    return {
      race,
      round: index + 1,
      result,
      completed: result !== undefined && isRaceCompleted(result),
    };
  });
}

// El número más bajo gana. Null pierde frente a cualquier número; empate o ambos null: nadie.
function winnerLower(x: number | null, y: number | null): "a" | "b" | null {
  if (x === null && y === null) return null;
  if (x === null) return "b";
  if (y === null) return "a";
  if (x === y) return null;
  return x < y ? "a" : "b";
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

// Hechos de cada piloto en una carrera: escudería, parrilla, puesto, puntos y DNF/DSQ.
function roundFacts(race: Race, result: RaceResult, drivers: Driver[]): DriverFacts[] {
  const driverById = new Map(drivers.map((driver) => [driver._id, driver] as const));
  const scored = scoreRace(race, result, drivers);

  const gridById = new Map<string, number>();
  let grid = 0;
  for (const row of orderQualifying(result.qualifying)) {
    if (row.status !== "OK") continue;
    grid += 1;
    gridById.set(row.driverId, grid);
  }

  const ids = new Set<string>([...scored.map((entry) => entry.driverId), ...gridById.keys()]);
  return [...ids].map((driverId) => {
    const entry = scored.find((item) => item.driverId === driverId);
    return {
      driverId,
      teamId: result.teamByDriver?.[driverId] ?? driverById.get(driverId)?.teamId ?? null,
      grid: gridById.get(driverId) ?? null,
      finish: entry?.classifiedPosition ?? null,
      points: entry?.points ?? 0,
      dnf: entry?.status === "DNF" || entry?.status === "DSQ",
    };
  });
}

function summarizeTeam(facts: DriverFacts[], teamId: string): TeamRoundSummary {
  const members = facts.filter((fact) => fact.teamId === teamId);
  const grids = members.map((fact) => fact.grid).filter((value): value is number => value !== null);
  const finishes = members.map((fact) => fact.finish).filter((value): value is number => value !== null);
  return {
    points: members.reduce((sum, fact) => sum + fact.points, 0),
    bestGrid: grids.length > 0 ? Math.min(...grids) : null,
    bestFinish: finishes.length > 0 ? Math.min(...finishes) : null,
    doublePoints: members.filter((fact) => fact.points > 0).length >= 2,
    wins: finishes.filter((finish) => finish === 1).length,
    podiums: finishes.filter((finish) => finish <= 3).length,
    dnfs: members.filter((fact) => fact.dnf).length,
  };
}

export function getTeamDuel(data: SeasonData, teamAId: string, teamBId: string): TeamDuel {
  const rows: TeamDuelRow[] = [];
  const totals = {
    points: [0, 0] as [number, number],
    wins: [0, 0] as [number, number],
    podiums: [0, 0] as [number, number],
    bestQualified: [0, 0] as [number, number],
    bestFinish: [0, 0] as [number, number],
    doublePoints: [0, 0] as [number, number],
    dnfs: [0, 0] as [number, number],
  };

  for (const slot of championshipSlots(data)) {
    if (!slot.completed || !slot.result) continue;
    const facts = roundFacts(slot.race, slot.result, data.drivers);
    const a = summarizeTeam(facts, teamAId);
    const b = summarizeTeam(facts, teamBId);

    rows.push({
      round: slot.round,
      circuitId: slot.race.circuitId,
      aBestGrid: a.bestGrid,
      aBestFinish: a.bestFinish,
      bBestGrid: b.bestGrid,
      bBestFinish: b.bestFinish,
      aPoints: a.points,
      bPoints: b.points,
      ahead: a.points > b.points ? "a" : b.points > a.points ? "b" : null,
    });

    totals.points[0] += a.points;
    totals.points[1] += b.points;
    totals.wins[0] += a.wins;
    totals.wins[1] += b.wins;
    totals.podiums[0] += a.podiums;
    totals.podiums[1] += b.podiums;
    totals.dnfs[0] += a.dnfs;
    totals.dnfs[1] += b.dnfs;
    if (a.doublePoints) totals.doublePoints[0] += 1;
    if (b.doublePoints) totals.doublePoints[1] += 1;

    const qualiWinner = winnerLower(a.bestGrid, b.bestGrid);
    if (qualiWinner === "a") totals.bestQualified[0] += 1;
    if (qualiWinner === "b") totals.bestQualified[1] += 1;

    const finishWinner = winnerLower(a.bestFinish, b.bestFinish);
    if (finishWinner === "a") totals.bestFinish[0] += 1;
    if (finishWinner === "b") totals.bestFinish[1] += 1;
  }

  const total = totals.points[0] + totals.points[1];
  const shareA = total === 0 ? 0 : Math.round((totals.points[0] / total) * 100);
  const shareB = total === 0 ? 0 : 100 - shareA;

  const standings = getDriverStandings(data);
  const standingById = new Map(standings.map((row) => [row.id, row] as const));
  const driversOf = (teamId: string) =>
    data.drivers
      .filter((driver) => driver.teamId === teamId && driver.estado !== "Expiloto")
      .map((driver) => {
        const row = standingById.get(driver._id);
        return { driverId: driver._id, points: row?.points ?? 0, position: row?.position ?? 0 };
      })
      .sort((x, y) => x.position - y.position);

  return {
    points: totals.points,
    wins: totals.wins,
    podiums: totals.podiums,
    bestQualified: totals.bestQualified,
    bestFinish: totals.bestFinish,
    doublePoints: totals.doublePoints,
    dnfs: totals.dnfs,
    share: [shareA, shareB],
    rows,
    drivers: { a: driversOf(teamAId), b: driversOf(teamBId) },
  };
}

export function simulateRace(
  data: SeasonData,
  raceId: string,
  finishOrder: string[],
  fastestLapDriverId?: string
): { drivers: SimRow[]; teams: SimRow[] } {
  const race = data.races.find((item) => item._id === raceId);
  const existing = data.results.find((item) => item.raceId === raceId);
  const simulated = {
    championshipCode: existing?.championshipCode ?? race?.championshipCode ?? "",
    raceId,
    qualifying: [],
    race: finishOrder.slice(),
    fastestLap: fastestLapDriverId,
  } as RaceResult;

  const withoutRace = data.results.filter((item) => item.raceId !== raceId);
  const before = { ...data, results: withoutRace };
  const after = { ...data, results: [...withoutRace, simulated] };

  const previousDrivers = new Map(getDriverStandings(before).map((row) => [row.id, row.position] as const));
  const previousTeams = new Map(getTeamStandings(before).map((row) => [row.id, row.position] as const));

  const scored = race ? scoreRace(race, simulated, data.drivers) : [];
  const gainedDriver = (id: string) => scored.find((entry) => entry.driverId === id)?.points ?? 0;
  const gainedTeam = (id: string) =>
    scored.filter((entry) => entry.teamId === id).reduce((sum, entry) => sum + entry.points, 0);

  const toRows = (
    rows: StandingEntry[],
    previous: Map<string, number>,
    gained: (id: string) => number
  ): SimRow[] =>
    rows.map((row) => {
      const previousPosition = previous.get(row.id) ?? row.position;
      return {
        ...row,
        previousPosition,
        change: previousPosition - row.position,
        gained: gained(row.id),
      };
    });

  return {
    drivers: toRows(getDriverStandings(after), previousDrivers, gainedDriver),
    teams: toRows(getTeamStandings(after), previousTeams, gainedTeam),
  };
}

export function getWhatINeed(data: SeasonData, driverId: string, goal: NeedGoal): WhatINeed {
  const standings = getDriverStandings(data);
  const myIndex = standings.findIndex((row) => row.id === driverId);
  const myPoints = myIndex >= 0 ? standings[myIndex].points : 0;
  const pointsOf = (id: string) => standings.find((row) => row.id === id)?.points ?? 0;

  let targetId: string | null;
  if (goal.type === "title") {
    const leaderId = standings[0]?.id ?? null;
    targetId = leaderId === driverId ? (standings[1]?.id ?? null) : leaderId;
  } else if (goal.type === "podium") {
    targetId = myIndex >= 0 && myIndex < 3 ? (standings[3]?.id ?? null) : (standings[2]?.id ?? null);
  } else {
    targetId = goal.targetId;
  }

  const targetPoints = targetId === null ? myPoints : pointsOf(targetId);
  const gap = targetPoints - myPoints;

  const remaining = championshipSlots(data).filter((slot) => !slot.completed);
  let cumulative = 0;
  const rows = remaining.map((slot) => {
    const maxPoints = maxDriverPoints(slot.race);
    cumulative += maxPoints;
    return {
      round: slot.round,
      circuitId: slot.race.circuitId,
      maxPoints,
      myMaxTotal: myPoints + cumulative,
      isDoublePoints: Boolean(slot.race.isDoublePoints),
    };
  });
  const maxAvailable = cumulative;
  const remainingRaces = remaining.length;

  let status: WhatINeed["status"];
  if (gap < 0 && -gap > maxAvailable) status = "secured";
  else if (gap > maxAvailable) status = "impossible";
  else if (gap <= maxAvailable / 2) status = "possible";
  else status = "depends";

  return {
    targetId,
    myPoints,
    targetPoints,
    gap,
    remainingRaces,
    maxAvailable,
    perRaceNeeded: gap > 0 && remainingRaces > 0 ? round1(gap / remainingRaces) : 0,
    status,
    rows,
  };
}

// PRNG determinista (mulberry32): mismas semillas, mismas probabilidades.
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getTitleOdds(
  data: SeasonData,
  options: { simulations?: number; form?: number; seed?: number } = {}
): Array<{ driverId: string; probability: number }> {
  const simulations = options.simulations ?? 10000;
  const form = options.form ?? 5;
  const seed = options.seed ?? 1;

  const standings = getDriverStandings(data);
  const current = standings.map((row) => row.points);
  const field = standings.length;

  // Muestras reales por piloto: puntos de sus últimas `form` rondas, sin el multiplicador de puntos dobles.
  const realSamples = standings.map((row) => {
    const rounds = getDriverRounds(data, row.id);
    const recent = rounds.slice(Math.max(0, rounds.length - Math.max(0, form)));
    return recent.map((round) => round.points / (round.isDoublePoints ? 2 : 1));
  });

  // Cada piloto tiene siempre `slotCount` muestras: las reales y, para los huecos, muestras "abiertas"
  // (posición uniforme entre 1 y N). Así el campeonato sigue abierto con pocas rondas disputadas.
  const slotCount = Math.max(1, form);
  const plans = championshipSlots(data)
    .filter((slot) => !slot.completed)
    .map((slot) => ({
      isDouble: Boolean(slot.race.isDoublePoints),
      isSprint: Boolean(slot.race.isSprint),
      multiplier: (slot.race.isDoublePoints ? 2 : 1) * (slot.race.isSprint ? 8 / 25 : 1),
      table: racePointsTable(slot.race) as number[],
    }));

  const rand = mulberry32(seed);
  const wins = standings.map(() => 0);

  for (let sim = 0; sim < simulations; sim += 1) {
    const totals = current.slice();
    for (const plan of plans) {
      for (let i = 0; i < totals.length; i += 1) {
        const slot = Math.floor(rand() * slotCount);
        const real = realSamples[i];
        if (slot < real.length) {
          totals[i] += real[slot] * plan.multiplier;
        } else {
          const position = Math.floor(rand() * field) + 1;
          const points = plan.table[position - 1] ?? 0;
          totals[i] += points * (plan.isDouble ? 2 : 1);
        }
      }
    }
    const best = Math.max(...totals);
    const leaders = totals.map((total, i) => (total === best ? i : -1)).filter((i) => i >= 0);
    for (const i of leaders) wins[i] += 1 / leaders.length;
  }

  return standings
    .map((row, i) => ({
      driverId: row.id,
      probability: simulations > 0 ? Math.round((wins[i] / simulations) * 1000) / 1000 : 0,
    }))
    .sort((a, b) => b.probability - a.probability || a.driverId.localeCompare(b.driverId));
}
