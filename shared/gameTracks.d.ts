export interface GameTrack {
  name: string;
  laps: number;
  rain: number;
}

export const GAME_TRACKS: GameTrack[];

export const CIRCUIT_TO_GAME_TRACK: Record<string, string>;

export function gameTrackByName(name: string): GameTrack | null;

export function gameTrackForCircuit(circuitId: string): GameTrack | null;
