import { useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { cn } from "@/lib/utils";
import { usePublicFiltersStore } from "@/stores/publicFiltersStore";
import { getDriverStandings, getRounds } from "@/utils/analytics/premium";
import { getTitleOdds, getWhatINeed, type NeedGoal, type WhatINeed } from "@/utils/analytics/premium-sim";
import { usePublicChampionship } from "../PublicLayout";
import { Panel } from "./components";

const BAR_GRAY = "#5C5C5C";
const BAR_RED = "#FF0000";
const TEXT_COLOR = "#FAFAFA";

function fmt1(value: number): string {
  return value.toFixed(1).replace(".", ",");
}

function fmtPct(value: number): string {
  return `${fmt1(value)} %`;
}

// "R02 · CAN": ronda con dos cifras y las tres primeras letras del país.
function shortRoundLabel(round: number, country?: string): string {
  const base = `R${String(round).padStart(2, "0")}`;
  return country ? `${base} · ${country.slice(0, 3).toUpperCase()}` : base;
}

function parseGoal(value: string): NeedGoal {
  if (value === "podium") return { type: "podium" };
  if (value.startsWith("pass:")) return { type: "pass", targetId: value.slice("pass:".length) };
  return { type: "title" };
}

const STATUS_TEXT: Record<WhatINeed["status"], string> = {
  secured: "✓ Asegurado",
  possible: "✓ Posible",
  depends: "⚠ Depende de otros",
  impossible: "✕ Ya no es posible"
};

function buildSentence(need: WhatINeed, targetName: string | undefined): string {
  if (need.remainingRaces === 0) return "La temporada ya terminó.";
  if (!need.targetId || !targetName) return "No hay un rival para este objetivo.";
  const remaining =
    need.remainingRaces === 1 ? "en la carrera que queda" : `en las ${need.remainingRaces} carreras que quedan`;
  if (need.gap > 0) {
    return `Necesitas ${fmt1(need.perRaceNeeded)} puntos más por carrera que ${targetName} ${remaining}.`;
  }
  if (need.status === "secured") {
    return `Ya lo tienes asegurado: ${targetName} no puede alcanzarte.`;
  }
  return `Vas ${-need.gap} puntos por delante de ${targetName}. Mantén la ventaja ${remaining}.`;
}

export default function QueNecesito() {
  const { code = "" } = useParams<{ code: string }>();
  const { teams, drivers, races, results, getCircuitInfo } = usePublicChampionship();
  const { getFilters } = usePublicFiltersStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const [showOddsTable, setShowOddsTable] = useState(false);

  const data = useMemo(() => ({ teams, drivers, races, results }), [teams, drivers, races, results]);
  const standings = useMemo(() => getDriverStandings(data), [data]);
  const odds = useMemo(() => getTitleOdds(data), [data]);
  const completedCount = useMemo(() => getRounds(data).filter((round) => round.completed).length, [data]);
  const nameById = useMemo(() => new Map(standings.map((row) => [row.id, row.name] as const)), [standings]);

  // Piloto: la URL manda; si no hay, el guardado para este campeonato; si no, el P2.
  const urlDriver = searchParams.get("piloto");
  const storedDriver = getFilters(code).selectedDriverId;
  const defaultDriverId =
    standings.find((row) => row.id === storedDriver)?.id ?? standings[1]?.id ?? standings[0]?.id ?? "";
  const driverId = standings.some((row) => row.id === urlDriver) && urlDriver ? urlDriver : defaultDriverId;

  // Objetivo "Pasar a": pilotos por encima del seleccionado en la clasificación.
  const myIndex = standings.findIndex((row) => row.id === driverId);
  const passRows = myIndex > 0 ? standings.slice(0, myIndex) : [];
  const urlGoal = searchParams.get("objetivo") ?? "title";
  const goalValue =
    urlGoal === "title" || urlGoal === "podium" || passRows.some((row) => urlGoal === `pass:${row.id}`)
      ? urlGoal
      : "title";

  const need = useMemo(
    () => (driverId ? getWhatINeed(data, driverId, parseGoal(goalValue)) : null),
    [data, driverId, goalValue]
  );

  const oddsChart = useMemo(() => {
    const top = odds.slice(0, 3);
    const mine = odds.find((row) => row.driverId === driverId);
    const shown = mine && !top.some((row) => row.driverId === driverId) ? [...top, mine] : top;
    const shownIds = new Set(shown.map((row) => row.driverId));
    const others = odds
      .filter((row) => !shownIds.has(row.driverId))
      .reduce((sum, row) => sum + row.probability, 0);
    return [
      ...shown.map((row) => ({
        name: nameById.get(row.driverId) ?? row.driverId,
        value: row.probability * 100,
        selected: row.driverId === driverId
      })),
      { name: "Otros", value: others * 100, selected: false }
    ];
  }, [odds, driverId, nameById]);

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    next.set(key, value);
    setSearchParams(next, { replace: true });
  };

  const champion = standings[0]?.name;

  if (!need) {
    return <p className="text-sm text-muted-foreground">Todavía no hay pilotos en esta temporada.</p>;
  }

  const targetName = standings.find((row) => row.id === need.targetId)?.name;
  const seasonOver = need.remainingRaces === 0;
  const hitIndex = need.rows.findIndex((row) => row.myMaxTotal > need.targetPoints);
  const chartHeight = oddsChart.length * 44 + 16;

  return (
    <div className="space-y-4">
      <div className="flex min-w-0 flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Qué necesito</h1>
          <p className="text-sm text-muted-foreground">Lo que hace falta para cumplir el objetivo elegido.</p>
        </div>
        <div className="flex flex-col gap-2 md:flex-row md:items-end">
          <label className="flex w-full min-w-0 flex-col gap-1 text-xs text-muted-foreground md:w-72">
            Piloto
            <select
              value={driverId}
              onChange={(event) => setParam("piloto", event.target.value)}
              className="min-h-12 w-full rounded-md border border-border bg-background px-3 text-sm text-white"
            >
              {standings.map((row) => (
                <option key={row.id} value={row.id}>
                  {`${row.name} · P${row.position} · ${row.points} pts`}
                </option>
              ))}
            </select>
          </label>
          <label className="flex w-full min-w-0 flex-col gap-1 text-xs text-muted-foreground md:w-72">
            Objetivo
            <select
              value={goalValue}
              onChange={(event) => setParam("objetivo", event.target.value)}
              className="min-h-12 w-full rounded-md border border-border bg-background px-3 text-sm text-white"
            >
              <option value="title">Ser campeón</option>
              <option value="podium">Subir al podio del campeonato</option>
              {passRows.map((row) => (
                <option key={row.id} value={`pass:${row.id}`}>
                  {`Pasar a ${row.name}`}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {completedCount === 0 ? (
        <p className="text-sm text-muted-foreground">
          Todavía no hay carreras completadas. Esta página se llena cuando se carga el primer resultado.
        </p>
      ) : (
        <>
          <Panel title="Lo que necesitas">
            <p className="text-xl font-bold leading-snug text-white">{buildSentence(need, targetName)}</p>
            <div className="mt-3">
              <span
                className={cn(
                  "inline-flex items-center rounded-sm border border-border px-2 py-1 text-sm font-bold",
                  need.status === "impossible" ? "text-muted-foreground" : "text-white"
                )}
              >
                {STATUS_TEXT[need.status]}
              </span>
            </div>
            <dl className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div className="rounded-md border border-border bg-background p-3">
                <dt className="text-xs text-muted-foreground">Puntos que faltan</dt>
                <dd className="text-2xl font-bold tabular-nums text-white">{Math.max(need.gap, 0)}</dd>
              </div>
              <div className="rounded-md border border-border bg-background p-3">
                <dt className="text-xs text-muted-foreground">Máximo disponible</dt>
                <dd className="text-2xl font-bold tabular-nums text-white">{need.maxAvailable}</dd>
              </div>
              <div className="rounded-md border border-border bg-background p-3">
                <dt className="text-xs text-muted-foreground">Carreras restantes</dt>
                <dd className="text-2xl font-bold tabular-nums text-white">{need.remainingRaces}</dd>
              </div>
            </dl>
          </Panel>

          <div className="grid min-w-0 gap-4 md:grid-cols-2">
            <div className="min-w-0">
            <Panel title="Si gana todas las que quedan">
              {need.rows.length === 0 ? (
                <p className="text-sm text-muted-foreground">No quedan carreras por disputar.</p>
              ) : (
                <>
                  <p className="mb-2 text-xs text-muted-foreground md:hidden">Desliza →</p>
                  <div className="w-full min-w-0 overflow-x-auto">
                    <table className="w-full min-w-[22rem] text-sm">
                      <thead>
                        <tr className="border-b border-border text-xs text-muted-foreground">
                          <th scope="col" className="py-2 pr-3 text-left font-normal">Ronda</th>
                          <th scope="col" className="hidden py-2 pr-3 text-left font-normal sm:table-cell">Gran Premio</th>
                          <th scope="col" className="py-2 pr-3 text-right font-normal">Puntos máx.</th>
                          <th scope="col" className="py-2 pr-3 text-right font-normal">Acumulado</th>
                          <th scope="col" className="py-2 text-left font-normal">
                            <span className="sr-only">Nota</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {need.rows.map((row, index) => {
                          const info = getCircuitInfo(row.circuitId);
                          const hit = index === hitIndex;
                          return (
                            <tr
                              key={row.round}
                              className={cn(
                                "border-b border-border last:border-b-0 text-white",
                                hit && need.gap > 0 && "font-bold"
                              )}
                            >
                              <td className="py-2 pr-3 whitespace-nowrap">
                                {shortRoundLabel(row.round, info?.country)}
                              </td>
                              <td className="hidden py-2 pr-3 sm:table-cell">{info?.name ?? row.circuitId}</td>
                              <td className="py-2 pr-3 text-right tabular-nums">
                                {row.maxPoints}
                                {row.isDoublePoints && (
                                  <span className="ml-2 rounded-sm bg-primary-strong px-1.5 py-0.5 text-xs font-bold text-white">
                                    ×2
                                  </span>
                                )}
                              </td>
                              <td className="py-2 pr-3 text-right tabular-nums">{row.myMaxTotal}</td>
                              <td className="py-2 whitespace-nowrap">{hit && need.gap > 0 ? "Lo alcanzaría aquí" : ""}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </Panel>
            </div>

            <div className="min-w-0">
            <Panel
              title="Probabilidad de título"
              right={
                seasonOver ? null : (
                  <button
                    type="button"
                    onClick={() => setShowOddsTable((value) => !value)}
                    className="min-h-12 rounded-md border border-border px-3 text-sm font-bold text-white"
                  >
                    {showOddsTable ? "Ver como gráfico" : "Ver como tabla"}
                  </button>
                )
              }
            >
              {seasonOver ? (
                <div>
                  <p className="text-xs text-muted-foreground">Campeón de la temporada</p>
                  <p className="text-2xl font-bold text-champion">{champion}</p>
                </div>
              ) : odds.length === 0 ? (
                <p className="text-sm text-muted-foreground">No hay datos suficientes para calcular la probabilidad.</p>
              ) : showOddsTable ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border text-xs text-muted-foreground">
                        <th scope="col" className="py-2 pr-3 text-left font-normal">Piloto</th>
                        <th scope="col" className="py-2 text-right font-normal">Probabilidad</th>
                      </tr>
                    </thead>
                    <tbody>
                      {oddsChart.map((item) => (
                        <tr
                          key={item.name}
                          className={cn("border-b border-border last:border-b-0", item.selected ? "font-bold text-white" : "text-white")}
                        >
                          <td className="py-2 pr-3">{item.name}</td>
                          <td className="py-2 text-right tabular-nums">{fmtPct(item.value)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="w-full min-w-0">
                <ResponsiveContainer width="100%" height={chartHeight}>
                  <BarChart data={oddsChart} layout="vertical" margin={{ top: 4, right: 64, bottom: 4, left: 0 }}>
                    <XAxis type="number" domain={[0, 100]} hide />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={130}
                      tick={{ fill: TEXT_COLOR, fontSize: 12 }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Bar dataKey="value" barSize={20} isAnimationActive={false}>
                      {oddsChart.map((item) => (
                        <Cell key={item.name} fill={item.selected ? BAR_RED : BAR_GRAY} />
                      ))}
                      <LabelList
                        dataKey="value"
                        position="right"
                        formatter={fmtPct}
                        fill={TEXT_COLOR}
                        fontSize={12}
                      />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
                </div>
              )}
              {!seasonOver && odds.length > 0 && (
                <p className="mt-3 text-xs text-muted-foreground">
                  Calculado con 10 000 temporadas simuladas según los últimos 5 resultados.
                </p>
              )}
            </Panel>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
