import { QualifyingEntry } from "@/services/api";

// El orden de carrera y los puntos viven en shared/ para que frontend y backend usen la misma regla.
export {
  getOrderedRaceEntries,
  getOrderedRaceDriverIds,
} from "@shared/scoring.js";

export type RaceEntryStatus = "OK" | "DNF" | "DSQ";

export interface NormalizedRaceEntry {
  driverId: string;
  baseTime: string;
  status: RaceEntryStatus;
  finalSeconds: number;
}

export interface NormalizedQualifyingEntry {
  driverId: string;
  time: string;
  penaltySeconds: number;
  status: "OK" | "DSQ";
  finalSeconds: number;
}

const parseQualifyingTimeToSeconds = (value: string): number | null => {
  if (!value) return null;
  const normalized = value.trim().replace(",", ".");
  if (!normalized.includes(":")) return null;
  const [minutesPart, secondsPart] = normalized.split(":");
  const minutes = Number(minutesPart);
  const seconds = Number(secondsPart);
  if (Number.isNaN(minutes) || Number.isNaN(seconds)) return null;
  return minutes * 60 + seconds;
};

export const getOrderedQualifyingEntries = (qualifying: QualifyingEntry[]): NormalizedQualifyingEntry[] => {
  const normalized = qualifying.map((entry, index) => {
    const baseSeconds = parseQualifyingTimeToSeconds(entry.time);
    const penaltySeconds = Number(entry.penaltySeconds || 0);
    const status = entry.status || "OK";
    return {
      driverId: entry.driverId,
      time: entry.time,
      penaltySeconds,
      status,
      finalSeconds: (baseSeconds ?? 100000 + index) + penaltySeconds
    };
  });

  const ok = normalized
    .filter((entry) => entry.status === "OK")
    .sort((a, b) => a.finalSeconds - b.finalSeconds);
  const dsq = normalized.filter((entry) => entry.status === "DSQ");

  return [...ok, ...dsq];
};
