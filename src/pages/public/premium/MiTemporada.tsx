import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LabelList,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import {
  getDriverRounds,
  getPointsByRound,
  getRecentForm,
  getRounds,
  getSeasonSummary,
} from "@/utils/analytics/premium";
import { usePublicChampionship } from "../PublicLayout";
import { DriverPlate, Panel, ResultChip } from "./components";

const TEXT = "#FAFAFA";
const MUTED = "#999999";
const GRID = "#333333";

function formatDecimal(value: number | null): string {
  return value === null ? "—" : value.toFixed(1).replace(".", ",");
}

function roundCode(round: number): string {
  return `R${String(round).padStart(2, "0")}`;
}

function shortCircuitLabel(round: number, country: string | undefined): string {
  const countryCode = country ? country.trim().slice(0, 3).toUpperCase() : "";
  return countryCode ? `${roundCode(round)} · ${countryCode}` : roundCode(round);
}

// Texto de una ronda: número de puntos o el estado (DNF, DSQ, DNS). Nunca 0 para un abandono.
function roundText(points: number | null, status: string | undefined): string {
  if (points === null) return "—";
  if (status && status !== "OK") return status;
  return String(points);
}

type Neighbour = { id: string; position: number; points: number; gapText: string };

function RivalRow({
  name,
  number,
  color,
  teamName,
  position,
  points,
  gapText,
  linkTo,
}: {
  name: string;
  number: number;
  color: string;
  teamName: string;
  position: number;
  points: number;
  gapText: string;
  linkTo: string;
}) {
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-md border border-border p-3">
      <DriverPlate number={number} color={color} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold text-white">{name}</p>
        <p className="text-xs text-muted-foreground">
          {teamName} · P{position}
        </p>
      </div>
      <div className="text-right tabular-nums">
        <p className="text-lg font-bold text-white">{points} pts</p>
        <p className="text-xs text-muted-foreground">
          Diferencia <span className="font-bold text-white">{gapText}</span>
        </p>
      </div>
      <Link
        to={linkTo}
        className="inline-flex min-h-12 items-center px-2 text-sm font-semibold text-white underline-offset-4 hover:underline"
      >
        Ver duelo
      </Link>
    </li>
  );
}

export default function MiTemporada({ driverId }: { driverId: string }) {
  const { code = "" } = useParams<{ code: string }>();
  const { teams, drivers, races, results, getTeamById, getDriverById, getCircuitInfo } = usePublicChampionship();
  const [showTable, setShowTable] = useState(false);

  const data = useMemo(() => ({ teams, drivers, races, results }), [teams, drivers, races, results]);

  const driver = getDriverById(driverId);
  const summary = useMemo(() => getSeasonSummary(data, driverId), [data, driverId]);
  const hasCompleted = useMemo(() => getRounds(data).some((round) => round.completed), [data]);
  const driverRounds = useMemo(() => getDriverRounds(data, driverId), [data, driverId]);
  const recentForm = useMemo(() => getRecentForm(data, driverId, 6), [data, driverId]);
  const ownPoints = useMemo(() => getPointsByRound(data, driverId), [data, driverId]);

  const isLeader = summary !== null && summary.position === 1;
  const rivalId = summary === null ? null : isLeader ? summary.belowId : summary.leaderId;
  const rival = rivalId ? getDriverById(rivalId) : undefined;
  const rivalPoints = useMemo(() => (rivalId ? getPointsByRound(data, rivalId) : []), [data, rivalId]);
  const rivalRounds = useMemo(() => (rivalId ? getDriverRounds(data, rivalId) : []), [data, rivalId]);

  if (!driver) {
    return (
      <Panel title="Piloto no encontrado">
        <p className="text-sm text-muted-foreground">No encontramos los datos de este piloto en la temporada.</p>
      </Panel>
    );
  }

  const team = getTeamById(driver.teamId);
  const color = driver.color || team?.color || "#555555";
  const teamName = team?.name ?? "Sin escudería";

  const header = (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <DriverPlate number={driver.number} color={color} size="lg" />
      <div className="min-w-0">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">Análisis personal</p>
        <h2 className="text-2xl font-black text-white">
          {driver.name} <span className="font-medium text-muted-foreground">· {teamName}</span>
        </h2>
      </div>
    </header>
  );

  if (!summary || !hasCompleted) {
    return (
      <div className="space-y-6">
        {header}
        <Panel title="Temporada">
          <p className="text-sm text-muted-foreground">Todavía no hay carreras terminadas esta temporada.</p>
        </Panel>
      </div>
    );
  }

  // Rondas completadas en las que el piloto llegó a la meta (para la media).
  const finishCount = driverRounds.filter((round) => round.finish !== null).length;

  const changeText =
    summary.positionChange > 0
      ? `▲ subió ${summary.positionChange} desde la ronda anterior`
      : summary.positionChange < 0
        ? `▼ bajó ${-summary.positionChange} desde la ronda anterior`
        : "= igual que en la ronda anterior";

  const pointsParts: string[] = [
    isLeader ? "líder" : summary.gapToLeader === 0 ? "empatado con el líder" : `a ${summary.gapToLeader} del líder`,
  ];
  if (summary.belowId !== null && summary.gapToBelow !== null) {
    pointsParts.push(
      summary.gapToBelow === 0
        ? `empatado con el P${summary.position + 1}`
        : `${summary.gapToBelow} por delante del P${summary.position + 1}`
    );
  }

  const stats = [
    { label: "Posición", value: `P${summary.position}`, sub: changeText },
    { label: "Puntos", value: String(summary.points), sub: pointsParts.join(" · ") },
    { label: "Victorias", value: String(summary.wins), sub: `Podios ${summary.podiums}` },
    { label: "Media de llegada", value: formatDecimal(summary.avgFinish), sub: `en ${finishCount} llegadas` },
    { label: "Abandonos", value: String(summary.dnfs), sub: `de ${summary.racesDone} carreras` },
  ];

  // Vecinos en la tabla: diferencia = puntos del otro menos los míos.
  const above: Neighbour | null =
    summary.aboveId !== null && summary.gapToAbove !== null
      ? {
          id: summary.aboveId,
          position: summary.position - 1,
          points: summary.points + summary.gapToAbove,
          gapText: summary.gapToAbove === 0 ? "0 (empatados)" : `+${summary.gapToAbove}`,
        }
      : null;
  const below: Neighbour | null =
    summary.belowId !== null && summary.gapToBelow !== null
      ? {
          id: summary.belowId,
          position: summary.position + 1,
          points: summary.points - summary.gapToBelow,
          gapText: summary.gapToBelow === 0 ? "0 (empatados)" : `−${summary.gapToBelow}`,
        }
      : null;

  const rivalName = rival ? (isLeader ? `P2 · ${rival.name}` : rival.name) : "";
  const rivalColor = rival ? rival.color || getTeamById(rival.teamId)?.color || "#555555" : "#555555";

  const roundStatus = new Map(driverRounds.map((round) => [round.round, round.status] as const));
  const rivalStatus = new Map(rivalRounds.map((round) => [round.round, round.status] as const));
  const circuitName = (circuitId: string) => getCircuitInfo(circuitId)?.name ?? circuitId;

  const chartRows = ownPoints.map((row, index) => {
    const rivalRow = rivalPoints[index];
    const status = roundStatus.get(row.round);
    return {
      label: roundCode(row.round),
      bar: row.points ?? 0,
      rivalPts: rivalRow?.points ?? null,
      valueText: roundText(row.points, status),
      double: row.isDoublePoints,
    };
  });
  const doubleLabels = new Set(chartRows.filter((row) => row.double).map((row) => row.label));

  const renderBarLabel = (props: { x?: number | string; y?: number | string; width?: number | string; index?: number }) => {
    const row = chartRows[props.index ?? -1];
    if (!row) return null;
    const x = Number(props.x ?? 0) + Number(props.width ?? 0) / 2;
    const y = Number(props.y ?? 0) - 6;
    return (
      <text x={x} y={y} textAnchor="middle" fill={TEXT} fontSize={12} fontWeight={700}>
        {row.valueText}
      </text>
    );
  };

  const renderRoundTick = (props: { x?: number; y?: number; payload?: { value?: string } }) => {
    const value = props.payload?.value ?? "";
    return (
      <g transform={`translate(${props.x ?? 0},${props.y ?? 0})`}>
        <text x={0} y={0} dy={12} textAnchor="middle" fill={MUTED} fontSize={12}>
          {value}
        </text>
        {doubleLabels.has(value) && (
          <text x={0} y={0} dy={28} textAnchor="middle" fill={TEXT} fontSize={12} fontWeight={700}>
            ×2
          </text>
        )}
      </g>
    );
  };

  return (
    <div className="space-y-6">
      {header}

      <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-lg border border-border bg-card p-3">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{stat.label}</p>
            <p className="text-3xl font-black tabular-nums text-white">{stat.value}</p>
            <p className="text-xs text-muted-foreground">{stat.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel
          title="Forma"
          right={<span className="text-xs text-muted-foreground">Últimas 6 rondas</span>}
        >
          {recentForm.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sin carreras terminadas.</p>
          ) : (
            <div className="flex flex-wrap gap-3">
              {recentForm.map((item) => (
                <div key={item.round} className="flex flex-col items-center gap-1">
                  <ResultChip label={item.label} />
                  <span className="text-xs text-muted-foreground">
                    {shortCircuitLabel(item.round, getCircuitInfo(item.circuitId)?.country)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel title="Contra los de al lado">
          {above === null && below === null ? (
            <p className="text-sm text-muted-foreground">No hay otros pilotos para comparar.</p>
          ) : (
            <ul className="space-y-2">
              {[above, below].map((neighbour) => {
                if (!neighbour) return null;
                const other = getDriverById(neighbour.id);
                if (!other) return null;
                const otherTeam = getTeamById(other.teamId);
                return (
                  <RivalRow
                    key={neighbour.id}
                    name={other.name}
                    number={other.number}
                    color={other.color || otherTeam?.color || "#555555"}
                    teamName={otherTeam?.name ?? "Sin escudería"}
                    position={neighbour.position}
                    points={neighbour.points}
                    gapText={neighbour.gapText}
                    linkTo={`/${code}/premium/duelo?mode=pilotos&a=${encodeURIComponent(driverId)}&b=${encodeURIComponent(neighbour.id)}`}
                  />
                );
              })}
            </ul>
          )}
        </Panel>
      </div>

      <Panel
        title="Puntos por ronda"
        right={
          <button
            type="button"
            aria-pressed={showTable}
            onClick={() => setShowTable((value) => !value)}
            className="min-h-12 px-3 text-sm font-semibold text-white underline-offset-4 hover:underline"
          >
            {showTable ? "Ver como gráfico" : "Ver como tabla"}
          </button>
        }
      >
        {showTable ? (
          <>
            <p className="mb-2 text-xs text-muted-foreground md:hidden">Desliza →</p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="py-2 pr-3 font-semibold">Ronda</th>
                    <th className="py-2 pr-3 font-semibold">Circuito</th>
                    <th className="py-2 pr-3 text-right font-semibold">{driver.name}</th>
                    <th className="py-2 text-right font-semibold">{rival ? rivalName : "—"}</th>
                  </tr>
                </thead>
                <tbody>
                  {ownPoints.map((row, index) => (
                    <tr key={row.round} className="border-b border-border last:border-b-0">
                      <td className="py-2 pr-3 font-bold text-white tabular-nums">{roundCode(row.round)}</td>
                      <td className="py-2 pr-3 text-muted-foreground">
                        {circuitName(row.circuitId)}
                        {row.isDoublePoints && <span className="ml-2 text-xs font-bold text-white">×2</span>}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums text-white">
                        {roundText(row.points, roundStatus.get(row.round))}
                      </td>
                      <td className="py-2 text-right tabular-nums text-muted-foreground">
                        {rival
                          ? roundText(rivalPoints[index]?.points ?? null, rivalStatus.get(row.round))
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div role="img" aria-label="Gráfico de puntos por ronda">
            <ResponsiveContainer width="100%" height={320}>
              <ComposedChart data={chartRows} margin={{ top: 24, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={GRID} strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  interval={0}
                  height={48}
                  tick={renderRoundTick}
                  axisLine={{ stroke: GRID }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: MUTED, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={32}
                />
                <Bar dataKey="bar" name={driver.name} fill={color} isAnimationActive={false}>
                  <LabelList dataKey="bar" content={renderBarLabel} />
                </Bar>
                {rival && (
                  <Line
                    type="monotone"
                    dataKey="rivalPts"
                    name={rivalName}
                    stroke={rivalColor}
                    strokeWidth={2}
                    strokeDasharray="5 4"
                    dot={{ r: 3, fill: rivalColor, stroke: rivalColor }}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                )}
                <Legend
                  verticalAlign="top"
                  align="left"
                  wrapperStyle={{ paddingBottom: 8 }}
                  formatter={(value: string) => <span style={{ color: TEXT, fontSize: 12 }}>{value}</span>}
                />
              </ComposedChart>
            </ResponsiveContainer>
            <p className="mt-2 text-xs text-muted-foreground">
              DNF, DSQ y DNS: sin barra. «—»: ronda por correr.
            </p>
          </div>
        )}
      </Panel>
    </div>
  );
}
