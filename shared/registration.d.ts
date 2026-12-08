export const MIN_NUMBER: number;
export const MAX_NUMBER: number;
export const CHAMPION_NUMBER: number;
export const MAX_TITULARES: number;
export const MAX_RESERVAS: number;
export function teamSlot(titulares?: number, reservas?: number): "Titular" | "Reserva" | null;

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

export const STEPS: readonly ["name", "team", "number", "color"];
export const MAX_NAME_LENGTH: number;

export interface RegistrationForm {
  name: string;
  teamId: string;
  number: string | number;
  color: string;
}

export interface RegistrationInfoLike {
  taken?: TakenNumber[];
  championName?: string | null;
  seasonName?: string;
  teams?: Array<{ id: string; titulares: number; reservas: number }>;
}

export function validateStep(step: (typeof STEPS)[number], form: RegistrationForm, info: RegistrationInfoLike): string | null;
