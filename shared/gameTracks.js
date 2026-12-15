// Circuitos de la guía de Monoposto: nombre en el juego, vueltas y probabilidad de lluvia.
// Datos de analisis/partida/circuitos.csv (mismo orden), con los nombres de guia/publica/construir.py.
// Sin dependencias: solo JavaScript plano.

export const GAME_TRACKS = [
  { name: "Baréin", laps: 57, rain: 0.0 },
  { name: "Arabia Saudita", laps: 50, rain: 0.0 },
  { name: "Australia", laps: 58, rain: 0.2 },
  { name: "China", laps: 56, rain: 0.4 },
  { name: "Azerbaiyán", laps: 51, rain: 0.2 },
  { name: "Miami", laps: 57, rain: 0.4 },
  { name: "Imola", laps: 63, rain: 0.2 },
  { name: "Mónaco", laps: 78, rain: 0.3 },
  { name: "Barcelona", laps: 66, rain: 0.3 },
  { name: "Canadá", laps: 70, rain: 0.2 },
  { name: "Austria", laps: 71, rain: 0.3 },
  { name: "Gran Bretaña", laps: 52, rain: 0.4 },
  { name: "Hungría", laps: 70, rain: 0.3 },
  { name: "Bélgica", laps: 44, rain: 0.5 },
  { name: "Países Bajos", laps: 72, rain: 0.2 },
  { name: "Italia", laps: 53, rain: 0.3 },
  { name: "Singapur", laps: 62, rain: 0.1 },
  { name: "Japón", laps: 53, rain: 0.3 },
  { name: "Catar", laps: 57, rain: 0.0 },
  { name: "Austin", laps: 56, rain: 0.1 },
  { name: "México", laps: 71, rain: 0.2 },
  { name: "Brasil", laps: 71, rain: 0.2 },
  { name: "Las Vegas", laps: 50, rain: 0.1 },
  { name: "Abu Dabi", laps: 58, rain: 0.0 },
  { name: "Portimão", laps: 63, rain: 0.3 },
  { name: "Hockenheim", laps: 67, rain: 0.3 },
  { name: "Malasia", laps: 56, rain: 0.1 },
  { name: "Estambul", laps: 60, rain: 0.3 },
  { name: "Mugello", laps: 58, rain: 0.2 },
  { name: "Sochi", laps: 54, rain: 0.3 },
  { name: "Madrid", laps: 52, rain: 0.3 },
  { name: "Magny-Cours", laps: 59, rain: 0.3 },
  { name: "Jerez", laps: 68, rain: 0.3 },
  { name: "Kyalami", laps: 73, rain: 0.3 },
  { name: "Estados Unidos", laps: 63, rain: 0.2 },
  { name: "España", laps: 58, rain: 0.1 },
];

// Circuito (circuitId de circuitMap.ts) -> nombre del trazado en el juego.
export const CIRCUIT_TO_GAME_TRACK = {
  bahrain: "Baréin",
  saudi: "Arabia Saudita",
  australia: "Australia",
  japan: "Japón",
  china: "China",
  miami: "Miami",
  imola: "Imola",
  monaco: "Mónaco",
  canada: "Canadá",
  spain: "Barcelona",
  austria: "Austria",
  silverstone: "Gran Bretaña",
  hungary: "Hungría",
  belgium: "Bélgica",
  netherlands: "Países Bajos",
  monza: "Italia",
  azerbaijan: "Azerbaiyán",
  singapore: "Singapur",
  usa: "Austin",
  mexico: "México",
  brazil: "Brasil",
  lasvegas: "Las Vegas",
  qatar: "Catar",
  abudhabi: "Abu Dabi",
  turkey: "Estambul",
  germany: "Hockenheim",
  tuscan: "Mugello",
  malaysia: "Malasia",
  france: "Magny-Cours",
  illinois: "Estados Unidos",
  south_africa: "Kyalami",
  andalucia: "Jerez",
};

export function gameTrackByName(name) {
  return GAME_TRACKS.find((track) => track.name === name) ?? null;
}

export function gameTrackForCircuit(circuitId) {
  if (!Object.prototype.hasOwnProperty.call(CIRCUIT_TO_GAME_TRACK, circuitId)) return null;
  return gameTrackByName(CIRCUIT_TO_GAME_TRACK[circuitId]);
}
