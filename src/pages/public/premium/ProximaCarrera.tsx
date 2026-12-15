import { useMemo, type ReactNode } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import type { Driver } from "@/services/api";
import { getDriverRounds, getRounds, getSeasonSummary, orderQualifying } from "@/utils/analytics/premium";
import { usePublicChampionship } from "../PublicLayout";
import { Panel } from "./components";
import { gameTrackFor } from "./circuitMap";

const EMPTY_COLOR = "#555";

function parseLocalDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

// "19 y 20 de diciembre" (mismo mes) o "30 de diciembre y 2 de enero".
function formatDates(startDate?: string | null, endDate?: string | null): string | null {
  if (!startDate) return null;
  const start = parseLocalDate(startDate);
  if (!start) return null;
  const longDate = (date: Date) => date.toLocaleDateString("es", { day: "numeric", month: "long" });
  const end = endDate && endDate !== startDate ? parseLocalDate(endDate) : null;
  if (!end) return longDate(start);
  if (start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear()) {
    return `${start.getDate()} y ${end.getDate()} de ${end.toLocaleDateString("es", { month: "long" })}`;
  }
  return `${longDate(start)} y ${longDate(end)}`;
}

// 83.456 s -> "1:23.456"
function formatLapTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${minutes}:${rest.toFixed(3).padStart(6, "0")}`;
}

function Chip({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex min-h-8 items-center rounded border border-border px-2 py-1 text-xs font-semibold text-white">
      {children}
    </span>
  );
}

export default function ProximaCarrera({ driverId }: { driverId: string }) {
  const { teams, drivers, races, results, getTeamById, getDriverById, getCircuitInfo } = usePublicChampionship();
  const { code = "" } = useParams<{ code: string }>();
  const location = useLocation();
  const season = new URLSearchParams(location.search).get("season");
  const data = useMemo(() => ({ teams, drivers, races, results }), [teams, drivers, races, results]);

  const rounds = useMemo(() => getRounds(data), [data]);
  const nextRound = useMemo(() => rounds.find((round) => !round.completed) ?? null, [rounds]);
  const lastCompleted = useMemo(() => {
    const done = rounds.filter((round) => round.completed);
    return done.length > 0 ? done[done.length - 1] : null;
  }, [rounds]);
  const race = useMemo(
    () => (nextRound ? (races.find((item) => item._id === nextRound.raceId) ?? null) : null),
    [nextRound, races]
  );

  const history = useMemo(() => {
    if (!nextRound) return [];
    return getDriverRounds(data, driverId).filter((round) => round.circuitId === nextRound.circuitId);
  }, [data, driverId, nextRound]);

  const summary = useMemo(() => getSeasonSummary(data, driverId), [data, driverId]);

  const lastQuali = useMemo(() => {
    if (!lastCompleted) return null;
    const result = results.find((item) => item.raceId === lastCompleted.raceId);
    return result ? orderQualifying(result.qualifying) : null;
  }, [results, lastCompleted]);

  if (!nextRound || !race) {
    return (
      <Panel title="Próxima carrera">
        <p className="text-sm text-muted-foreground">La temporada ya terminó.</p>
      </Panel>
    );
  }

  const info = getCircuitInfo(race.circuitId);
  const track = gameTrackFor(race.circuitId);
  const country = info?.country ?? "";
  const dates = formatDates(race.startDate, race.endDate);

  // Enlace a una pestaña de Premium, con el circuito de la carrera y la temporada si había.
  const tabLink = (tab: "estrategia" | "configuracion"): string => {
    const params: string[] = [];
    if (track) params.push(`circuito=${encodeURIComponent(track.game)}`);
    if (season) params.push(`season=${encodeURIComponent(season)}`);
    return `/${code}/premium/${tab}${params.length > 0 ? `?${params.join("&")}` : ""}`;
  };

  const colorOf = (item: Driver | undefined): string =>
    item ? item.color || getTeamById(item.teamId)?.color || EMPTY_COLOR : EMPTY_COLOR;
  const nameOf = (id: string) => getDriverById(id)?.name ?? "el líder";

  // Puntos que da ganar esta carrera (sin vuelta rápida).
  const pointsForWin = (race.isSprint ? 8 : 25) * (race.isDoublePoints ? 2 : 1);

  const stakesText = (): string => {
    if (!summary) return "Sin datos de temporada para este piloto.";
    if (summary.leaderId === driverId) {
      if (summary.belowId === null || summary.gapToBelow === null) {
        return "Llegas como líder y no hay nadie detrás en la tabla.";
      }
      return `Llegas como líder con ${summary.gapToBelow} puntos de ventaja sobre ${nameOf(summary.belowId)}.`;
    }
    const leader = nameOf(summary.leaderId);
    const x = summary.gapToLeader - pointsForWin;
    if (x > 0) return `Si ganas y ${leader} no puntúa, quedarías a ${x} puntos del liderato.`;
    if (x < 0) return `Si ganas y ${leader} no puntúa, serías líder por ${-x} puntos.`;
    return `Si ganas y ${leader} no puntúa, empatarías en el liderato.`;
  };

  // Historial en este circuito (solo rondas completadas de esta temporada).
  const grids = history.map((round) => round.grid).filter((value): value is number => value !== null);
  const finishes = history.map((round) => round.finish).filter((value): value is number => value !== null);
  const bestGrid = grids.length > 0 ? Math.min(...grids) : null;
  const bestFinish = finishes.length > 0 ? Math.min(...finishes) : null;
  const noFinishLabel = history.find((round) => round.finish === null)?.status ?? "—";
  const historyPoints = history.reduce((sum, round) => sum + round.points, 0);

  // Parrilla de la ronda anterior: top 10 con diferencia a la pole.
  const poleIndex = lastQuali ? lastQuali.findIndex((row) => row.status === "OK" && row.seconds !== null) : -1;
  const poleSeconds = lastQuali && poleIndex >= 0 ? lastQuali[poleIndex].seconds : null;

  const buttonBase =
    "flex min-h-12 w-full flex-col justify-center rounded-md px-4 py-2 text-left font-semibold transition-colors";

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section className="rounded-lg border border-border bg-card p-4 md:col-span-2">
        <p className="text-4xl font-black leading-tight text-white">
          {info?.flag ?? "🏁"} GP de {country || info?.name || "—"}
        </p>
        {dates && <p className="mt-1 text-base text-white">{dates}</p>}
        <p className="mt-1 text-sm text-muted-foreground">
          {info?.circuit ?? race.circuitId}
          {country && ` · R${String(nextRound.round).padStart(2, "0")} · ${country.slice(0, 3).toUpperCase()}`}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Chip>{race.isRain ? "Lluvia" : "Seco"}</Chip>
          {race.isSprint && <Chip>Sprint</Chip>}
          {race.isDoublePoints && <Chip>×2 puntos</Chip>}
          {track && <Chip>{track.laps} vueltas</Chip>}
          {track && <Chip>{`Probabilidad de lluvia ${Math.round(track.rain * 100)} %`}</Chip>}
        </div>
      </section>

      <Panel title="Tu historial aquí">
        {history.length === 0 ? (
          <p className="text-sm text-muted-foreground">Es tu primera vez en este circuito esta temporada.</p>
        ) : (
          <dl className="grid grid-cols-3 gap-2 text-center">
            <div>
              <dt className="text-xs text-muted-foreground">Mejor salida</dt>
              <dd className="text-lg font-bold tabular-nums text-white">
                {bestGrid === null ? "—" : `P${bestGrid}`}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Mejor llegada</dt>
              <dd className="text-lg font-bold tabular-nums text-white">
                {bestFinish === null ? noFinishLabel : `P${bestFinish}`}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Puntos</dt>
              <dd className="text-lg font-bold tabular-nums text-white">{historyPoints}</dd>
            </div>
          </dl>
        )}
      </Panel>

      <Panel title="Lo que está en juego">
        <p className="text-sm text-white">{stakesText()}</p>
      </Panel>

      <div className="grid gap-2 md:col-span-2 sm:grid-cols-2">
        <Link to={tabLink("estrategia")} className={`${buttonBase} bg-primary text-primary-foreground`}>
          <span>Estrategia de neumáticos</span>
          <span className="text-xs font-normal opacity-80">
            {track ? `Abre la pestaña con ${track.game} elegido` : "Abre la pestaña"}
          </span>
        </Link>
        <Link
          to={tabLink("configuracion")}
          className={`${buttonBase} border border-border bg-muted text-white`}
        >
          <span>Configuración del coche</span>
          <span className="text-xs font-normal text-muted-foreground">
            {track ? `Abre la pestaña con ${track.game} elegido` : "Abre la pestaña"}
          </span>
        </Link>
      </div>

      <div className="md:col-span-2">
        <Panel
          title="Parrilla de la ronda anterior"
          right={
            lastCompleted ? (
              <span className="text-xs text-muted-foreground">
                R{String(lastCompleted.round).padStart(2, "0")}
              </span>
            ) : null
          }
        >
          {!lastCompleted ? (
            <p className="text-sm text-muted-foreground">Aún no hay rondas disputadas.</p>
          ) : !lastQuali || lastQuali.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sin datos de clasificación para esa ronda.</p>
          ) : (
            <ol className="flex flex-col gap-1">
              {lastQuali.slice(0, 10).map((row, index) => {
                const item = getDriverById(row.driverId);
                const isPole = index === poleIndex;
                let gap: string;
                if (row.status === "DSQ") gap = "DSQ";
                else if (row.seconds === null) gap = "Sin tiempo";
                else if (isPole) gap = formatLapTime(row.seconds);
                else gap = poleSeconds === null ? "—" : `+${(row.seconds - poleSeconds).toFixed(3)}`;
                return (
                  <li
                    key={row.driverId}
                    className="grid grid-cols-[2rem_0.25rem_3rem_1fr_auto] items-center gap-2 rounded-sm bg-background px-2 py-2 text-sm"
                  >
                    <span className="font-bold tabular-nums text-white">{row.status === "DSQ" ? "—" : index + 1}</span>
                    <span className="h-6 w-1 rounded-sm" style={{ backgroundColor: colorOf(item) }} aria-hidden="true" />
                    <span className="font-bold tabular-nums text-white">#{item?.number ?? "—"}</span>
                    <span className="truncate text-white">{item?.name ?? row.driverId}</span>
                    <span className="text-right font-semibold tabular-nums text-white">{gap}</span>
                  </li>
                );
              })}
            </ol>
          )}
        </Panel>
      </div>
    </div>
  );
}
