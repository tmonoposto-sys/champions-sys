import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { useSearchParams } from "react-router-dom";
import { Share2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePublicChampionship } from "../PublicLayout";
import { Panel } from "./components";
import { getRounds } from "@/utils/analytics/premium";
import { GAME_TRACKS, gameTrackByName, gameTrackForCircuit } from "@shared/gameTracks.js";
import type { GameTrack } from "@shared/gameTracks.js";
import { SETS, aiGroup, clampPct, limitLaps, segments, strategy, wearRates } from "@shared/strategy.js";
import type { Segment, Stint, StrategyPlan, Tyre, Wear, Weather } from "@shared/strategy.js";

/* Compuestos: nombre, letra para las barras, color del compuesto y temperatura de trabajo. */
const COMPOUND: Record<Tyre, { name: string; letter: string; color: string; text: string; temp: string }> = {
  2: { name: "Blando", letter: "B", color: "#e10600", text: "#ffffff", temp: "85 a 109" },
  3: { name: "Medio", letter: "M", color: "#ffc400", text: "#121212", temp: "91 a 115" },
  4: { name: "Duro", letter: "D", color: "#e6e6ea", text: "#121212", temp: "97 a 121" },
  7: { name: "Intermedio", letter: "I", color: "#2fbf5f", text: "#08120a", temp: "70 a 94" },
  8: { name: "Lluvia", letter: "LL", color: "#2a7fff", text: "#ffffff", temp: "60 a 84" },
};

const DRY_TYRES: Tyre[] = [2, 3, 4];
const RAIN_TYRES: Tyre[] = [2, 3, 4, 7, 8];
const DIST_OPTIONS = [
  { value: "100", label: "100 %" },
  { value: "50", label: "50 %" },
  { value: "35", label: "35 %" },
  { value: "25", label: "25 %" },
  { value: "10", label: "10 %" },
  { value: "5", label: "5 %" },
];
const WEATHER_OPTIONS: { value: Weather; label: string }[] = [
  { value: "dry", label: "Seco" },
  { value: "inter", label: "Lluvia media (intermedios)" },
  { value: "wet", label: "Lluvia fuerte" },
];
const WEATHER_NAME: Record<Weather, string> = { dry: "Seco", inter: "Lluvia media", wet: "Lluvia fuerte" };
const DEFAULT_TRACK = "Canadá";

const controlClass =
  "h-12 w-full rounded-md border border-border bg-background px-3 text-base font-semibold tabular-nums text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-45";

const dec = (value: number, digits = 2) =>
  value.toLocaleString("es", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function parseWeather(value: string | null, fallback: Weather): Weather {
  return value === "dry" || value === "inter" || value === "wet" ? value : fallback;
}

/* Campo numérico con borrador local: el valor solo se guarda en la URL cuando es válido. */
function NumberField({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  onCommit,
  allowEmpty = false,
  placeholder,
  disabled = false,
}: {
  id: string;
  label: string;
  value: number | null;
  min: number;
  max: number;
  step?: number;
  onCommit: (next: number | null) => void;
  allowEmpty?: boolean;
  placeholder?: string;
  disabled?: boolean;
}) {
  const shown = value === null ? "" : String(value);
  const [draft, setDraft] = useState(shown);
  useEffect(() => setDraft(shown), [shown]);

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm text-muted-foreground">
        {label}
      </label>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={step}
        value={draft}
        placeholder={placeholder}
        disabled={disabled}
        className={controlClass}
        onChange={(event) => {
          const text = event.target.value;
          setDraft(text);
          if (text.trim() === "") {
            if (allowEmpty) onCommit(null);
            return;
          }
          const n = Number(text);
          if (Number.isFinite(n) && n >= min && n <= max) onCommit(Math.round(n));
        }}
        onBlur={() => setDraft(shown)}
      />
    </div>
  );
}

function SelectField<T extends string>({
  id,
  label,
  value,
  options,
  onChange,
  disabled = false,
}: {
  id: string;
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (next: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm text-muted-foreground">
        {label}
      </label>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value as T)}
        className={controlClass}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function Dot({ tyre }: { tyre: Tyre }) {
  return (
    <span
      aria-hidden="true"
      className="mr-2 inline-block h-2.5 w-2.5 shrink-0 rounded-full"
      style={{ backgroundColor: COMPOUND[tyre].color }}
    />
  );
}

/* Barra horizontal repartida en tandas, con la letra y las vueltas escritas dentro. */
function StintBar({ stints }: { stints: Stint[] }) {
  return (
    <div className="flex h-12 w-full overflow-hidden rounded-md">
      {stints.map((stint, index) => {
        const compound = COMPOUND[stint.t];
        const style: CSSProperties = {
          flex: stint.len,
          backgroundColor: compound.color,
          color: compound.text,
        };
        return (
          <div
            key={index}
            title={`${compound.name}: vueltas ${stint.from} a ${stint.to}`}
            style={style}
            className="flex min-w-0 items-center justify-center overflow-hidden whitespace-nowrap px-1 text-xs font-bold tabular-nums"
          >
            {`${compound.letter} · ${stint.len}`}
          </div>
        );
      })}
    </div>
  );
}

function Warnings({ plan }: { plan: StrategyPlan }) {
  return (
    <>
      {plan.warnings.map((warning) => (
        <p
          key={warning.t}
          className="my-2 rounded-md border px-3 py-2 text-sm text-white"
          style={{ borderColor: COMPOUND[warning.t].color }}
        >
          {`Necesitas ${warning.need} juegos de ${COMPOUND[warning.t].name.toLowerCase()} y solo hay ${SETS[warning.t]}.`}
        </p>
      ))}
    </>
  );
}

function PlanTitle({ stints, stopsText }: { stints: Stint[]; stopsText: string }) {
  const title = stints.map((stint) => COMPOUND[stint.t].name).join(" → ");
  return (
    <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
      <b className="text-sm text-white">{title}</b>
      <span className="text-xs text-muted-foreground">{stopsText}</span>
    </div>
  );
}

/* Una fila por cuándo para la IA: caja roja con el 10 al 90 % y raya blanca en la vuelta típica. */
function AiWindowRow({
  index,
  win,
  laps,
}: {
  index: number;
  win: [number, number, number];
  laps: number;
}) {
  const pos = (lap: number) => (lap / laps) * 100;
  const [q10, q50, q90] = win;
  const label = q10 === q90 ? `v. ${q10}` : `v. ${q10}–${q90}`;
  const labelAtRight = pos(q90) > 78;
  return (
    <div className="grid grid-cols-[5.5rem_1fr] items-center gap-2 py-1">
      <span className="text-xs text-muted-foreground">Parada {index + 1}</span>
      <div className="relative h-8 rounded-sm bg-background">
        <div
          className="absolute bottom-0 top-0 rounded-sm bg-red-600/35"
          style={{ left: `${pos(q10)}%`, width: `${pos(q90) - pos(q10)}%`, minWidth: 2 }}
        />
        <div className="absolute bottom-0 top-0 w-0.5 bg-white" style={{ left: `${pos(q50)}%` }} />
        <span
          className="absolute top-1/2 -translate-y-1/2 whitespace-nowrap text-xs font-semibold tabular-nums text-white"
          style={
            labelAtRight
              ? { right: `${100 - pos(q10)}%`, marginRight: 6 }
              : { left: `${pos(q90)}%`, marginLeft: 6 }
          }
        >
          {label}
        </span>
      </div>
    </div>
  );
}

export default function Estrategia() {
  const { teams, drivers, races, results } = usePublicChampionship();
  const [searchParams, setSearchParams] = useSearchParams();
  const [copied, setCopied] = useState(false);

  const data = useMemo(() => ({ teams, drivers, races, results }), [teams, drivers, races, results]);

  // Circuito por defecto: el de la próxima carrera del campeonato; si no hay, Canadá.
  const defaultTrackName = useMemo(() => {
    const next = getRounds(data).find((round) => !round.completed);
    return (next && gameTrackForCircuit(next.circuitId)?.name) || DEFAULT_TRACK;
  }, [data]);

  const trackParam = searchParams.get("circuito");
  const trackName = trackParam && gameTrackByName(trackParam) ? trackParam : defaultTrackName;
  const track: GameTrack = gameTrackByName(trackName) ?? gameTrackByName(DEFAULT_TRACK) ?? GAME_TRACKS[0];

  const distParam = searchParams.get("dist");
  const dist = DIST_OPTIONS.some((option) => option.value === distParam) ? Number(distParam) : 100;
  const autoLaps = Math.max(3, Math.round((track.laps * dist) / 100));
  const lapsParam = searchParams.get("vueltas");
  const laps =
    lapsParam !== null && lapsParam.trim() !== ""
      ? Math.min(200, Math.max(3, Math.round(Number(lapsParam)) || 3))
      : autoLaps;

  const cons = clampPct(searchParams.get("cons") ?? 100, 100, 10);
  const diff = clampPct(searchParams.get("diff") ?? 100, 100);
  const floor = Math.min(70, Math.max(10, Number(searchParams.get("salud") ?? 40) || 40));

  const w1 = parseWeather(searchParams.get("clima"), "dry");
  const cambioParam = searchParams.get("cambio");
  const changeLap = cambioParam && Number.isFinite(Number(cambioParam)) && Number(cambioParam) >= 1 ? Math.round(Number(cambioParam)) : null;
  const w2 = parseWeather(searchParams.get("pasa"), "inter");

  const wear: Wear = useMemo(() => wearRates(cons, diff, dist), [cons, diff, dist]);
  const segs: Segment[] = useMemo(() => segments(laps, w1, changeLap, w2), [laps, w1, changeLap, w2]);
  const rainUsed = segs.some((segment) => segment.w !== "dry");
  const tyres = rainUsed ? RAIN_TYRES : DRY_TYRES;

  const plans = useMemo(() => strategy({ laps, wear, floor, segs }), [laps, wear, floor, segs]);
  const ai = useMemo(
    () => ({
      front: aiGroup(laps, wear, segs, true),
      back: aiGroup(laps, wear, segs, false),
    }),
    [laps, wear, segs]
  );

  const commit = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    setSearchParams(next, { replace: true });
  };

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const trackOptions = useMemo(
    () =>
      [...GAME_TRACKS]
        .sort((a, b) => a.name.localeCompare(b.name, "es"))
        .map((item) => ({ value: item.name, label: item.name })),
    []
  );

  const [best, ...others] = plans;
  const aiRows: { label: string; group: typeof ai.front }[] = [
    { label: "Puestos 1 a 12", group: ai.front },
    { label: "Puesto 13 atrás", group: ai.back },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <h1 className="text-2xl font-black italic text-white md:text-3xl">Estrategia de neumáticos</h1>
          <p className="max-w-3xl text-sm text-muted-foreground">
            Calculadora no oficial de neumáticos y paradas. Elige circuito, duración y clima. Basada en el juego,
            versión 7.18.
          </p>
        </div>
        <div className="flex flex-col gap-1">
          <button
            type="button"
            onClick={share}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-border bg-background px-4 text-sm font-semibold text-white hover:bg-card"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            Compartir esta estrategia
          </button>
          <span aria-live="polite" className="text-xs text-muted-foreground">
            {copied ? "Enlace copiado" : ""}
          </span>
        </div>
      </header>

      <Panel title="Calcula tu carrera">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <SelectField
            id="estrategia-circuito"
            label="Circuito"
            value={track.name}
            options={trackOptions}
            onChange={(name) => commit({ circuito: name, vueltas: null })}
          />
          <SelectField
            id="estrategia-dist"
            label="Duración"
            value={String(dist)}
            options={DIST_OPTIONS}
            onChange={(value) => commit({ dist: value, vueltas: null })}
          />
          <NumberField
            id="estrategia-vueltas"
            label="Vueltas"
            value={laps}
            min={3}
            max={200}
            onCommit={(next) => commit({ vueltas: next === null ? null : String(next) })}
          />
          <NumberField
            id="estrategia-cons"
            label="Consumo %"
            value={cons}
            min={10}
            max={150}
            step={5}
            onCommit={(next) => commit({ cons: next === null ? null : String(next) })}
          />
          <NumberField
            id="estrategia-diff"
            label="Diferencia de consumo %"
            value={diff}
            min={50}
            max={150}
            step={5}
            onCommit={(next) => commit({ diff: next === null ? null : String(next) })}
          />
          <NumberField
            id="estrategia-salud"
            label="Salud mínima %"
            value={floor}
            min={10}
            max={70}
            step={5}
            onCommit={(next) => commit({ salud: next === null ? null : String(next) })}
          />
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          {`${track.laps} vueltas al 100 % · probabilidad de lluvia ${Math.round(track.rain * 100)} %`}
          {dist < 100 ? " · vueltas de carrera corta aproximadas" : ""}
        </p>

        <h3 className="mt-6 text-sm font-semibold text-white">Clima</h3>
        <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <SelectField
            id="estrategia-clima"
            label="Al empezar"
            value={w1}
            options={WEATHER_OPTIONS}
            onChange={(value) => commit({ clima: value })}
          />
          <NumberField
            id="estrategia-cambio"
            label="Cambia después de la vuelta"
            value={changeLap}
            min={1}
            max={200}
            allowEmpty
            placeholder="no cambia"
            onCommit={(next) => commit({ cambio: next === null ? null : String(next) })}
          />
          <SelectField
            id="estrategia-pasa"
            label="Y pasa a"
            value={w2}
            options={WEATHER_OPTIONS}
            disabled={changeLap === null}
            onChange={(value) => commit({ pasa: value })}
          />
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          {segs.map((segment) => `${WEATHER_NAME[segment.w]}: vueltas ${segment.from} a ${segment.to}`).join(" · ")}
        </p>

        <h3 className="mt-6 text-sm font-semibold text-white">Desgaste de cada neumático</h3>
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {tyres.map((tyre) => {
            const compound = COMPOUND[tyre];
            return (
              <div
                key={tyre}
                className="rounded-md border border-border bg-background p-3"
                style={{ borderLeft: `6px solid ${compound.color}` }}
              >
                <span className="block text-sm font-semibold text-white">{compound.name}</span>
                <b className="block text-2xl font-black italic tabular-nums text-white">{dec(wear[tyre])} %</b>
                <small className="block text-xs text-muted-foreground">
                  {`% por vuelta · ${Math.round((wear[tyre] / wear[2]) * 100)} % del blando`}
                </small>
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Se calcula solo con el consumo, la diferencia y la duración.
        </p>
      </Panel>

      <Panel title="Tu estrategia">
        {best === undefined ? (
          <p className="text-sm text-white">
            No hay forma de terminar sin bajar de esa salud con los juegos disponibles. Baja la salud mínima o el
            consumo.
          </p>
        ) : (
          <div aria-live="polite">
            <PlanTitle
              stints={best.stints}
              stopsText={best.stops ? plural(best.stops, "parada") : "sin paradas"}
            />
            <StintBar stints={best.stints} />
            <Warnings plan={best} />

            <p className="mt-4 text-xs text-muted-foreground md:hidden">Desliza →</p>
            <div className="mt-2 w-full min-w-0 overflow-x-auto">
              <table className="w-full min-w-[26rem] text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th scope="col" className="py-2 pr-3 font-semibold">Neumático</th>
                    <th scope="col" className="py-2 pr-3 text-right font-semibold">Vueltas</th>
                    <th scope="col" className="py-2 pr-3 text-right font-semibold">Boxes</th>
                    <th scope="col" className="py-2 text-right font-semibold">Salud</th>
                  </tr>
                </thead>
                <tbody>
                  {best.stints.map((stint, index) => (
                    <tr key={index} className="border-b border-border last:border-b-0">
                      <td className="whitespace-nowrap py-2 pr-3 text-white">
                        <span className="inline-flex items-center">
                          <Dot tyre={stint.t} />
                          {COMPOUND[stint.t].name}
                        </span>
                      </td>
                      <td className="whitespace-nowrap py-2 pr-3 text-right tabular-nums text-white">
                        {`${stint.from}–${stint.to}`}
                      </td>
                      <td className="whitespace-nowrap py-2 pr-3 text-right tabular-nums text-white">
                        {index < best.stints.length - 1 ? `vuelta ${stint.to}` : "meta"}
                      </td>
                      <td className="whitespace-nowrap py-2 text-right tabular-nums text-white">
                        {`${Math.round(stint.health)} %`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {others.length > 0 && (
              <div className="mt-6 space-y-4">
                <h3 className="text-sm font-semibold text-white">Otras opciones</h3>
                {others.map((plan, index) => {
                  const pitLaps = plan.stints.slice(0, -1).map((stint) => stint.to);
                  return (
                    <div key={index}>
                      <PlanTitle
                        stints={plan.stints}
                        stopsText={
                          plan.stops ? `${plural(plan.stops, "parada")} (vuelta ${pitLaps.join(", ")})` : "sin paradas"
                        }
                      />
                      <StintBar stints={plan.stints} />
                      <Warnings plan={plan} />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
        <p className="mt-4 text-xs text-muted-foreground">
          "Boxes" es la vuelta al final de la cual entras. Cada barra es una tanda con sus vueltas. Si no cambia el
          clima, el orden de las tandas lo eliges tú.
        </p>
      </Panel>

      <Panel title="Tus neumáticos con estos ajustes">
        <p className="mb-2 text-xs text-muted-foreground md:hidden">Desliza →</p>
        <div className="w-full min-w-0 overflow-x-auto">
          <table className="w-full min-w-[30rem] text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th scope="col" className="py-2 pr-3 font-semibold">Neumático</th>
                <th scope="col" className="py-2 pr-3 text-right font-semibold">Por vuelta</th>
                <th scope="col" className="py-2 pr-3 text-right font-semibold">Aguanta</th>
                <th scope="col" className="py-2 pr-3 font-semibold">Grados</th>
                <th scope="col" className="py-2 text-right font-semibold">Juegos</th>
              </tr>
            </thead>
            <tbody>
              {tyres.map((tyre) => (
                <tr key={tyre} className="border-b border-border last:border-b-0">
                  <td className="whitespace-nowrap py-2 pr-3 text-white">
                    <span className="inline-flex items-center">
                      <Dot tyre={tyre} />
                      {COMPOUND[tyre].name}
                    </span>
                  </td>
                  <td className="whitespace-nowrap py-2 pr-3 text-right tabular-nums text-white">
                    {`${dec(wear[tyre])} %`}
                  </td>
                  <td className="whitespace-nowrap py-2 pr-3 text-right tabular-nums text-white">
                    {`${limitLaps(wear[tyre], floor)} v.`}
                  </td>
                  <td className="whitespace-nowrap py-2 pr-3 tabular-nums text-muted-foreground">
                    {COMPOUND[tyre].temp}
                  </td>
                  <td className="whitespace-nowrap py-2 text-right tabular-nums text-white">{SETS[tyre]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="Cuándo parará la IA">
        <div className="space-y-5">
          {aiRows.map(({ label, group }) => (
            <div key={label}>
              <div className="mb-1 flex flex-wrap items-baseline gap-x-3">
                <b className="text-sm text-white">{label}</b>
                <span className="text-xs text-muted-foreground">
                  {group.share.map(([stops, share]) => `${plural(stops, "parada")}: ${Math.round(share * 100)} %`).join(" · ")}
                </span>
              </div>
              {group.windows.length > 0 ? (
                group.windows.map((win, index) => (
                  <AiWindowRow key={index} index={index} win={win} laps={laps} />
                ))
              ) : (
                <p className="text-xs text-muted-foreground">Lo normal es que no pare.</p>
              )}
            </div>
          ))}
          <div className="grid grid-cols-[5.5rem_1fr] gap-2">
            <span />
            <div className="relative h-6">
              {[0, 0.25, 0.5, 0.75, 1].map((fraction) => (
                <span
                  key={fraction}
                  className={cn(
                    "absolute top-0 text-xs tabular-nums text-muted-foreground",
                    fraction === 0 ? "left-0" : fraction === 1 ? "right-0" : "-translate-x-1/2"
                  )}
                  style={fraction > 0 && fraction < 1 ? { left: `${fraction * 100}%` } : undefined}
                >
                  {Math.round(fraction * laps)}
                </span>
              ))}
            </div>
          </div>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          4000 carreras simuladas. La caja roja cubre 8 de cada 10 coches; la raya blanca es la vuelta típica.
        </p>
      </Panel>

      <Panel title="Lluvia">
        <p className="mb-4 text-sm text-muted-foreground">
          El juego mide cuánta agua hay en la pista y con eso decide la familia de neumático.
        </p>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {[
            ["Menos de 60 %: secos", "Blando, medio o duro."],
            ["De 60 a 80 %: intermedios", "En mojado gastan la cuarta parte que un blando. Hay 4 juegos."],
            ["80 % o más: lluvia", "En mojado gastan la octava parte que un blando. Hay 3 juegos."],
            ["Goma de agua en pista seca", "Se destroza: alrededor del doble de desgaste que un blando."],
            ["La IA con el cambio", "Entra una o dos vueltas después, cuando su goma pierde de 1 a 4 puntos más."],
            ["La diferencia no afecta", "El ajuste de diferencia de consumo solo cambia medio y duro."],
          ].map(([title, text]) => (
            <div key={title} className="rounded-md border border-border bg-background p-3">
              <b className="block text-sm text-white">{title}</b>
              <span className="text-sm text-muted-foreground">{text}</span>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
