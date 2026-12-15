// Circuito (circuitId) -> nombre del trazado en el juego de configuración, vueltas y probabilidad de lluvia.
export const CIRCUIT_GAME_TRACK: Record<string, { game: string; laps: number; rain: number }> = {
  bahrain: { game: "Baréin", laps: 57, rain: 0.0 },
  saudi: { game: "Arabia Saudita", laps: 50, rain: 0.0 },
  australia: { game: "Australia", laps: 58, rain: 0.2 },
  japan: { game: "Japón", laps: 53, rain: 0.3 },
  china: { game: "China", laps: 56, rain: 0.4 },
  miami: { game: "Miami", laps: 57, rain: 0.4 },
  imola: { game: "Imola", laps: 63, rain: 0.2 },
  monaco: { game: "Mónaco", laps: 78, rain: 0.3 },
  canada: { game: "Canadá", laps: 70, rain: 0.2 },
  spain: { game: "Barcelona", laps: 66, rain: 0.3 },
  austria: { game: "Austria", laps: 71, rain: 0.3 },
  silverstone: { game: "Gran Bretaña", laps: 52, rain: 0.4 },
  hungary: { game: "Hungría", laps: 70, rain: 0.3 },
  belgium: { game: "Bélgica", laps: 44, rain: 0.5 },
  netherlands: { game: "Países Bajos", laps: 72, rain: 0.2 },
  monza: { game: "Italia", laps: 53, rain: 0.3 },
  azerbaijan: { game: "Azerbaiyán", laps: 51, rain: 0.2 },
  singapore: { game: "Singapur", laps: 62, rain: 0.1 },
  usa: { game: "Austin", laps: 56, rain: 0.1 },
  mexico: { game: "México", laps: 71, rain: 0.2 },
  brazil: { game: "Brasil", laps: 71, rain: 0.2 },
  lasvegas: { game: "Las Vegas", laps: 50, rain: 0.1 },
  qatar: { game: "Catar", laps: 57, rain: 0.0 },
  abudhabi: { game: "Abu Dabi", laps: 58, rain: 0.0 },
  turkey: { game: "Estambul", laps: 60, rain: 0.3 },
  germany: { game: "Hockenheim", laps: 67, rain: 0.3 },
  tuscan: { game: "Mugello", laps: 58, rain: 0.2 },
  malaysia: { game: "Malasia", laps: 56, rain: 0.1 },
  france: { game: "Magny-Cours", laps: 59, rain: 0.3 },
  illinois: { game: "Estados Unidos", laps: 63, rain: 0.2 },
  south_africa: { game: "Kyalami", laps: 73, rain: 0.3 },
  andalucia: { game: "Jerez", laps: 68, rain: 0.3 },
};

export function gameTrackFor(circuitId: string): { game: string; laps: number; rain: number } | null {
  return CIRCUIT_GAME_TRACK[circuitId] ?? null;
}
