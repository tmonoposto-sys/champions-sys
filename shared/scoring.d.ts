export type EntryStatus = 'OK' | 'DNF' | 'DSQ';

export interface RaceLike {
  _id: string;
  isSprint?: boolean;
  isRain?: boolean;
  isDoublePoints?: boolean;
  isPreseason?: boolean;
  order?: number;
}

export interface RaceEntryLike {
  driverId: string;
  baseTime?: string;
  status?: EntryStatus;
}

export interface ResultLike {
  raceId?: string;
  race?: string[];
  raceEntries?: RaceEntryLike[];
  fastestLap?: string;
  teamByDriver?: Record<string, string>;
}

export interface DriverLike {
  _id: string;
  teamId: string;
  estado?: string;
}

export interface OrderedEntry {
  driverId: string;
  baseTime: string;
  status: EntryStatus;
  finalSeconds: number;
}

export interface ScoredEntry {
  driverId: string;
  teamId: string | null;
  position: number;
  classifiedPosition: number | null;
  status: EntryStatus;
  racePoints: number;
  fastestLapPoints: number;
  points: number;
  hasFastestLap: boolean;
}

export const POINTS_RACE: number[];
export const POINTS_SPRINT: number[];
export const FASTEST_LAP_POINTS: number;
export const FASTEST_LAP_MAX_POSITION: number;

export function getOrderedRaceEntries(result?: ResultLike | null): OrderedEntry[];
export function getOrderedRaceDriverIds(result?: ResultLike | null): string[];
export function isRaceCompleted(result?: ResultLike | null): boolean;
export function racePointsTable(race?: RaceLike | null): number[];
export function doublePointsMultiplier(race?: RaceLike | null): 1 | 2;
export function isPreseason(race?: RaceLike | null): boolean;
export function championshipRaces<R extends RaceLike>(races?: R[]): R[];
export function roundNumber(race: RaceLike, races?: RaceLike[]): number;
export function roundLabel(race: RaceLike, races?: RaceLike[]): string;
export function scoreRace(race: RaceLike, result: ResultLike | null | undefined, drivers?: DriverLike[]): ScoredEntry[];
export function getRemainingRaces<R extends RaceLike>(races: R[], results: ResultLike[]): R[];
export function mergeTeamSnapshot(existing: Record<string, string> | null | undefined, participantIds: string[], drivers?: DriverLike[]): Record<string, string>;
export interface TeamPointsGroup { teamId: string; rounds: number[]; points: number }
export interface StandingRow { points: number; wins: number; second: number; third: number; [key: string]: unknown }
export function buildStandings(teams?: any[], drivers?: any[], races?: any[], results?: ResultLike[]): { drivers: StandingRow[]; constructors: StandingRow[] };
export function championshipOrderBefore(race: any, teams?: any[], drivers?: any[], races?: any[], results?: ResultLike[]): string[];
export function isTiedForFirst(sortedRows: StandingRow[]): boolean;
export function pointsByTeam(driverId: string, races: Array<RaceLike & { order: number }>, results: ResultLike[], drivers?: DriverLike[]): TeamPointsGroup[];
export function maxDriverPoints(race: RaceLike): number;
export function maxTeamPoints(race: RaceLike): number;
