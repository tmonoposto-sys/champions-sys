import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { listSeasons } from "@/services/api";
import type { SeasonSummary } from "@/services/api";
import { Panel } from "./components";
import {
  CALC_ORDER,
  KIND,
  MINE_IDS,
  SETTINGS,
  STYLES,
  byId,
  clampSetting,
  decodeShare,
  defaults,
  encodeShare,
  fromG,
  G,
  GROUPS,
  recommend,
  show,
  why,
} from "@shared/setup.js";
import type { Recommendation, Setting } from "@shared/setup.js";
import { GAME_TRACKS, gameTrackByName } from "@shared/gameTracks.js";

const STORAGE_MINE = "monoposto-ajustes-v2";
const STORAGE_FIXED = "monoposto-fijos";
const DEFAULT_TRACK = "Canadá";
const DEFAULT_STYLE = "equilibrado";
const DEFAULT_WEATHER = "dry";

const STYLE_OPTIONS: [string, string][] = [
  ["conservador", "Conservador"],
  ["equilibrado", "Equilibrado"],
  ["agresivo", "Agresivo"],
  ["goat", "GOAT (al límite)"],
];

const WEATHER_OPTIONS: [string, string][] = [
  ["dry", "Seco"],
  ["wet", "Lluvia"],
];

const TRACKS = [...GAME_TRACKS].sort((a, b) => a.name.localeCompare(b.name, "es"));

// Claves que la página escribe en la URL; el resto de parámetros (p. ej. season) se conservan.
const OWNED_KEYS = ["c", "e", "l", "circuito", "fijos", ...MINE_IDS];

const RED = "#FF0000";
const YELLOW = "#FACC15";
const GRAY = "#999999";

type Mine = Record<string, number>;

// fixedSetup viene en unidades de juego; se convierte al cargar.
type SeasonWithSetup = SeasonSummary & { fixedSetup?: Record<string, number> };

function isSettingId(key: string): boolean {
  return Object.prototype.hasOwnProperty.call(byId, key);
}

/* Ajustes del torneo en la temporada elegida (?season=<id>, o la activa), en unidades internas.
   field: "fixedSetup" (fijos) o "maxSetup" (máximos). skip: ids que se ignoran. */
function tournamentSettingsFrom(
  seasons: SeasonWithSetup[],
  seasonParam: string | null,
  field: "fixedSetup" | "maxSetup",
  skip: Set<string> = new Set(),
): Mine {
  const byParam = seasonParam ? seasons.find((s) => s.id === seasonParam) : undefined;
  const season = byParam ?? seasons.find((s) => s.status === "active");
  const out: Mine = {};
  for (const [id, value] of Object.entries(season?.[field] ?? {})) {
    if (!isSettingId(id) || skip.has(id) || typeof value !== "number" || !Number.isFinite(value)) continue;
    const s = byId[id];
    out[id] = clampSetting(fromG(s, value), s);
  }
  return out;
}

function validTrack(name: string | null | undefined): string | null {
  return name && gameTrackByName(name) ? name : null;
}

function hasSettingsInUrl(params: URLSearchParams): boolean {
  return params.has("fijos") || MINE_IDS.some((id) => params.has(id));
}

function readSavedMine(): Mine {
  let saved: Record<string, unknown> = {};
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_MINE) || "{}") ?? {};
  } catch {
    saved = {};
  }
  const out = defaults();
  for (const s of SETTINGS) {
    const v = saved[s.id];
    if (typeof v === "number" && Number.isFinite(v)) out[s.id] = clampSetting(v, s);
  }
  return out;
}

function readSavedFixed(): string[] {
  try {
    return (localStorage.getItem(STORAGE_FIXED) || "").split(",").filter(isSettingId);
  } catch {
    return [];
  }
}

function readInitial(params: URLSearchParams) {
  const decoded = decodeShare(params);
  const fromUrl = hasSettingsInUrl(params);
  return {
    mine: fromUrl ? decoded.mine : readSavedMine(),
    fixed: fromUrl ? decoded.fixed : new Set(readSavedFixed()),
    track: validTrack(params.get("circuito")) ?? validTrack(decoded.c) ?? DEFAULT_TRACK,
    style: decoded.e ?? DEFAULT_STYLE,
    weather: decoded.l ?? DEFAULT_WEATHER,
  };
}

function buildParams(
  base: URLSearchParams,
  state: { track: string; style: string; weather: string; mine: Mine; fixed: Set<string> },
): URLSearchParams {
  const next = new URLSearchParams(base);
  for (const key of OWNED_KEYS) next.delete(key);
  const encoded = new URLSearchParams(
    encodeShare(state.mine, state.fixed, { c: state.track, e: state.style, l: state.weather }),
  );
  encoded.forEach((value, key) => next.set(key, value));
  return next;
}

function pct(s: Setting, value: number): number {
  return Math.min(100, Math.max(0, ((value - s.min) / (s.max - s.min)) * 100));
}

/* Barra de rango: rojo hasta el valor, marcador amarillo en tu valor, tick gris en el valor por defecto. */
function RangeBar({ s, value, mark }: { s: Setting; value: number; mark?: number }) {
  if (s.opts) return null;
  return (
    <div className="mt-1.5 min-w-[90px]">
      <div className="relative h-2 rounded-sm bg-[#292929]" aria-hidden="true">
        <div className="absolute inset-y-0 left-0 rounded-sm" style={{ width: `${pct(s, value)}%`, backgroundColor: RED }} />
        {mark !== undefined && (
          <div
            className="absolute -inset-y-1 w-2.5 -translate-x-1/2 rounded-sm border-2"
            style={{ left: `${pct(s, mark)}%`, borderColor: YELLOW }}
            title="Tu valor"
          />
        )}
        <div
          className="absolute -inset-y-[3px] w-0.5"
          style={{ left: `${pct(s, s.def)}%`, backgroundColor: GRAY }}
          title="Por defecto"
        />
      </div>
      {s.ends && (
        <div className="mt-0.5 flex justify-between text-xs uppercase text-muted-foreground">
          <span>{s.ends[0]}</span>
          <span>{s.ends[1]}</span>
        </div>
      )}
    </div>
  );
}

function UnmeasuredBadge() {
  return (
    <span
      className="mb-1.5 inline-block rounded-sm border px-1.5 text-xs font-bold uppercase tracking-wide"
      style={{ borderColor: YELLOW, color: YELLOW }}
    >
      Cuánto: sin medir
    </span>
  );
}

function MobileLabel({ children }: { children: ReactNode }) {
  return <span className="mb-1 block text-xs uppercase tracking-wide text-muted-foreground md:hidden">{children}</span>;
}

/* Tabla que en móvil se convierte en tarjetas apiladas (las cabeceras solo se ven desde md). */
function SettingsTable({ headers, children }: { headers: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="block w-full border-collapse text-sm md:table">
        <thead className="hidden md:table-header-group">
          <tr className="border-b border-border">
            {headers.map((h) => (
              <th key={h} className="px-2 py-2 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="block md:table-row-group">{children}</tbody>
      </table>
    </div>
  );
}

const ROW_CLASS = "grid grid-cols-2 gap-x-3 gap-y-2 border-b border-border py-3 last:border-b-0 md:table-row md:py-0";
const CELL_CLASS = "block md:table-cell md:px-2 md:py-3 align-top";
const WIDE_CELL_CLASS = "col-span-2 block md:table-cell md:px-2 md:py-3 align-top";

function changeTag(s: Setting, recValue: number, mineValue: number, isFixed: boolean): ReactNode {
  if (isFixed) return <span className="text-muted-foreground">fijo</span>;
  const diff = G(s, recValue) - G(s, mineValue);
  if (s.opts) {
    return diff ? <span className="font-bold text-white">▲ cambiar</span> : <span className="text-muted-foreground">igual</span>;
  }
  if (Math.abs(diff) < 5) return <span className="text-muted-foreground">igual</span>;
  return diff > 0 ? <span className="font-bold text-white">▲ subir</span> : <span className="font-bold text-white">▼ bajar</span>;
}

function CalcTable({
  ids,
  rec,
  mine,
  fixed,
  tournament,
  wet,
}: {
  ids: string[];
  rec: Recommendation;
  mine: Mine;
  fixed: Set<string>;
  tournament: Set<string>;
  wet: boolean;
}) {
  const { d, r, extra } = rec;
  return (
    <SettingsTable headers={["Ajuste", "Recomendado", "Tu valor", "Por qué"]}>
      {ids.map((k) => {
        const s = byId[k];
        const isFixed = fixed.has(k);
        const isTournament = tournament.has(k);
        const showAeroNote = k === "aero" && (r.legacy || r.help >= 3);
        return (
          <tr key={k} className={ROW_CLASS}>
            <td className={WIDE_CELL_CLASS}>
              <div className="font-bold text-white">{s.name}</div>
              <div className="text-xs uppercase tracking-wide text-muted-foreground">{s.ui}</div>
            </td>
            <td className={`${CELL_CLASS} md:text-right`}>
              <MobileLabel>Recomendado</MobileLabel>
              <div className="text-lg font-black tabular-nums text-white">{show(s, r[k])}</div>
              <RangeBar s={s} value={r[k]} mark={mine[k]} />
            </td>
            <td className={`${CELL_CLASS} md:text-right`}>
              <MobileLabel>Tu valor</MobileLabel>
              <div className="font-semibold tabular-nums text-white">{show(s, mine[k])}</div>
              <div className="text-sm">{changeTag(s, r[k], mine[k], isFixed)}</div>
            </td>
            <td className={`${WIDE_CELL_CLASS} text-sm text-muted-foreground`}>
              <MobileLabel>Por qué</MobileLabel>
              {isTournament ? (
                "Lo fija tu torneo."
              ) : isFixed ? (
                "Lo fija el torneo."
              ) : (
                <>
                  {why(k, d, wet, r)}
                  {showAeroNote && (
                    <>
                      {" "}
                      <strong className="font-bold text-white">Con tu modo arcade o la ayuda en High, este ajuste no cuenta.</strong>
                    </>
                  )}
                  {extra[k] && (
                    <>
                      {" "}
                      <strong className="font-bold text-white">{extra[k]}</strong>
                    </>
                  )}
                </>
              )}
            </td>
          </tr>
        );
      })}
    </SettingsTable>
  );
}

function GuideTable({ list, mine }: { list: Setting[]; mine: Mine }) {
  return (
    <SettingsTable headers={["Ajuste", "Rango", "Tu valor", "Qué hace al subirlo / bajarlo"]}>
      {list.map((s) => (
        <tr key={s.id} className={ROW_CLASS}>
          <td className={WIDE_CELL_CLASS}>
            <div className="font-bold text-white">{s.name}</div>
            <div className="text-xs uppercase tracking-wide text-muted-foreground">{s.ui}</div>
            <div className="text-xs text-muted-foreground">{s.where}</div>
          </td>
          <td className={`${CELL_CLASS} tabular-nums md:text-right`}>
            <MobileLabel>Rango</MobileLabel>
            <div>{s.opts ? s.opts.join(" / ") : `${show(s, s.min)} a ${show(s, s.max)}`}</div>
            <div className="text-xs text-muted-foreground">por defecto {show(s, s.def)}</div>
          </td>
          <td className={`${CELL_CLASS} tabular-nums md:text-right`}>
            <MobileLabel>Tu valor</MobileLabel>
            <div className="font-semibold text-white">{show(s, mine[s.id])}</div>
            <RangeBar s={s} value={mine[s.id]} />
          </td>
          <td className={`${WIDE_CELL_CLASS} text-sm`}>
            <MobileLabel>Qué hace al subirlo / bajarlo</MobileLabel>
            {s.src === "parcial" && <UnmeasuredBadge />}
            <p>
              <span className="font-bold text-white">▲</span> {s.up}
            </p>
            <p>
              <span className="font-bold text-white">▼</span> {s.down}
            </p>
            <p className="text-xs text-muted-foreground">{s.note}</p>
          </td>
        </tr>
      ))}
    </SettingsTable>
  );
}

function SettingField({
  s,
  mine,
  isFixed,
  isTournament,
  draft,
  onNumber,
  onSelect,
  onBlur,
  onFixed,
  max,
}: {
  s: Setting;
  mine: number;
  isFixed: boolean;
  isTournament: boolean;
  draft: string | undefined;
  onNumber: (raw: string) => void;
  onSelect: (index: number) => void;
  onBlur: () => void;
  onFixed: (checked: boolean) => void;
  // Máximo del torneo en unidades internas: el piloto puede elegir hasta él.
  max?: number;
}) {
  const id = `in-${s.id}`;
  const step = s.step || 1;
  const effMax = max ?? s.max;
  return (
    <div className="flex flex-col gap-2 rounded-md border border-border bg-background p-3">
      <label htmlFor={id} className="flex flex-col">
        <span className="font-semibold text-white">{s.name}</span>
        <span className="text-xs uppercase tracking-wide text-muted-foreground">{s.ui}</span>
      </label>
      {s.opts ? (
        <select
          id={id}
          className="h-12 w-full rounded-md border border-border bg-background px-3 text-base text-white"
          value={String(G(s, mine))}
          disabled={isTournament}
          onChange={(e) => onSelect(Number(e.target.value))}
        >
          {s.opts.map((o, i) =>
            max === undefined || i <= max ? (
              <option key={o} value={i}>
                {o}
              </option>
            ) : null,
          )}
        </select>
      ) : (
        <>
          <input
            id={id}
            type="number"
            inputMode="numeric"
            className="h-12 w-full rounded-md border border-border bg-background px-3 text-base tabular-nums text-white"
            min={G(s, s.min)}
            max={G(s, effMax)}
            step={step}
            value={(isTournament ? undefined : draft) ?? String(G(s, mine))}
            disabled={isTournament}
            onChange={(e) => onNumber(e.target.value)}
            onBlur={onBlur}
          />
          <small className="text-xs text-muted-foreground">
            {`${show(s, s.min)} a ${show(s, effMax)}${s.ends ? ` (${s.ends[0]} a ${s.ends[1]})` : ""}${s.step ? `, de ${s.step} en ${s.step}` : ""}`}
          </small>
        </>
      )}
      {max !== undefined && (
        <span
          className="self-start rounded-sm border px-1.5 py-0.5 text-xs font-bold uppercase tracking-wide"
          style={{ borderColor: YELLOW, color: YELLOW }}
        >
          {`Máximo de tu torneo: ${show(s, max)}`}
        </span>
      )}
      {isTournament ? (
        <span
          className="self-start rounded-sm border px-1.5 py-0.5 text-xs font-bold uppercase tracking-wide"
          style={{ borderColor: YELLOW, color: YELLOW }}
        >
          Fijado por tu torneo
        </span>
      ) : (
        <label className="flex min-h-12 items-center gap-2 text-sm text-muted-foreground">
          <input
            type="checkbox"
            className="h-5 w-5 accent-[#FF0000]"
            checked={isFixed}
            onChange={(e) => onFixed(e.target.checked)}
          />
          Fijo por el torneo
        </label>
      )}
    </div>
  );
}

export default function Configuracion() {
  const { code = "" } = useParams<{ code: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const [initial] = useState(() => readInitial(searchParams));

  const [mine, setMine] = useState<Mine>(initial.mine);
  const [fixed, setFixed] = useState<Set<string>>(initial.fixed);
  const [track, setTrack] = useState<string>(initial.track);
  const [style, setStyle] = useState<string>(initial.style);
  const [weather, setWeather] = useState<string>(initial.weather);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [shared, setShared] = useState("");
  const [seasons, setSeasons] = useState<SeasonWithSetup[]>([]);

  // Ajustes que fija el torneo: pisan los valores del piloto, pero nunca se guardan en mine/fixed.
  const seasonParam = searchParams.get("season");
  const tournamentFixed = useMemo(() => tournamentSettingsFrom(seasons, seasonParam, "fixedSetup"), [seasons, seasonParam]);
  const tournamentIds = useMemo(() => Object.keys(tournamentFixed), [tournamentFixed]);
  const tournamentSet = useMemo(() => new Set(tournamentIds), [tournamentIds]);
  // Máximos del torneo: un id que ya está fijo no tiene tope aparte.
  const tournamentMax = useMemo(
    () => tournamentSettingsFrom(seasons, seasonParam, "maxSetup", tournamentSet),
    [seasons, seasonParam, tournamentSet],
  );
  const tournamentMaxIds = useMemo(() => Object.keys(tournamentMax), [tournamentMax]);
  // El tope recorta el valor del piloto solo al calcular: mine, localStorage y el enlace no cambian.
  const effectiveMine = useMemo<Mine>(() => {
    const out: Mine = { ...mine, ...tournamentFixed };
    for (const [id, max] of Object.entries(tournamentMax)) out[id] = Math.min(out[id], max);
    return out;
  }, [mine, tournamentFixed, tournamentMax]);
  const allFixed = useMemo(() => new Set([...fixed, ...tournamentIds]), [fixed, tournamentIds]);

  const wet = weather === "wet";
  const trackInfo = useMemo(() => gameTrackByName(track) ?? TRACKS[0], [track]);
  const rec = useMemo(
    () => recommend(track, style, wet, effectiveMine, allFixed, tournamentMax),
    [track, style, wet, effectiveMine, allFixed, tournamentMax],
  );

  // Temporadas del campeonato (si falla, no hay ajustes de torneo).
  useEffect(() => {
    if (!code) return;
    let cancelled = false;
    listSeasons(code)
      .then((result) => {
        if (!cancelled) setSeasons(result.data ?? []);
      })
      .catch(() => {
        if (!cancelled) setSeasons([]);
      });
    return () => {
      cancelled = true;
    };
  }, [code]);

  // Otras pestañas enlazan con ?circuito=<nombre del trazado>.
  const circuito = searchParams.get("circuito");
  useEffect(() => {
    const name = validTrack(circuito);
    if (name) setTrack(name);
  }, [circuito]);

  // Estado -> URL (replace) y -> este dispositivo.
  useEffect(() => {
    const next = buildParams(searchParams, { track, style, weather, mine, fixed });
    if (next.toString() !== searchParams.toString()) setSearchParams(next, { replace: true });
    try {
      localStorage.setItem(STORAGE_MINE, JSON.stringify(mine));
      localStorage.setItem(STORAGE_FIXED, [...fixed].join(","));
    } catch {
      /* almacenamiento no disponible: la página sigue funcionando */
    }
    // searchParams se lee en el render actual; no debe volver a disparar la sincronización.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track, style, weather, mine, fixed]);

  const setValue = (id: string, value: number) => setMine((prev) => ({ ...prev, [id]: value }));

  const setFixedFlag = (id: string, checked: boolean) =>
    setFixed((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });

  const clearDraft = (id: string) =>
    setDrafts((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });

  async function share() {
    const params = buildParams(searchParams, { track, style, weather, mine, fixed });
    const url = `${window.location.origin}${window.location.pathname}?${params.toString()}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Mi configuración de Monoposto", url });
      } else {
        await navigator.clipboard.writeText(url);
        setShared("Enlace copiado.");
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setShared(url);
    }
  }

  function reset() {
    setMine(defaults());
    setFixed(new Set());
    setDrafts({});
    setShared("");
  }

  const kindText = `${trackInfo.name}: trazado ${KIND(rec.d)} · ${trackInfo.laps} vueltas · lluvia ${Math.round(trackInfo.rain * 100)} %`;
  const guideCar = SETTINGS.filter((s) => s.car);
  const guideAi = SETTINGS.filter((s) => !s.car);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6">
      <header>
        <h1 className="text-2xl font-bold text-white">Configuración del coche</h1>
        <p className="mt-2 text-muted-foreground">
          Qué hace cada ajuste y valores recomendados por circuito y estilo. Los números son los que muestra el juego.
        </p>
      </header>

      {tournamentIds.length + tournamentMaxIds.length > 0 && (
        <Panel title="Tu torneo fija estos ajustes">
          <p className="text-sm font-semibold text-white">
            {[
              ...tournamentIds.map((id) => `${byId[id].name} ${show(byId[id], tournamentFixed[id])}`),
              ...tournamentMaxIds.map((id) => `${byId[id].name}: máximo ${show(byId[id], tournamentMax[id])}`),
            ].join(" · ")}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">Los eligió el administrador del torneo para esta temporada.</p>
        </Panel>
      )}

      <Panel title="Calcula tu configuración">
        <div className="grid gap-3 md:grid-cols-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-white">Circuito</span>
            <select
              className="h-12 w-full rounded-md border border-border bg-background px-3 text-base text-white"
              value={track}
              onChange={(e) => setTrack(e.target.value)}
            >
              {TRACKS.map((t) => (
                <option key={t.name} value={t.name}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-white">Estilo de manejo</span>
            <select
              className="h-12 w-full rounded-md border border-border bg-background px-3 text-base text-white"
              value={style}
              onChange={(e) => setStyle(e.target.value)}
            >
              {STYLE_OPTIONS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-white">Clima</span>
            <select
              className="h-12 w-full rounded-md border border-border bg-background px-3 text-base text-white"
              value={weather}
              onChange={(e) => setWeather(e.target.value)}
            >
              {WEATHER_OPTIONS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 space-y-1" aria-live="polite">
          <p className="text-sm font-semibold text-white">{kindText}</p>
          <p className="text-sm text-muted-foreground">{STYLES[style].text}</p>
        </div>

        <details className="mt-4 rounded-md border border-border p-3" open>
          <summary className="flex min-h-12 cursor-pointer items-center font-bold text-white">
            Tus ajustes (escríbelos tal como los ves en el juego)
          </summary>

          <div className="mt-2">
            {GROUPS.map(([group, ids]) => (
              <section key={group}>
                <h3 className="mb-2 mt-5 text-sm font-bold uppercase tracking-wide text-muted-foreground">{group}</h3>
                <div className="grid gap-3 md:grid-cols-2">
                  {ids.map((id) => {
                    const s = byId[id];
                    return (
                      <SettingField
                        key={id}
                        s={s}
                        mine={effectiveMine[id]}
                        isFixed={fixed.has(id)}
                        isTournament={tournamentSet.has(id)}
                        max={tournamentMax[id]}
                        draft={drafts[id]}
                        onNumber={(raw) => {
                          setDrafts((prev) => ({ ...prev, [id]: raw }));
                          if (raw.trim() !== "" && Number.isFinite(Number(raw))) setValue(id, fromG(s, Number(raw)));
                        }}
                        onSelect={(index) => setValue(id, fromG(s, index))}
                        onBlur={() => clearDraft(id)}
                        onFixed={(checked) => setFixedFlag(id, checked)}
                      />
                    );
                  })}
                </div>
              </section>
            ))}
          </div>

          <p className="mt-5 text-sm text-muted-foreground">
            Se guardan en este teléfono y van dentro del enlace para compartir. Marca "Fijo por el torneo" en lo que no
            puedes cambiar: la calculadora lo respeta y ajusta el resto. Si organizas un torneo, deja puestos los valores
            fijos y comparte el enlace con tus pilotos.
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={share}
              className="min-h-12 rounded-md border border-[#FF0000] bg-[#D60000] px-4 font-bold text-white"
            >
              Compartir mi configuración
            </button>
            <button
              type="button"
              onClick={reset}
              className="min-h-12 rounded-md border border-border bg-card px-4 font-bold text-white"
            >
              Volver a los valores del juego
            </button>
          </div>
          <p className="mt-2 break-all text-sm text-muted-foreground" aria-live="polite">
            {shared}
          </p>
        </details>

        <div className="mt-5 flex flex-wrap gap-4 text-sm text-muted-foreground">
          <span className="flex items-center gap-2">
            <i className="inline-block h-2 w-5 rounded-sm" style={{ backgroundColor: RED }} aria-hidden="true" />
            Recomendado
          </span>
          <span className="flex items-center gap-2">
            <i className="inline-block h-3.5 w-2.5 rounded-sm border-2" style={{ borderColor: YELLOW }} aria-hidden="true" />
            Tu valor
          </span>
          <span className="flex items-center gap-2">
            <i className="inline-block h-3.5 w-0.5" style={{ backgroundColor: GRAY }} aria-hidden="true" />
            Por defecto del juego
          </span>
        </div>

        {CALC_ORDER.map(([group, ids]) => (
          <section key={group}>
            <h3 className="mb-2 mt-6 text-sm font-bold uppercase tracking-wide text-muted-foreground">{group}</h3>
            <CalcTable ids={ids} rec={rec} mine={effectiveMine} fixed={allFixed} tournament={tournamentSet} wet={wet} />
          </section>
        ))}

        <p className="mt-6 text-sm text-muted-foreground">
          Daños, ajustes eléctricos, rebufo y consumo no llevan recomendación: se aplican a todos los coches y los decide quien organiza la carrera.
        </p>
      </Panel>

      <p className="text-sm text-muted-foreground">
        Los números son los que muestra el juego en cada pantalla. Las recomendaciones son una sugerencia según el trazado
        real de cada circuito y el efecto que tiene cada ajuste en el código; pruébalas en entrenamiento.
      </p>

      <Panel title="Qué hace cada ajuste">
        <p className="mb-3 text-sm text-muted-foreground">
          Rangos leídos de los deslizadores del juego. Nombres y rangos tal como salen en el juego. ▲ es lo que pasa al
          subirlo y ▼ al bajarlo. La etiqueta <UnmeasuredBadge /> indica que sabemos qué cambia, pero no cuántas décimas por
          vuelta. En multijugador el juego fija el agarre en 50 e ignora antipatinaje, carga aerodinámica y daños.
        </p>
        <GuideTable list={guideCar} mine={effectiveMine} />
      </Panel>

      <Panel title="Ajustes de la IA">
        <p className="mb-3 text-sm text-muted-foreground">Estos no cambian tu coche, solo a los rivales.</p>
        <GuideTable list={guideAi} mine={effectiveMine} />
      </Panel>

      <Panel title="Qué tan fiable es">
        <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
          <li>
            Nombres, rangos y escala salen de las pantallas del juego; la dirección de cada efecto, de su código (versión
            7.18). No es información oficial.
          </li>
          <li>
            Los deslizadores cambian de 1 en 1, salvo alerón, balance de frenos y balance aerodinámico, que en la era 2026
            van de 5 en 5.
          </li>
          <li>
            De alerón, frenos, consumo y potencia se conoce la fórmula. Del resto se sabe qué toca, pero no cuántas décimas por
            vuelta.
          </li>
          <li>Las recomendaciones por circuito y estilo son sugerencias, no datos del juego.</li>
        </ul>
      </Panel>
    </div>
  );
}
