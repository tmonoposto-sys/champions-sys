const API_URL = import.meta.env.VITE_API_URL || '/api';

interface ApiResponse<T = unknown> {
  data?: T;
  error?: string;
  // Cuerpo completo de un error (por ejemplo, los ids empatados al cerrar una temporada)
  details?: unknown;
}

async function callApi<T>(collection: string, action: string, body: Record<string, unknown> = {}): Promise<ApiResponse<T>> {
  try {
    const response = await fetch(`${API_URL}/${collection}/${action}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const data = await response.json();

    if (!response.ok) {
      return { error: data.error || "Error en la solicitud", details: data };
    }

    return { data };
  } catch (error) {
    console.error("API Error:", error);
    return { error: error instanceof Error ? error.message : "Error de conexión" };
  }
}

// Championships
export const loginChampionship = (username: string, code: string) =>
  callApi<{ success: boolean; championship: { code: string; name: string } }>("championships", "login", { username, code });

export const getChampionship = (code: string) =>
  callApi<{ code: string; name: string }>("championships", "get", { code });

export const createChampionship = (name: string, adminUsername: string) =>
  callApi<{ success: boolean; id: string; code: string }>("championships", "create", {
    adminKey: import.meta.env.VITE_SUPER_ADMIN_KEY,
    name,
    adminUsername,
  });

export const updateUsername = (code: string, currentUsername: string, newUsername: string) =>
  callApi<{ success: boolean }>("championships", "updateUsername", { code, currentUsername, newUsername });

export const resetChampionshipData = (code: string, username: string, target: "results" | "races" | "drivers" | "teams" | "all") =>
  callApi<{ success: boolean; deleted: Record<string, number> }>("championships", "resetData", { code, username, target });

// Teams
// Sin seasonId el servidor usa la temporada en curso; con él, una temporada anterior.
export const listTeams = (code: string, seasonId?: string) =>
  callApi<Team[]>("teams", "list", { code, seasonId });

export const createTeam = (code: string, name: string, color: string) =>
  callApi("teams", "create", { code, name, color });

export const updateTeam = (id: string, name: string, color: string) =>
  callApi("teams", "update", { id, name, color });

export const deleteTeam = (id: string) =>
  callApi("teams", "delete", { id });

// Drivers
export const listDrivers = (code: string, seasonId?: string) =>
  callApi<Driver[]>("drivers", "list", { code, seasonId });

export const createDriver = (code: string, name: string, teamId: string, number: number, estado: string, color?: string) =>
  callApi("drivers", "create", { code, name, teamId, number, estado, color });

export const updateDriver = (id: string, name: string, teamId: string, number: number, estado: string, color?: string) =>
  callApi("drivers", "update", { id, name, teamId, number, estado, color });

export const deleteDriver = (id: string) =>
  callApi("drivers", "delete", { id });

// Races
export const listRaces = (code: string, seasonId?: string) =>
  callApi<Race[]>("races", "list", { code, seasonId });

export const createRace = (code: string, circuitId: string, order: number, isSprint: boolean, isRain: boolean, isDoublePoints = false, isPreseason = false, startDate = "", endDate = "") =>
  callApi("races", "create", { code, circuitId, order, isSprint, isRain, isDoublePoints, isPreseason, startDate, endDate });

export const updateRace = (id: string, circuitId: string, order: number, isSprint: boolean, isRain: boolean, isDoublePoints = false, isPreseason = false, startDate = "", endDate = "") =>
  callApi("races", "update", { id, circuitId, order, isSprint, isRain, isDoublePoints, isPreseason, startDate, endDate });

export const deleteRace = (id: string) =>
  callApi("races", "delete", { id });

// Results
export const listResults = (code: string, seasonId?: string) =>
  callApi<RaceResult[]>("results", "list", { code, seasonId });

// Temporadas
export interface SeasonSummary {
  id: string;
  number: number;
  name: string;
  status: "active" | "closed";
  registrationOpen: boolean;
  champion: { driverId: string; personId: string; name: string; number: number; teamName: string; points: number; wins: number } | null;
  constructorChampion: { teamId: string; name: string; points: number; wins: number } | null;
  closedAt: string | null;
  // Ajustes fijos del torneo: id de ajuste -> valor en unidades de juego
  fixedSetup?: Record<string, number>;
  // Máximos del torneo: id de ajuste -> valor máximo en unidades de juego (el piloto puede usar ese valor o uno menor)
  maxSetup?: Record<string, number>;
}

export const listSeasons = (code: string) =>
  callApi<SeasonSummary[]>("seasons", "list", { code });

export const setFixedSetup = (
  code: string,
  username: string,
  fixedSetup: Record<string, number>,
  maxSetup: Record<string, number>,
) =>
  callApi<{ success: boolean; fixedSetup: Record<string, number>; maxSetup?: Record<string, number> }>(
    "seasons", "setFixedSetup", { code, username, fixedSetup, maxSetup }
  );

export const closeSeason = (code: string, username: string, championDriverId?: string) =>
  callApi<{ success: boolean; champion: SeasonSummary["champion"]; constructorChampion: SeasonSummary["constructorChampion"] }>(
    "seasons", "close", { code, username, championDriverId }
  );

export const reopenSeason = (code: string, username: string, seasonId: string) =>
  callApi<{ success: boolean }>("seasons", "reopen", { code, username, seasonId });

// Inscripción de pilotos (enlace público)
export interface RegistrationInfo {
  championshipName: string;
  seasonName: string;
  open: boolean;
  teams: Array<{ id: string; name: string; color: string; titulares: number; reservas: number }>;
  taken: Array<{ number: number; name: string }>;
  championName: string | null;
  maxTitulares: number;
}

export const getRegistrationInfo = (code: string) =>
  callApi<RegistrationInfo>("registration", "info", { code });

export const submitRegistration = (payload: { code: string; name: string; teamId: string; number: number; color: string }) =>
  callApi<{ success: boolean; id: string; estado: "Titular" | "Reserva" }>("registration", "submit", payload);

export const setRegistration = (code: string, username: string, open: boolean) =>
  callApi<{ success: boolean; registrationOpen: boolean }>("seasons", "setRegistration", { code, username, open });

export const createSeason = (code: string, username: string, teamIds: string[], driverIds: string[], championUsesNumberOne: boolean) =>
  callApi<{ success: boolean; id: string; number: number }>("seasons", "create", {
    code, username, teamIds, driverIds, championUsesNumberOne,
  });

export const getRaceResult = (code: string, raceId: string) =>
  callApi<RaceResult>("results", "get", { code, raceId });

export const saveQualifyingResult = (code: string, raceId: string, qualifying: QualifyingEntry[]) =>
  callApi("results", "saveQualifying", { code, raceId, qualifying });

export const saveRaceResult = (
  code: string,
  raceId: string,
  race: string[],
  fastestLap?: string,
  raceEntries?: RaceEntry[]
) => callApi("results", "saveRace", { code, raceId, race, fastestLap, raceEntries });

// Corrige la escudería de pilotos en una carrera ya cargada (no afecta a sus otras carreras)
export const setResultTeams = (code: string, username: string, raceId: string, teamByDriver: Record<string, string>) =>
  callApi("results", "setTeams", { code, username, raceId, teamByDriver });

// Circuits (custom per championship)
export const listCustomCircuits = (code: string) =>
  callApi<CustomCircuit[]>("circuits", "list", { code });

export const createCustomCircuit = (code: string, name: string, circuit: string, country: string, flag: string) =>
  callApi("circuits", "create", { code, name, circuit, country, flag });

export const updateCustomCircuit = (id: string, name: string, circuit: string, country: string, flag: string) =>
  callApi("circuits", "update", { id, name, circuit, country, flag });

export const deleteCustomCircuit = (id: string) =>
  callApi("circuits", "delete", { id });

// Types
export interface CustomCircuit {
  _id: string;
  championshipCode: string;
  name: string;
  circuit: string;
  country: string;
  flag: string;
}

export interface Team {
  _id: string;
  championshipCode: string;
  name: string;
  color: string;
}

export interface Driver {
  _id: string;
  championshipCode: string;
  name: string;
  teamId: string;
  number: number;
  estado: string;
  // Color personal de la placa (#RRGGBB). Si no lo tiene, se usa el de su escudería.
  color?: string | null;
  personId?: string;
  seasonId?: string;
}

export interface Race {
  _id: string;
  championshipCode: string;
  circuitId: string;
  order: number;
  isSprint: boolean;
  isRain: boolean;
  isDoublePoints?: boolean;
  // Solo para registrar tiempos: no puntúa ni cuenta en indicadores
  isPreseason?: boolean;
  // AAAA-MM-DD; endDate solo para carreras de más de un día
  startDate?: string | null;
  endDate?: string | null;
}

export interface QualifyingEntry {
  driverId: string;
  time: string;
  penaltySeconds?: number;
  status?: "OK" | "DSQ";
}

export interface RaceEntry {
  driverId: string;
  baseTime: string;
  status: "OK" | "DNF" | "DSQ";
}

export interface RaceResult {
  _id?: string;
  championshipCode: string;
  raceId: string;
  qualifying: QualifyingEntry[];
  race: string[];
  raceEntries?: RaceEntry[];
  fastestLap?: string;
  // Escudería de cada piloto en esta carrera (se congela al guardar el resultado)
  teamByDriver?: Record<string, string>;
}
