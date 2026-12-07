export const MIN_NUMBER: number;
export const MAX_NUMBER: number;
export const CHAMPION_NUMBER: number;

export interface TakenNumber {
  number: number;
  name: string;
}

export interface CheckNumberOptions {
  taken?: TakenNumber[];
  championName?: string | null;
  seasonName?: string;
  allowOne?: boolean;
}

export type CheckNumberResult = { ok: true } | { ok: false; message: string };

export function checkNumber(number: number, options?: CheckNumberOptions): CheckNumberResult;
export function plateTextColor(hex: string | null | undefined): "#FFFFFF" | "#121212";
export function normalizePlateColor(value: unknown): string | null;
