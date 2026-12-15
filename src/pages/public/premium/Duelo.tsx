import { useMemo, useState, type ReactElement } from "react";
import { useSearchParams } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { cn } from "@/lib/utils";
import type { Driver, Team } from "@/services/api";
import {
  getDriverRounds,
  getDriverStandings,
  getHeadToHead,
  getPointsByRound,
  getPositionsGained,
  getRounds,
  getTeamStandings,
} from "@/utils/analytics/premium";
import { getTeamDuel } from "@/utils/analytics/premium-sim";
import { usePublicChampionship } from "../PublicLayout";
import { DriverPlate, Panel, ScoreRow, ShareBar } from "./components";

type Mode = "pilotos" | "companeros" | "escuderias";
type Alcance = "todo" | "ultimas5";

const MODES: Array<{ value: Mode; label: string }> = [
  { value: "pilotos", label: "Piloto vs Piloto" },
  { value: "companeros", label: "Compañeros" },
  { value: "escuderias", label: "Escuderías" },
];

const OUT_STATUS = ["DNF", "DSQ", "DNS"];

// "R02 · CAN": número de ronda y primeras tres letras del país.
function roundLabel(round: number, country: string | undefined): string {
  const code = country ? country.slice(0, 3).toUpperCase() : "—";
  return `R${String(round).padStart(2, "0")} · ${code}`;
}

// Texto oscuro sobre colores claros y blanco sobre los oscuros (mismo criterio que ShareBar).
function textOn(hex: string): string {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!match) return "#FFFFFF";
  const n = parseInt(match[1], 16);
  const luminance = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return luminance > 0.6 ? "#121212" : "#FFFFFF";
}

// "P1 / P2", "P1 / DNF", "— / DNS". Sin salida conocida se muestra "—".
function startFinish(grid: number | null, finish: number | null, status: string): string {
  const start = status === "DNS" || grid === null ? "—" : `P${grid}`;
  const end = OUT_STATUS.includes(status) ? status : finish === null ? "—" : `P${finish}`;
  return `${start} / ${end}`;
}

// Mejor salida / mejor llegada de una escudería en una ronda ("P2 / P1" o "—").
function bestText(grid: number | null, finish: number | null): string {
  return `${grid === null ? "—" : `P${grid}`} / ${finish === null ? "—" : `P${finish}`}`;
}

type DriverSlot = { driverId: string; points: number; position: number };

// Puntos de una ronda; un DNF/DSQ/DNS se escribe como tal, nunca como 0.
function pointsText(status: string, points: number): string {
  return OUT_STATUS.includes(status) ? status : String(points);
}

// Mapa ronda -> estado (OK, DNF, DSQ, DNS) de un piloto en las rondas completadas.
function statusByRound(
  data: Parameters<typeof getDriverRounds>[0],
  driverId: string | undefined
): Map<number, string> {
  if (!driverId) return new Map();
  return new Map(getDriverRounds(data, driverId).map((round) => [round.round, round.status] as const));
}

type ChartRow = {
  label: string;
  a: number;
  b: number;
  statusA: string;
  statusB: string;
};

// Etiqueta sobre cada barra: el valor, o DNF/DSQ/DNS si el piloto no puntuó por eso.
function barValueLabel(rows: ChartRow[], side: "a" | "b"): (props: {
  x?: number | string;
  y?: number | string;
  width?: number | string;
  index?: number;
}) => ReactElement {
  return function BarValueLabel(props) {
    const row = props.index === undefined ? undefined : rows[props.index];
    if (!row) return <g />;
    const status = side === "a" ? row.statusA : row.statusB;
    const value = side === "a" ? row.a : row.b;
    const x = Number(props.x ?? 0) + Number(props.width ?? 0) / 2;
    const y = Number(props.y ?? 0) - 6;
    return (
      <text x={x} y={y} textAnchor="middle" fill="#FAFAFA" fontSize={12} fontWeight={700}>
        {pointsText(status, value)}
      </text>
    );
  };
}

function FaceSide({
  driver,
  teamName,
  color,
  align,
}: {
  driver: Driver | undefined;
  teamName: string;
  color: string;
  align: "left" | "right";
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col items-center gap-2 text-center md:flex-row md:gap-3 md:text-left",
        align === "right" && "md:flex-row-reverse md:text-right"
      )}
    >
      <DriverPlate number={driver?.number ?? 0} color={color} size="lg" />
      <div className="min-w-0">
        <p className="truncate text-lg font-bold text-white">{driver?.name ?? "—"}</p>
        <p className="truncate text-sm text-muted-foreground">{teamName}</p>
      </div>
    </div>
  );
}

export default function Duelo() {
  const { teams, drivers, races, results, getTeamById, getDriverById, getCircuitInfo } = usePublicChampionship();
  const [searchParams, setSearchParams] = useSearchParams();
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");

  const data = useMemo(() => ({ teams, drivers, races, results }), [teams, drivers, races, results]);

  const driverStandings = useMemo(() => getDriverStandings(data), [data]);
  const teamStandings = useMemo(() => getTeamStandings(data), [data]);
  const roundInfos = useMemo(() => getRounds(data), [data]);
  const hasCompleted = roundInfos.some((round) => round.completed);

  const modeParam = searchParams.get("mode");
  const mode: Mode = MODES.some((item) => item.value === modeParam) ? (modeParam as Mode) : "pilotos";
  const alcance: Alcance = searchParams.get("alcance") === "ultimas5" ? "ultimas5" : "todo";
  const lastN = alcance === "ultimas5" ? 5 : undefined;

  const pilotIds = driverStandings.map((row) => row.id);
  const teamIds = teamStandings.map((row) => row.id);

  // Parámetro válido de la lista, o el de la posición por defecto del ranking.
  const pick = (param: string | null, ids: string[], fallbackIndex: number): string | undefined =>
    param && ids.includes(param) ? param : ids[fallbackIndex];

  const driverTeamId = (driverId: string | undefined) => (driverId ? getDriverById(driverId)?.teamId : undefined);
  const teamName = (teamId: string | null | undefined) => (teamId ? getTeamById(teamId)?.name ?? "" : "");
  const colorOfDriver = (driverId: string | undefined) => {
    const driver = driverId ? getDriverById(driverId) : undefined;
    return driver?.color || getTeamById(driver?.teamId ?? "")?.color || "#555555";
  };

  // Selección según el modo. En "companeros", el parámetro `a` guarda la escudería.
  let driverA: string | undefined;
  let driverB: string | undefined;
  let teamId: string | undefined;
  let companerosOk = true;

  if (mode === "pilotos") {
    driverA = pick(searchParams.get("a"), pilotIds, 0);
    driverB = pick(searchParams.get("b"), pilotIds, 1);
  } else if (mode === "companeros") {
    const topTeam = driverTeamId(pilotIds[0]);
    const defaultTeam = topTeam && teamIds.includes(topTeam) ? topTeam : teamIds[0];
    const param = searchParams.get("a");
    teamId = param && teamIds.includes(param) ? param : defaultTeam;
    const teamDrivers = driverStandings.filter((row) => driverTeamId(row.id) === teamId).map((row) => row.id);
    driverA = teamDrivers[0];
    driverB = teamDrivers[1];
    companerosOk = teamDrivers.length >= 2;
  }

  const teamA = mode === "escuderias" ? pick(searchParams.get("a"), teamIds, 0) : undefined;
  const teamB = mode === "escuderias" ? pick(searchParams.get("b"), teamIds, 1) : undefined;

  const isPilotDuel = mode === "pilotos" || mode === "companeros";
  const canCompare = isPilotDuel && companerosOk && !!driverA && !!driverB && driverA !== driverB;

  const h2h = useMemo(
    () => (canCompare && driverA && driverB ? getHeadToHead(data, driverA, driverB, lastN) : null),
    [canCompare, data, driverA, driverB, lastN]
  );
  const pointsA = useMemo(() => (canCompare && driverA ? getPointsByRound(data, driverA) : []), [canCompare, data, driverA]);
  const pointsB = useMemo(() => (canCompare && driverB ? getPointsByRound(data, driverB) : []), [canCompare, data, driverB]);
  const statusA = useMemo(() => statusByRound(data, canCompare ? driverA : undefined), [data, canCompare, driverA]);
  const statusB = useMemo(() => statusByRound(data, canCompare ? driverB : undefined), [data, canCompare, driverB]);
  const positionsGained = useMemo(
    () => (mode === "companeros" ? getPositionsGained(data).filter((row) => row.best && row.total > 0).slice(0, 5) : []),
    [data, mode]
  );

  const canCompareTeams = mode === "escuderias" && !!teamA && !!teamB && teamA !== teamB;
  const duel = useMemo(
    () => (canCompareTeams && teamA && teamB ? getTeamDuel(data, teamA, teamB) : null),
    [canCompareTeams, data, teamA, teamB]
  );

  const setParams = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    setSearchParams(next, { replace: true });
  };

  const changeMode = (value: Mode) => setParams({ mode: value, a: null, b: null });

  const chartRows: ChartRow[] = [];
  if (h2h) {
    const pairs = pointsA
      .map((pa, index) => ({ pa, pb: pointsB[index] }))
      .filter(({ pa }) => pa.points !== null);
    const scoped = lastN ? pairs.slice(-lastN) : pairs;
    for (const { pa, pb } of scoped) {
      chartRows.push({
        label: roundLabel(pa.round, getCircuitInfo(pa.circuitId)?.country),
        a: pa.points ?? 0,
        b: pb?.points ?? 0,
        statusA: statusA.get(pa.round) ?? "DNS",
        statusB: statusB.get(pa.round) ?? "DNS",
      });
    }
  }

  const nameA = driverA ? getDriverById(driverA)?.name ?? "" : "";
  const nameB = driverB ? getDriverById(driverB)?.name ?? "" : "";
  const numberA = driverA ? getDriverById(driverA)?.number ?? 0 : 0;
  const numberB = driverB ? getDriverById(driverB)?.number ?? 0 : 0;
  const colorA = colorOfDriver(driverA);
  const colorB = colorOfDriver(driverB);

  const teamAObj = teamA ? getTeamById(teamA) : undefined;
  const teamBObj = teamB ? getTeamById(teamB) : undefined;

  const copyLink = async () => {
    const url = window.location.href;
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({ title: "Duelo", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopyState("copied");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setCopyState("error");
    }
  };

  const renderPilotDuel = () => {
    if (!h2h || !driverA || !driverB) return null;
    const gap = h2h.avgQualiGap;
    const gapText =
      gap === null
        ? null
        : gap === 0
          ? "Diferencia media a una vuelta: 0.000 (empate)"
          : `Diferencia media a una vuelta: ${Math.abs(gap).toFixed(3)} a favor de ${gap < 0 ? nameA : nameB}`;

    const scoreboard = (
      <div>
        <ScoreRow label="Clasificación" a={h2h.qualifying[0]} b={h2h.qualifying[1]} />
        <ScoreRow label="Carrera" a={h2h.race[0]} b={h2h.race[1]} />
        <ScoreRow label="Puntos" a={h2h.points[0]} b={h2h.points[1]} />
        <ScoreRow label="Vueltas rápidas" a={h2h.fastestLaps[0]} b={h2h.fastestLaps[1]} />
        {gapText && <p className="mt-3 text-sm text-muted-foreground">{gapText}</p>}
      </div>
    );

    const teamOfA = teamName(driverTeamId(driverA));
    const teamOfB = teamName(driverTeamId(driverB));

    return (
      <>
        <Panel title="Cara a cara">
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)] md:items-center">
            <FaceSide driver={getDriverById(driverA)} teamName={teamOfA} color={colorA} align="left" />
            {scoreboard}
            <FaceSide driver={getDriverById(driverB)} teamName={teamOfB} color={colorB} align="right" />
          </div>
          {mode === "companeros" && (
            <div className="mt-5">
              <p className="mb-2 text-sm font-bold text-white">Aporte a la escudería</p>
              <ShareBar
                left={{ label: nameA, value: h2h.points[0], color: colorA }}
                right={{ label: nameB, value: h2h.points[1], color: colorB }}
              />
            </div>
          )}
        </Panel>

        <Panel title="Puntos por ronda">
          {chartRows.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aún no hay puntos para comparar.</p>
          ) : (
            <>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartRows} margin={{ top: 24, right: 8, left: 8, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="#333333" />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: "#999999", fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      interval={0}
                    />
                    <Tooltip
                      cursor={{ fill: "#292929" }}
                      contentStyle={{ backgroundColor: "#1F1F1F", border: "1px solid #333333", color: "#FAFAFA" }}
                    />
                    <Legend wrapperStyle={{ color: "#FAFAFA", fontSize: 12 }} />
                    <Bar dataKey="a" name={nameA} fill={colorA} isAnimationActive={false}>
                      <LabelList content={barValueLabel(chartRows, "a")} />
                    </Bar>
                    <Bar dataKey="b" name={nameB} fill={colorB} isAnimationActive={false}>
                      <LabelList content={barValueLabel(chartRows, "b")} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <details className="mt-3">
                <summary className="inline-flex min-h-12 cursor-pointer items-center text-sm font-bold text-white">
                  Ver como tabla
                </summary>
                <div className="mt-2">
                  <p className="mb-1 text-xs text-muted-foreground md:hidden">Desliza →</p>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[320px] text-sm">
                      <thead>
                        <tr className="border-b border-border text-left text-xs text-muted-foreground">
                          <th className="py-2 pr-3 font-normal">Ronda</th>
                          <th className="py-2 pr-3 text-right font-normal">{nameA}</th>
                          <th className="py-2 text-right font-normal">{nameB}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {chartRows.map((row) => (
                          <tr key={row.label} className="border-b border-border last:border-b-0">
                            <td className="py-2 pr-3 text-white">{row.label}</td>
                            <td className="py-2 pr-3 text-right font-bold tabular-nums text-white">
                              {pointsText(row.statusA, row.a)}
                            </td>
                            <td className="py-2 text-right font-bold tabular-nums text-white">
                              {pointsText(row.statusB, row.b)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </details>
            </>
          )}
        </Panel>

        <Panel title="Ronda por ronda">
          <p className="mb-2 text-sm text-muted-foreground md:hidden">Desliza →</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="py-2 pr-3 font-normal">Ronda</th>
                  <th className="py-2 pr-3 font-normal">{nameA} (salida / llegada)</th>
                  <th className="py-2 pr-3 font-normal">{nameB} (salida / llegada)</th>
                  <th className="py-2 font-normal">Delante</th>
                </tr>
              </thead>
              <tbody>
                {h2h.rows.map((row) => (
                  <tr key={row.round} className="border-b border-border last:border-b-0">
                    <td className="py-2 pr-3 text-white">
                      {roundLabel(row.round, getCircuitInfo(row.circuitId)?.country)}
                    </td>
                    <td className="py-2 pr-3 tabular-nums text-white">
                      {startFinish(row.aGrid, row.aFinish, row.aStatus)}
                    </td>
                    <td className="py-2 pr-3 tabular-nums text-white">
                      {startFinish(row.bGrid, row.bFinish, row.bStatus)}
                    </td>
                    <td className="py-2">
                      {row.ahead === "a" ? (
                        <span
                          className="inline-flex rounded px-2 py-1 text-xs font-bold"
                          style={{ backgroundColor: colorA, color: textOn(colorA) }}
                        >
                          #{numberA}
                        </span>
                      ) : row.ahead === "b" ? (
                        <span
                          className="inline-flex rounded px-2 py-1 text-xs font-bold"
                          style={{ backgroundColor: colorB, color: textOn(colorB) }}
                        >
                          #{numberB}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        {mode === "companeros" && positionsGained.length > 0 && (
          <Panel title="Remontadas de la temporada">
            <ol className="flex flex-col">
              {positionsGained.map((row) => {
                const driver = getDriverById(row.driverId);
                const best = row.best;
                const country = best ? getCircuitInfo(best.circuitId)?.country ?? "—" : "—";
                return (
                  <li key={row.driverId} className="flex min-h-12 items-center gap-3 border-b border-border py-2 last:border-b-0">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold text-white">
                        #{driver?.number} {driver?.name}
                      </p>
                      {best && (
                        <p className="text-xs text-muted-foreground tabular-nums">
                          Mejor: P{best.from} → P{best.to} en {country}
                        </p>
                      )}
                    </div>
                    <span className="font-bold tabular-nums text-white">+{row.total}</span>
                  </li>
                );
              })}
            </ol>
          </Panel>
        )}
      </>
    );
  };

  const renderTeamDuel = () => {
    if (!duel || !teamAObj || !teamBObj) return null;
    const colorTeamA = teamAObj.color || "#555555";
    const colorTeamB = teamBObj.color || "#555555";
    const driversText = (teamId: string) =>
      driverStandings
        .filter((row) => driverTeamId(row.id) === teamId)
        .map((row) => {
          const driver = getDriverById(row.id);
          return `#${driver?.number ?? "—"} ${driver?.name ?? ""}`;
        })
        .join(", ");

    const block = (team: Team, color: string) => (
      <div className="min-w-0 overflow-hidden rounded-lg border border-border">
        <div className="h-2 w-full" style={{ backgroundColor: color }} />
        <div className="p-3">
          <p className="truncate text-lg font-bold text-white">{team.name}</p>
          <p className="text-sm text-muted-foreground">{driversText(team._id) || "Sin pilotos"}</p>
        </div>
      </div>
    );

    const teamPointsTotal = (side: DriverSlot[]) => side.reduce((sum, driver) => sum + driver.points, 0);

    const driverRow = (driverId: string, points: number, position: number, teamColor: string, total: number) => {
      const driver = getDriverById(driverId);
      const driverColor = driver?.color || teamColor;
      const share = total > 0 ? Math.round((points / total) * 100) : 0;
      return (
        <li key={driverId} className="flex min-h-12 items-center gap-3 border-b border-border py-2 last:border-b-0">
          <DriverPlate number={driver?.number ?? 0} color={driverColor} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold text-white">{driver?.name ?? "—"}</p>
            <p className="text-xs text-muted-foreground tabular-nums">
              {position > 0 ? `P${position}` : "—"} · {points} pts
            </p>
            <div
              className="mt-1 h-1 w-full overflow-hidden rounded-sm bg-surface-raised"
              role="img"
              aria-label={`${share} % de los puntos de la escudería`}
            >
              <div className="h-full" style={{ width: `${share}%`, backgroundColor: driverColor }} />
            </div>
          </div>
        </li>
      );
    };

    const pointsTotalA = teamPointsTotal(duel.drivers.a);
    const pointsTotalB = teamPointsTotal(duel.drivers.b);

    return (
      <>
        <Panel title="Cara a cara">
          <div className="grid gap-4 md:grid-cols-2">
            {block(teamAObj, colorTeamA)}
            {block(teamBObj, colorTeamB)}
          </div>
          <div className="mt-5">
            <ScoreRow label="Puntos" a={duel.points[0]} b={duel.points[1]} />
            <ScoreRow label="Victorias" a={duel.wins[0]} b={duel.wins[1]} />
            <ScoreRow label="Podios" a={duel.podiums[0]} b={duel.podiums[1]} />
            <ScoreRow label="Mejor clasificada" a={duel.bestQualified[0]} b={duel.bestQualified[1]} />
            <ScoreRow label="Mejor llegada" a={duel.bestFinish[0]} b={duel.bestFinish[1]} />
            <ScoreRow label="Dobles en puntos" a={duel.doublePoints[0]} b={duel.doublePoints[1]} />
            <ScoreRow label="Abandonos" a={duel.dnfs[0]} b={duel.dnfs[1]} lowerIsBetter />
          </div>
          <div className="mt-5">
            <p className="mb-2 text-sm font-bold text-white">Reparto de puntos entre las dos</p>
            <ShareBar
              left={{ label: teamAObj.name, value: duel.points[0], color: colorTeamA }}
              right={{ label: teamBObj.name, value: duel.points[1], color: colorTeamB }}
            />
          </div>
        </Panel>

        <Panel title="Ronda por ronda">
          {duel.rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aún no hay carreras completadas.</p>
          ) : (
            <>
              <p className="mb-2 text-xs text-muted-foreground md:hidden">Desliza →</p>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs text-muted-foreground">
                      <th className="py-2 pr-3 font-normal">Ronda</th>
                      <th className="py-2 pr-3 font-normal">{teamAObj.name} (mejor salida / llegada)</th>
                      <th className="py-2 pr-3 font-normal">{teamBObj.name} (mejor salida / llegada)</th>
                      <th className="py-2 pr-3 text-right font-normal">Puntos</th>
                      <th className="py-2 font-normal">Ganó</th>
                    </tr>
                  </thead>
                  <tbody>
                    {duel.rows.map((row) => {
                      const winner = row.ahead === "a" ? teamAObj : row.ahead === "b" ? teamBObj : null;
                      const winnerColor = row.ahead === "a" ? colorTeamA : colorTeamB;
                      return (
                        <tr key={row.round} className="border-b border-border last:border-b-0">
                          <td className="py-2 pr-3 text-white">
                            {roundLabel(row.round, getCircuitInfo(row.circuitId)?.country)}
                          </td>
                          <td className="py-2 pr-3 tabular-nums text-white">{bestText(row.aBestGrid, row.aBestFinish)}</td>
                          <td className="py-2 pr-3 tabular-nums text-white">{bestText(row.bBestGrid, row.bBestFinish)}</td>
                          <td className="py-2 pr-3 text-right font-bold tabular-nums text-white">
                            {row.aPoints > 0 ? `+${row.aPoints}` : row.aPoints} /{" "}
                            {row.bPoints > 0 ? `+${row.bPoints}` : row.bPoints}
                          </td>
                          <td className="py-2">
                            {winner ? (
                              <span
                                className="inline-flex rounded px-2 py-1 text-xs font-bold uppercase"
                                style={{ backgroundColor: winnerColor, color: textOn(winnerColor) }}
                              >
                                {winner.name.slice(0, 3)}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Panel>

        <Panel title="Sus pilotos">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="min-w-0">
              <p className="mb-1 text-sm font-bold text-white">{teamAObj.name}</p>
              <ul className="flex flex-col">
                {duel.drivers.a.map((driver) =>
                  driverRow(driver.driverId, driver.points, driver.position, colorTeamA, pointsTotalA)
                )}
              </ul>
            </div>
            <div className="min-w-0">
              <p className="mb-1 text-sm font-bold text-white">{teamBObj.name}</p>
              <ul className="flex flex-col">
                {duel.drivers.b.map((driver) =>
                  driverRow(driver.driverId, driver.points, driver.position, colorTeamB, pointsTotalB)
                )}
              </ul>
            </div>
          </div>
        </Panel>
      </>
    );
  };

  const selectClass =
    "h-12 w-full min-w-0 rounded-md border border-border bg-background px-3 text-sm text-white";

  const renderSelectors = () => {
    if (mode === "pilotos") {
      return (
        <>
          <label className="flex min-w-0 flex-col gap-1 text-xs text-muted-foreground">
            Piloto A
            <select className={selectClass} value={driverA ?? ""} onChange={(e) => setParams({ a: e.target.value })}>
              {driverStandings.map((row) => {
                const driver = getDriverById(row.id);
                return (
                  <option key={row.id} value={row.id}>
                    #{driver?.number} {driver?.name}
                  </option>
                );
              })}
            </select>
          </label>
          <label className="flex min-w-0 flex-col gap-1 text-xs text-muted-foreground">
            Piloto B
            <select className={selectClass} value={driverB ?? ""} onChange={(e) => setParams({ b: e.target.value })}>
              {driverStandings.map((row) => {
                const driver = getDriverById(row.id);
                return (
                  <option key={row.id} value={row.id}>
                    #{driver?.number} {driver?.name}
                  </option>
                );
              })}
            </select>
          </label>
        </>
      );
    }
    if (mode === "companeros") {
      return (
        <label className="flex min-w-0 flex-col gap-1 text-xs text-muted-foreground">
          Escudería
          <select className={selectClass} value={teamId ?? ""} onChange={(e) => setParams({ a: e.target.value })}>
            {teamStandings.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name}
              </option>
            ))}
          </select>
        </label>
      );
    }
    return (
      <>
        <label className="flex min-w-0 flex-col gap-1 text-xs text-muted-foreground">
          Escudería A
          <select className={selectClass} value={teamA ?? ""} onChange={(e) => setParams({ a: e.target.value })}>
            {teamStandings.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-col gap-1 text-xs text-muted-foreground">
          Escudería B
          <select className={selectClass} value={teamB ?? ""} onChange={(e) => setParams({ b: e.target.value })}>
            {teamStandings.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name}
              </option>
            ))}
          </select>
        </label>
      </>
    );
  };

  const renderMessage = () => {
    if (!hasCompleted) return "Todavía no hay carreras completadas para comparar.";
    if (mode === "companeros" && !companerosOk) {
      return "Esta escudería no tiene dos pilotos activos para comparar.";
    }
    if (mode === "escuderias") {
      if (!teamA || !teamB) return "Elige dos escuderías para comparar.";
      if (teamA === teamB) return "Elige dos escuderías distintas.";
      return null;
    }
    if (!driverA || !driverB) return "Elige dos pilotos para comparar.";
    if (driverA === driverB) return "Elige dos pilotos distintos.";
    return null;
  };

  const message = renderMessage();
  const showContent = message === null;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <header className="flex flex-col gap-4">
        <h1 className="text-2xl font-bold text-white">Duelo</h1>

        <div role="group" aria-label="Tipo de duelo" className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {MODES.map((item) => {
            const active = item.value === mode;
            return (
              <button
                key={item.value}
                type="button"
                aria-pressed={active}
                onClick={() => changeMode(item.value)}
                className={cn(
                  "min-h-12 rounded-md border px-3 text-sm font-bold transition-colors",
                  active
                    ? "border-primary-strong bg-primary-strong text-white"
                    : "border-border bg-card text-muted-foreground hover:text-white"
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
          {renderSelectors()}
          {mode !== "escuderias" && (
            <label className="flex min-w-0 flex-col gap-1 text-xs text-muted-foreground">
              Alcance
              <select
                className={selectClass}
                value={alcance}
                onChange={(e) => setParams({ alcance: e.target.value })}
              >
                <option value="todo">Toda la temporada</option>
                <option value="ultimas5">Últimas 5</option>
              </select>
            </label>
          )}
        </div>
      </header>

      {showContent ? (
        <>
          {isPilotDuel && renderPilotDuel()}
          {mode === "escuderias" && renderTeamDuel()}
        </>
      ) : (
        <Panel title="Duelo">
          <p className="text-sm text-muted-foreground">{message}</p>
        </Panel>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={copyLink}
          className="inline-flex min-h-12 items-center justify-center rounded-md bg-primary-strong px-4 text-sm font-bold text-white"
        >
          Compartir duelo
        </button>
        <p role="status" className="text-sm text-muted-foreground">
          {copyState === "copied" ? "Enlace copiado." : copyState === "error" ? "No se pudo copiar el enlace." : ""}
        </p>
      </div>
    </div>
  );
}
