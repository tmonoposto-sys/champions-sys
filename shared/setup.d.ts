export interface Setting {
  id: string;
  where: string;
  name: string;
  ui: string;
  min: number;
  max: number;
  def: number;
  off?: number;
  step?: number;
  ends?: [string, string];
  opts?: string[];
  car: boolean;
  src: 'juego' | 'parcial';
  up: string;
  down: string;
  note: string;
}

export interface Style {
  aero: number;
  legacy: number;
  help: number;
  wing: number;
  brake: number;
  antispin: number;
  grip: number;
  steer: number;
  accel: number;
  brakep: number;
  brakeeff: number;
  text: string;
}

export interface Recommendation {
  d: number;
  r: Record<string, number>;
  extra: Record<string, string>;
}

export interface SharedSetup {
  mine: Record<string, number>;
  fixed: Set<string>;
  c: string | null;
  e: string | null;
  l: string | null;
}

export const SETTINGS: Setting[];
export const byId: Record<string, Setting>;
export const GROUPS: [string, string[]][];
export const MINE_IDS: string[];
export const CALC_ORDER: [string, string[]][];
export const DEMAND: Record<string, number>;
export const STYLES: Record<string, Style>;

export function clampSetting(v: number, s: Setting): number;
export function G(s: Setting, v: number): number;
export function fromG(s: Setting, n: number): number;
export function show(s: Setting, v: number): string;
export function defaults(): Record<string, number>;
export function KIND(d: number): string;
export function recommend(
  trackName: string,
  style: string,
  wet: boolean,
  mine?: Record<string, number>,
  fixed?: Iterable<string>,
  max?: Record<string, number>
): Recommendation;
export function why(id: string, d: number, wet: boolean, r?: Record<string, number>): string;
export function encodeShare(
  mine: Record<string, number>,
  fixed?: Iterable<string>,
  extra?: Record<string, string | number>
): string;
export function decodeShare(params?: string | URLSearchParams): SharedSetup;
export function validateFixedSetup(
  input: unknown
): { ok: true; value: Record<string, number> } | { ok: false; error: string };
export function validateMaxSetup(
  input: unknown,
  fixed?: Record<string, number> | Iterable<string>
): { ok: true; value: Record<string, number> } | { ok: false; error: string };
