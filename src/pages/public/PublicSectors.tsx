import React, { useMemo } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { usePublicChampionship } from "./PublicLayout";
import { NumberPlate } from "@/components/NumberPlate";
import { cn } from "@/lib/utils";
import { roundLabel } from "@shared/scoring.js";
import { compareSectors, parseSector, sessionBests, formatLap } from "@shared/sectors.js";

const SECTORS = ["s1", "s2", "s3"] as const;
const formatDelta = (ms: number) => `${(ms / 1000).toFixed(3)}`;

// Comparativo de sectores de la clasificación de un Gran Premio.
const PublicSectors: React.FC = () => {
  const { code = "" } = useParams<{ code: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { drivers, races, results, getDriverById, getTeamById, getCircuitInfo } = usePublicChampionship();

  // Solo carreras con clasificación de tres sectores por piloto
  const raceOptions = useMemo(
    () => races.filter((race) =>
      (results.find((r) => r.raceId === race._id)?.qualifying ?? []).some((q) => q.s1 && q.s2 && q.s3)
    ),
    [races, results]
  );

  // "||" y no "??": un parámetro vacío (?race=) cuenta como ausente
  const raceId = searchParams.get("race") || raceOptions[raceOptions.length - 1]?._id || "";
  const withSectors = useMemo(
    () => (results.find((r) => r.raceId === raceId)?.qualifying ?? []).filter((q) => q.s1 && q.s2 && q.s3),
    [results, raceId]
  );

  const idA = searchParams.get("a") || withSectors[0]?.driverId || "";
  const idB = searchParams.get("b") || withSectors[1]?.driverId || withSectors[0]?.driverId || "";
  const entryA = withSectors.find((q) => q.driverId === idA);
  const entryB = withSectors.find((q) => q.driverId === idB);
  const comparison = entryA && entryB ? compareSectors(entryA, entryB) : [];
  const bests = useMemo(() => sessionBests(withSectors), [withSectors]);
  const cumulativeEnd = comparison.length ? comparison[comparison.length - 1].cumulativeMs : 0;

  const rows = useMemo(
    () => [...withSectors].sort((x, y) => (parseSector(x.s1) ?? 0) + (parseSector(x.s2) ?? 0) + (parseSector(x.s3) ?? 0)
      - ((parseSector(y.s1) ?? 0) + (parseSector(y.s2) ?? 0) + (parseSector(y.s3) ?? 0))),
    [withSectors]
  );

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    next.set(key, value);
    setSearchParams(next, { replace: true });
  };

  if (raceOptions.length === 0) {
    return (
      <div className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
        Aún no hay sectores cargados para ningún Gran Premio.
      </div>
    );
  }

  const driverName = (id: string) => getDriverById(id)?.name ?? "";
  const driverNumber = (id: string) => getDriverById(id)?.number ?? "-";
  const driverColor = (id: string) => getTeamById(getDriverById(id)?.teamId ?? "")?.color ?? null;
  const circuit = getCircuitInfo(races.find((r) => r._id === raceId)?.circuitId ?? "");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3">
        <select className="h-9 min-w-[12rem] rounded-md border bg-background px-3 text-sm" value={raceId} onChange={(e) => setParam("race", e.target.value)}>
          {raceOptions.map((race) => (
            <option key={race._id} value={race._id}>
              {roundLabel(race, races)} · {getCircuitInfo(race.circuitId)?.name ?? race.circuitId}
            </option>
          ))}
        </select>
        <select className="h-9 rounded-md border bg-background px-3 text-sm" value={idA} onChange={(e) => setParam("a", e.target.value)}>
          {withSectors.map((q) => <option key={q.driverId} value={q.driverId}>{driverName(q.driverId)}</option>)}
        </select>
        <select className="h-9 rounded-md border bg-background px-3 text-sm" value={idB} onChange={(e) => setParam("b", e.target.value)}>
          {withSectors.map((q) => <option key={q.driverId} value={q.driverId}>{driverName(q.driverId)}</option>)}
        </select>
      </div>

      {entryA && entryB && (
        <section className="space-y-4">
          <div className="grid grid-cols-3 items-center gap-3 rounded-lg border border-border bg-card p-4">
            <div className="flex flex-col items-center gap-2">
              <NumberPlate number={driverNumber(idA)} color={driverColor(idA)} size="lg" className="h-16 w-16 text-2xl" />
              <p className="text-center text-sm font-semibold">{driverName(idA)}</p>
              <p className="font-mono text-lg font-bold">{entryA.time}</p>
            </div>
            <div className="text-center">
              <p className="text-xs text-muted-foreground">Diferencia</p>
              <p className="font-mono text-2xl font-bold">{formatDelta(Math.abs(cumulativeEnd))}</p>
              <p className="text-xs text-muted-foreground">{cumulativeEnd >= 0 ? "a favor de " + driverName(idA) : "a favor de " + driverName(idB)}</p>
            </div>
            <div className="flex flex-col items-center gap-2">
              <NumberPlate number={driverNumber(idB)} color={driverColor(idB)} size="lg" className="h-16 w-16 text-2xl" />
              <p className="text-center text-sm font-semibold">{driverName(idB)}</p>
              <p className="font-mono text-lg font-bold">{entryB.time}</p>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            {comparison.map((sector) => {
              const keyA = SECTORS[sector.sector - 1];
              const timeA = entryA[keyA];
              const timeB = entryB[keyA];
              return (
                <div key={sector.sector} className="rounded-lg border border-border bg-card p-4">
                  <p className="text-xs font-semibold text-muted-foreground">S{sector.sector}</p>
                  <div className="mt-2 flex items-center justify-between font-mono text-lg">
                    <span className={cn("font-bold", sector.faster === "a" && "text-sector-faster", sector.faster === "b" && "text-sector-slower")}>{timeA}</span>
                    <span className="text-xs text-muted-foreground">vs</span>
                    <span className={cn("font-bold", sector.faster === "b" && "text-sector-faster", sector.faster === "a" && "text-sector-slower")}>{timeB}</span>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {sector.faster === "tie" || sector.deltaMs === null
                      ? "Empate"
                      : `${sector.faster === "a" ? driverName(idA) : driverName(idB)} por ${formatDelta(sector.deltaMs)}`}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="space-y-1 rounded-lg border border-border bg-card p-4">
            <p className="text-xs font-semibold text-muted-foreground">Diferencia acumulada</p>
            <div className="relative h-3 rounded bg-muted">
              <div
                className={cn("absolute top-0 h-3 rounded", cumulativeEnd >= 0 ? "bg-sector-faster" : "bg-sector-slower")}
                style={{ width: `${Math.min(100, Math.abs(cumulativeEnd) / 10)}%`, left: cumulativeEnd >= 0 ? 0 : "auto", right: cumulativeEnd >= 0 ? "auto" : 0 }}
              />
            </div>
            <p className="font-mono text-xs text-muted-foreground">{cumulativeEnd >= 0 ? "+" : "-"}{formatDelta(Math.abs(cumulativeEnd))} para {driverName(cumulativeEnd >= 0 ? idA : idB)}</p>
          </div>
        </section>
      )}

      <section className="overflow-x-auto rounded-lg border border-border bg-card">
        <div className="flex items-center justify-between border-b border-border p-4">
          <h2 className="font-bold">Todos los pilotos · {circuit?.name ?? ""}</h2>
          <span className="text-xs text-muted-foreground">Morado: mejor sector de la sesión</span>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-muted-foreground">
              <th className="px-3 py-2">Pos.</th>
              <th className="px-3 py-2">Piloto</th>
              {SECTORS.map((key) => <th key={key} className="px-3 py-2 text-right">{key.toUpperCase()}</th>)}
              <th className="px-3 py-2 text-right">Vuelta</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={row.driverId} className="border-b border-border/50">
                <td className="px-3 py-2 font-bold">{index + 1}</td>
                <td className="px-3 py-2">
                  <span className="flex items-center gap-2">
                    <span className="h-5 w-1 rounded-full" style={{ backgroundColor: driverColor(row.driverId) ?? "#666" }} />
                    {driverName(row.driverId)}
                  </span>
                </td>
                {SECTORS.map((key) => {
                  const value = parseSector(row[key]);
                  const isBest = value !== null && value === bests[key];
                  const diff = value !== null && bests[key] !== null ? value - bests[key] : null;
                  return (
                    <td key={key} className={cn("px-3 py-2 text-right font-mono", isBest && "font-bold text-sector-best")}>
                      <div>{row[key]}</div>
                      {!isBest && diff !== null && <div className="text-[10px] text-muted-foreground">+{formatDelta(diff)}</div>}
                    </td>
                  );
                })}
                <td className="px-3 py-2 text-right font-mono font-bold">{row.time}</td>
              </tr>
            ))}
            {bests.idealLap && (
              <tr>
                <td colSpan={2} className="px-3 py-2 text-xs text-muted-foreground">Vuelta ideal</td>
                <td colSpan={3} className="px-3 py-2 text-right font-mono text-xs">{formatLap(bests.s1! + bests.s2! + bests.s3!)}</td>
                <td className="px-3 py-2 text-right font-mono font-bold">{bests.idealLap}</td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
};

export default PublicSectors;
