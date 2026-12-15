import { CIRCUIT_TO_GAME_TRACK, gameTrackByName } from "@shared/gameTracks.js";

// Circuito (circuitId) -> nombre del trazado en el juego de configuración, vueltas y probabilidad de lluvia.
// Los datos viven en shared/gameTracks.js.
export const CIRCUIT_GAME_TRACK: Record<string, { game: string; laps: number; rain: number }> = Object.fromEntries(
  Object.entries(CIRCUIT_TO_GAME_TRACK).map(([circuitId, name]) => {
    const track = gameTrackByName(name);
    if (!track) throw new Error(`Trazado sin datos: ${name}`);
    return [circuitId, { game: track.name, laps: track.laps, rain: track.rain }];
  })
);

export function gameTrackFor(circuitId: string): { game: string; laps: number; rain: number } | null {
  return CIRCUIT_GAME_TRACK[circuitId] ?? null;
}
