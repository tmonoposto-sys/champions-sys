import React, { useEffect, useState } from "react";
import { useAuth } from "@/stores/authStore";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { listSeasons, setFixedSetup, SeasonSummary } from "@/services/api";
import { GROUPS, SETTINGS, byId, G } from "@shared/setup.js";
import type { Setting } from "@shared/setup.js";
import { Loader2 } from "lucide-react";

// Valores en unidades de juego (los que se ven en pantalla). Los ajustes con opts usan el índice de la opción.
const rangeOf = (s: Setting) => (s.opts ? [0, s.opts.length - 1] : [G(s, s.min), G(s, s.max)]);

// Solo los ajustes con más de dos opciones pueden ser un máximo (hoy, la ayuda de conducción).
const isCappable = (s: Setting) => Boolean(s.opts && s.opts.length > 2);

const SECTIONS: [string, Setting[]][] = [
  ...GROUPS.map(([title, ids]): [string, Setting[]] => [title, ids.map((id) => byId[id])]),
  ["IA", SETTINGS.filter((s) => !s.car)],
];

const FixedSetupCard: React.FC = () => {
  const { championship, username } = useAuth();
  const { toast } = useToast();
  const [season, setSeason] = useState<SeasonSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  // Permitir también los niveles menores: la fila se guarda en maxSetup en vez de fixedSetup.
  const [capped, setCapped] = useState<Record<string, boolean>>({});
  const [values, setValues] = useState<Record<string, string>>({});

  // Rellena las filas con lo guardado; lo que no está fijado muestra el valor por defecto.
  const applySaved = (fixed: Record<string, number>, max: Record<string, number>) => {
    const nextChecked: Record<string, boolean> = {};
    const nextCapped: Record<string, boolean> = {};
    const nextValues: Record<string, string> = {};
    for (const s of SETTINGS) {
      const isMax = max[s.id] !== undefined;
      const isFixed = fixed[s.id] !== undefined || isMax;
      nextChecked[s.id] = isFixed;
      nextCapped[s.id] = isMax;
      nextValues[s.id] = String(isFixed ? (isMax ? max[s.id] : fixed[s.id]) : G(s, s.def));
    }
    setChecked(nextChecked);
    setCapped(nextCapped);
    setValues(nextValues);
  };

  const load = async () => {
    if (!championship) return;
    setLoading(true);
    const result = await listSeasons(championship.code);
    if (result.error) {
      toast({ title: "No se pudieron cargar las temporadas", description: result.error, variant: "destructive" });
    }
    const active = (result.data ?? []).find((s) => s.status === "active") ?? null;
    setSeason(active);
    applySaved(active?.fixedSetup ?? {}, active?.maxSetup ?? {});
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [championship]);

  // Convierte las filas marcadas en { id: valor } (fijos y máximos) y valida los rangos.
  const buildSetup = (): { fixed: Record<string, number>; max: Record<string, number>; error?: string } => {
    const fixed: Record<string, number> = {};
    const max: Record<string, number> = {};
    for (const s of SETTINGS) {
      if (!checked[s.id]) continue;
      const raw = values[s.id]?.trim() ?? "";
      const n = Number(raw);
      if (raw === "" || !Number.isFinite(n)) {
        return { fixed, max, error: `Valor no válido en "${s.name}".` };
      }
      const [lo, hi] = rangeOf(s);
      const value = s.opts ? Math.round(n) : n;
      if (value < lo || value > hi) {
        return { fixed, max, error: `${s.name}: el valor debe estar entre ${lo} y ${hi}.` };
      }
      if (isCappable(s) && capped[s.id]) max[s.id] = value;
      else fixed[s.id] = value;
    }
    return { fixed, max };
  };

  const save = async (fixed: Record<string, number>, max: Record<string, number>) => {
    if (!championship || !username || !season) return;
    setWorking(true);
    const result = await setFixedSetup(championship.code, username, fixed, max);
    setWorking(false);

    if (result.error) {
      toast({ title: "No se pudo guardar", description: result.error, variant: "destructive" });
      return;
    }
    const savedFixed = result.data?.fixedSetup ?? fixed;
    const savedMax = result.data?.maxSetup ?? max;
    setSeason({ ...season, fixedSetup: savedFixed, maxSetup: savedMax });
    applySaved(savedFixed, savedMax);
    toast({
      title: "Configuración fija guardada",
      description: `${Object.keys(savedFixed).length + Object.keys(savedMax).length} ajustes fijos`,
    });
  };

  const handleSave = () => {
    const { fixed, max, error } = buildSetup();
    if (error) {
      toast({ title: "No se pudo guardar", description: error, variant: "destructive" });
      return;
    }
    save(fixed, max);
  };

  const handleClear = () => save({}, {});

  const setValue = (id: string, value: string) => setValues((prev) => ({ ...prev, [id]: value }));
  const setFixed = (id: string, isChecked: boolean) => {
    setChecked((prev) => ({ ...prev, [id]: isChecked }));
    // Sin "Fijar" no hay tope que guardar.
    if (!isChecked) setCapped((prev) => ({ ...prev, [id]: false }));
  };
  const setCap = (id: string, isCapped: boolean) => setCapped((prev) => ({ ...prev, [id]: isCapped }));

  const fixedCount = Object.keys(season?.fixedSetup ?? {}).length + Object.keys(season?.maxSetup ?? {}).length;

  if (loading) {
    return (
      <Card>
        <CardContent className="flex h-32 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }

  if (!season) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Configuración fija del torneo</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">No hay una temporada en curso.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Configuración fija del torneo</CardTitle>
        <CardDescription>
          Marca los ajustes que todos los pilotos deben usar en esta temporada. En Premium → Configuración aparecerán como fijos y no se podrán cambiar. En la ayuda de conducción puedes permitir también los niveles menores.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {SECTIONS.map(([title, settings]) => (
          <section key={title} className="space-y-3">
            <h3 className="text-sm font-semibold">{title}</h3>
            {settings.map((s) => {
              const isChecked = Boolean(checked[s.id]);
              const canCap = isCappable(s);
              const isCapped = canCap && Boolean(capped[s.id]);
              const [lo, hi] = rangeOf(s);
              const fieldId = `fixed-${s.id}`;
              const capId = `max-${s.id}`;
              return (
                <div key={s.id} className="flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-center sm:gap-4">
                  <div className="flex min-h-12 shrink-0 items-center gap-2">
                    <Checkbox id={fieldId} checked={isChecked} onCheckedChange={(c) => setFixed(s.id, c === true)} />
                    <Label htmlFor={fieldId} className="cursor-pointer text-sm">Fijar</Label>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{s.name}</p>
                    <p className="text-xs text-muted-foreground">{s.ui}</p>
                  </div>
                  <div className="w-full sm:w-44">
                    {s.opts ? (
                      <select
                        aria-label={s.name}
                        className="flex min-h-12 w-full rounded-md border border-input bg-background px-3 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                        value={values[s.id] ?? ""}
                        disabled={!isChecked}
                        onChange={(e) => setValue(s.id, e.target.value)}
                      >
                        {s.opts.map((label, i) => (
                          <option key={label} value={i}>{label}</option>
                        ))}
                      </select>
                    ) : (
                      <>
                        <Input
                          aria-label={s.name}
                          type="number"
                          inputMode="decimal"
                          min={lo}
                          max={hi}
                          step={s.step || 1}
                          className="min-h-12"
                          value={values[s.id] ?? ""}
                          disabled={!isChecked}
                          onChange={(e) => setValue(s.id, e.target.value)}
                        />
                        <p className="mt-1 text-xs text-muted-foreground">Entre {lo} y {hi}</p>
                      </>
                    )}
                    {canCap && (
                      <div className="mt-2 flex min-h-12 items-center gap-2">
                        <Checkbox
                          id={capId}
                          checked={isCapped}
                          disabled={!isChecked}
                          onCheckedChange={(c) => setCap(s.id, c === true)}
                        />
                        <Label
                          htmlFor={capId}
                          className={`text-sm ${isChecked ? "cursor-pointer" : "text-muted-foreground"}`}
                        >
                          Permitir también los niveles menores
                        </Label>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </section>
        ))}

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">{fixedCount} ajustes fijos</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button variant="outline" className="min-h-12" onClick={handleClear} disabled={working || fixedCount === 0}>
              Quitar todo
            </Button>
            <Button className="min-h-12" onClick={handleSave} disabled={working}>
              {working ? <Loader2 className="h-4 w-4 animate-spin" /> : "Guardar configuración fija"}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default FixedSetupCard;
