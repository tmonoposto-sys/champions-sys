/* Tipos de shared/strategy.js (port de guia/publica/logica.cjs). */

export type Weather = "dry" | "inter" | "wet";
/** Compuestos secos: 2 blando, 3 medio, 4 duro. */
export type DryTyre = 2 | 3 | 4;
/** Compuestos de lluvia: 7 intermedio, 8 lluvia. */
export type WetTyre = 7 | 8;
export type Tyre = DryTyre | WetTyre;

/** Desgaste por vuelta (% de salud) de cada compuesto. */
export type Wear = Record<Tyre, number>;

export interface Segment {
  w: Weather;
  from: number;
  to: number;
}

export interface DryOption {
  /** Compuestos en orden de uso, del más duro al más blando. */
  order: DryTyre[];
  /** Vueltas de cada tanda, en el mismo orden que `order`. */
  len: number[];
  spare: number;
}

export interface WetStint {
  t: WetTyre;
  len: number;
}

export interface Stint {
  t: Tyre;
  len: number;
  from: number;
  to: number;
  health: number;
}

export interface PlanWarning {
  t: Tyre;
  need: number;
}

export interface StrategyPlan {
  stints: Stint[];
  stops: number;
  warnings: PlanWarning[];
}

/** Tirada de números pseudoaleatorios en [0, 1). */
export type Rng = () => number;

/** Vueltas en las que la IA entra a boxes. */
export type AiPits = number[];

export interface AiGroupResult {
  /** [número de paradas, fracción de coches] con fracción >= 0,5 %. */
  share: Array<[number, number]>;
  /** Por cada parada: vueltas en los cuantiles 10 %, 50 % y 90 %. */
  windows: Array<[number, number, number]>;
}

export const FACTOR: Record<number, number>;
export const SETS: Record<number, number>;
export const MEASURED: number;
export const SOFT: number;
export const DRY: DryTyre[];
export const WET_TYRE: { readonly inter: 7; readonly wet: 8 };

export function clampPct(v: unknown, d: number, lo?: number): number;
export function wearRates(cons: number, diff: number, dist: number): Wear;
export function limitLaps(wear: number, floor: number): number;
export function segments(
  laps: number,
  start: Weather,
  changeLap?: number | string | null,
  next?: Weather | null
): Segment[];
export function dryOptions(laps: number, wear: Wear, floor: number): DryOption[];
export function wetStints(laps: number, tyre: WetTyre, wear: Wear, floor: number): WetStint[] | null;
export function strategy(args: { laps: number; wear: Wear; floor: number; segs: Segment[] }): StrategyPlan[];
export function seeded(a: number): Rng;
export function aiCar(r: Rng, laps: number, position: number, wear: Wear, segs: Segment[]): AiPits;
export function aiGroup(laps: number, wear: Wear, segs: Segment[], front: boolean, runs?: number): AiGroupResult;
