export interface SectorEntry {
  s1?: string;
  s2?: string;
  s3?: string;
  status?: "OK" | "DSQ";
}

export interface SectorComparison {
  sector: 1 | 2 | 3;
  deltaMs: number | null;
  faster: "a" | "b" | "tie";
  cumulativeMs: number;
}

export function parseSector(text: string | null | undefined): number | null;
export function lapFromSectors(s1: string, s2: string, s3: string): string | null;
export function formatLap(totalMs: number): string;
export function sessionBests(entries?: SectorEntry[]): {
  s1: number | null;
  s2: number | null;
  s3: number | null;
  idealLap: string | null;
};
export function compareSectors(a: SectorEntry, b: SectorEntry): SectorComparison[];
