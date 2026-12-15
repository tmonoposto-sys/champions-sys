import { useMemo, useRef, useState } from "react";
import type { DragEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowUp, GripVertical, Share2, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePublicChampionship } from "../PublicLayout";
import { Panel } from "./components";
import { getDriverStandings, getRounds } from "@/utils/analytics/premium";
import { simulateRace } from "@/utils/analytics/premium-sim";
import type { SimRow } from "@/utils/analytics/premium-sim";
import {
  FASTEST_LAP_MAX_POSITION,
  FASTEST_LAP_POINTS,
  doublePointsMultiplier,
  racePointsTable,
} from "../../../../shared/scoring.js";

const FALLBACK_COLOR = "#555";

function parseList(value: string | null): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

// Solo pilotos conocidos y sin repetir; los que falten van al final, en el orden base.
function normalizeOrder(ids: string[], base: string[]): string[] {
  const known = new Set(base);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of ids) {
    if (known.has(id) && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  for (const id of base) {
    if (!seen.has(id)) out.push(id);
  }
  return out;
}

function formatChange(change: number): string {
  if (change > 0) return `▲${change}`;
  if (change < 0) return `▼${Math.abs(change)}`;
  return "=";
}

function SimTable({
  rows,
  colorOf,
  nameHeader,
  caption,
}: {
  rows: SimRow[];
  colorOf: (id: string) => string;
  nameHeader: string;
  caption: string;
}) {
  return (
    <>
      <p className="mb-2 text-xs text-muted-foreground md:hidden">Desliza →</p>
      <div className="w-full min-w-0 overflow-x-auto">
        <table className="w-full min-w-[22rem] text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted-foreground">
              <th scope="col" className="py-2 pr-2 font-semibold">Pos</th>
              <th scope="col" className="py-2 pr-2 font-semibold">{nameHeader}</th>
              <th scope="col" className="py-2 pr-2 font-semibold">Cambio</th>
              <th scope="col" className="py-2 pr-2 text-right font-semibold">GP</th>
              <th scope="col" className="py-2 text-right font-semibold">PTS</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-b border-border last:border-b-0">
                <td className="py-2 pr-2 font-bold tabular-nums text-white">{row.position}</td>
                <td className="py-2 pr-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-6 w-1 shrink-0 rounded-sm"
                      style={{ backgroundColor: colorOf(row.id) }}
                    />
                    <span className="truncate text-white">{row.name}</span>
                  </div>
                </td>
                <td
                  className={cn(
                    "py-2 pr-2 tabular-nums",
                    row.change > 0 ? "text-white" : "text-muted-foreground"
                  )}
                >
                  {formatChange(row.change)}
                </td>
                <td
                  className={cn(
                    "py-2 pr-2 text-right tabular-nums",
                    row.gained > 0 ? "text-white" : "text-muted-foreground"
                  )}
                >
                  {row.gained > 0 ? `+${row.gained}` : "0"}
                </td>
                <td className="py-2 text-right font-bold tabular-nums text-white">{row.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default function Simulador() {
  const { teams, drivers, races, results, getTeamById, getCircuitInfo } = usePublicChampionship();
  const data = useMemo(() => ({ teams, drivers, races, results }), [teams, drivers, races, results]);
  const [searchParams] = useSearchParams();

  const rounds = useMemo(() => getRounds(data), [data]);
  const target = useMemo(() => rounds.find((round) => !round.completed) ?? null, [rounds]);
  const standings = useMemo(() => getDriverStandings(data), [data]);
  const baseIds = useMemo(() => standings.map((row) => row.id), [standings]);
  const knownIds = useMemo(() => new Set(baseIds), [baseIds]);
  const driverById = useMemo(
    () => new Map(drivers.map((driver) => [driver._id, driver] as const)),
    [drivers]
  );

  const colorOfDriver = (id: string): string => {
    const driver = driverById.get(id);
    return driver?.color || getTeamById(driver?.teamId ?? "")?.color || FALLBACK_COLOR;
  };
  const colorOfTeam = (id: string): string => getTeamById(id)?.color || FALLBACK_COLOR;

  // Estado inicial: lo que venga en la URL (?orden=...&vr=...), si es válido.
  const urlOrder = useMemo(() => parseList(searchParams.get("orden")), [searchParams]);
  const urlFastest = searchParams.get("vr");
  const urlFastestValid = urlFastest !== null && knownIds.has(urlFastest);

  const [custom, setCustom] = useState<{ raceId: string; ids: string[] } | null>(() =>
    target && urlOrder.length > 0 ? { raceId: target.raceId, ids: urlOrder } : null
  );
  const [fastestOn, setFastestOn] = useState<boolean>(() => urlFastestValid);
  const [fastestPick, setFastestPick] = useState<string | null>(() =>
    urlFastestValid ? urlFastest : null
  );
  const [shareMsg, setShareMsg] = useState("");
  const dragFrom = useRef<number | null>(null);

  // Orden simulado: el personalizado si es de esta carrera; si no, la clasificación actual.
  const order = useMemo(() => {
    if (custom && target && custom.raceId === target.raceId) return normalizeOrder(custom.ids, baseIds);
    return baseIds;
  }, [custom, target, baseIds]);

  const fastestDriver =
    fastestPick && knownIds.has(fastestPick) ? fastestPick : (order[0] ?? null);

  const sim = useMemo(
    () =>
      target && order.length > 0
        ? simulateRace(data, target.raceId, order, fastestOn && fastestDriver ? fastestDriver : undefined)
        : null,
    [data, target, order, fastestOn, fastestDriver]
  );

  if (!target) {
    return (
      <Panel title="Simulador de campeonato">
        <p className="text-sm text-muted-foreground">
          {rounds.length === 0 ? "Aún no hay carreras en esta temporada." : "La temporada ya terminó."}
        </p>
      </Panel>
    );
  }

  if (order.length === 0) {
    return (
      <Panel title="Simulador de campeonato">
        <p className="text-sm text-muted-foreground">Aún no hay pilotos para simular.</p>
      </Panel>
    );
  }

  const raceFlags = {
    _id: target.raceId,
    isSprint: target.isSprint,
    isDoublePoints: target.isDoublePoints,
  };
  const pointsTable = racePointsTable(raceFlags);
  const multiplier = doublePointsMultiplier(raceFlags);
  const pointsAt = (index: number): number => (pointsTable[index] ?? 0) * multiplier;
  const fastestPoints = FASTEST_LAP_POINTS * multiplier;
  const fastestIndex = fastestDriver ? order.indexOf(fastestDriver) : -1;
  const circuitInfo = getCircuitInfo(target.circuitId);
  const circuitLabel = circuitInfo?.country || circuitInfo?.name || target.circuitId;

  const leader = sim?.drivers[0];
  const runnerUp = sim?.drivers[1];
  const leaderText = leader
    ? runnerUp && leader.points === runnerUp.points
      ? "Empate en el liderato"
      : `${leader.name} sería líder por ${leader.points - (runnerUp?.points ?? 0)} puntos`
    : "";

  const moveDriver = (from: number, to: number) => {
    if (to < 0 || to >= order.length || from === to) return;
    const next = order.slice();
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setCustom({ raceId: target.raceId, ids: next });
  };

  const resetOrder = () => setCustom(null);

  const onDragStart = (index: number) => (event: DragEvent<HTMLLIElement>) => {
    dragFrom.current = index;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", order[index]);
  };

  const onDrop = (index: number) => (event: DragEvent<HTMLLIElement>) => {
    event.preventDefault();
    if (dragFrom.current !== null) moveDriver(dragFrom.current, index);
    dragFrom.current = null;
  };

  const shareScenario = async () => {
    const params = new URLSearchParams(searchParams);
    params.set("orden", order.join(","));
    if (fastestOn && fastestDriver) params.set("vr", fastestDriver);
    else params.delete("vr");
    const url = new URL(window.location.href);
    url.search = params.toString().replace(/%2C/gi, ",");
    const link = url.toString();

    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: "Simulador de campeonato", url: link });
        setShareMsg("Enlace compartido.");
        return;
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }

    try {
      await navigator.clipboard.writeText(link);
      setShareMsg("Enlace copiado.");
    } catch {
      setShareMsg("No se pudo copiar. Copia el enlace de la barra de direcciones.");
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">
            {`GP de ${circuitLabel} · Ronda ${target.round} de ${rounds.length}`}
          </p>
          <h1 className="text-2xl font-bold text-white">Simulador de campeonato</h1>
        </div>
        <div className="flex flex-col gap-2 md:items-end">
          <p
            role="status"
            className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm text-white"
          >
            <Trophy className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{leaderText}</span>
          </p>
          <button
            type="button"
            onClick={shareScenario}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-border bg-card px-4 text-sm font-semibold text-white hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            Compartir este escenario
          </button>
          {shareMsg && (
            <span role="status" aria-live="polite" className="text-xs text-muted-foreground">
              {shareMsg}
            </span>
          )}
        </div>
      </header>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:items-start">
        <Panel title="Tu resultado imaginado">
          <p className="mb-3 text-sm text-muted-foreground">
            Arrastra un piloto o usa Subir y Bajar para cambiar su puesto de llegada.
          </p>
          <ol aria-label="Orden de llegada simulado" className="flex flex-col gap-2">
            {order.map((id, index) => {
              const driver = driverById.get(id);
              const points = pointsAt(index);
              return (
                <li
                  key={id}
                  draggable
                  onDragStart={onDragStart(index)}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={onDrop(index)}
                  className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-background px-2 py-1 sm:flex-nowrap"
                >
                  <span
                    aria-hidden="true"
                    className="flex h-12 w-8 shrink-0 cursor-grab items-center justify-center text-muted-foreground"
                  >
                    <GripVertical className="h-5 w-5" />
                  </span>
                  <span className="w-10 shrink-0 text-sm font-bold tabular-nums text-white">
                    {`P${index + 1}`}
                  </span>
                  <span
                    aria-hidden="true"
                    className="h-8 w-1 shrink-0 rounded-sm"
                    style={{ backgroundColor: colorOfDriver(id) }}
                  />
                  <span className="min-w-0 flex-1 truncate text-sm text-white">
                    {`#${driver?.number ?? "-"} ${driver?.name ?? id}`}
                  </span>
                  <span
                    className={cn(
                      "shrink-0 text-sm font-bold tabular-nums",
                      points > 0 ? "text-white" : "text-muted-foreground"
                    )}
                  >
                    {`${points} pts`}
                  </span>
                  <div className="flex w-full min-w-0 gap-2 sm:w-auto sm:shrink-0">
                    <button
                      type="button"
                      onClick={() => moveDriver(index, index - 1)}
                      disabled={index === 0}
                      className="inline-flex min-h-12 min-w-12 flex-1 items-center justify-center gap-1 rounded-md border border-border px-3 text-xs font-semibold text-white hover:bg-muted disabled:cursor-not-allowed disabled:text-muted-foreground disabled:hover:bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary sm:flex-none"
                    >
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                      Subir
                    </button>
                    <button
                      type="button"
                      onClick={() => moveDriver(index, index + 1)}
                      disabled={index === order.length - 1}
                      className="inline-flex min-h-12 min-w-12 flex-1 items-center justify-center gap-1 rounded-md border border-border px-3 text-xs font-semibold text-white hover:bg-muted disabled:cursor-not-allowed disabled:text-muted-foreground disabled:hover:bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary sm:flex-none"
                    >
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                      Bajar
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>

          <div className="mt-4 flex flex-col gap-2">
            <label className="flex min-h-12 items-center gap-3 text-sm text-white">
              <input
                type="checkbox"
                checked={fastestOn}
                onChange={(event) => setFastestOn(event.target.checked)}
                className="h-5 w-5 shrink-0 accent-[#FF0000]"
              />
              {`Vuelta rápida (+${fastestPoints} ${fastestPoints === 1 ? "pt" : "pts"})`}
            </label>
            {fastestOn && (
              <>
                <select
                  aria-label="Piloto con la vuelta rápida"
                  value={fastestDriver ?? ""}
                  onChange={(event) => setFastestPick(event.target.value)}
                  className="h-12 w-full rounded-md border border-border bg-background px-3 text-sm text-white"
                >
                  {order.map((id) => {
                    const driver = driverById.get(id);
                    return (
                      <option key={id} value={id}>
                        {`#${driver?.number ?? "-"} ${driver?.name ?? id}`}
                      </option>
                    );
                  })}
                </select>
                {fastestIndex >= FASTEST_LAP_MAX_POSITION && (
                  <p className="text-xs text-muted-foreground">
                    {`Solo suma si termina entre los ${FASTEST_LAP_MAX_POSITION} primeros: ahora termina P${fastestIndex + 1}.`}
                  </p>
                )}
              </>
            )}
            <button
              type="button"
              onClick={resetOrder}
              disabled={!custom}
              className="inline-flex min-h-12 items-center justify-center rounded-md border border-border px-4 text-sm font-semibold text-white hover:bg-muted disabled:cursor-not-allowed disabled:text-muted-foreground disabled:hover:bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              Volver a la clasificación actual
            </button>
          </div>
        </Panel>

        <div className="flex min-w-0 flex-col gap-4">
          <Panel title="Pilotos después del GP">
            {sim && (
              <SimTable
                rows={sim.drivers}
                colorOf={colorOfDriver}
                nameHeader="Piloto"
                caption="Pilotos después del GP simulado"
              />
            )}
          </Panel>
          <Panel title="Constructores después del GP">
            {sim && (
              <SimTable
                rows={sim.teams}
                colorOf={colorOfTeam}
                nameHeader="Escudería"
                caption="Constructores después del GP simulado"
              />
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
