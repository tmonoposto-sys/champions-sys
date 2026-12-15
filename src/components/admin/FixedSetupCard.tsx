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
  const [values, setValues] = useState<Record<string, string>>({});

  // Rellena las filas con lo guardado; lo que no está fijado muestra el valor por defecto.
  const applySaved = (fixed: Record<string, number>) => {
    const nextChecked: Record<string, boolean> = {};
    const nextValues: Record<string, string> = {};
    for (const s of SETTINGS) {
      const isFixed = fixed[s.id] !== undefined;
      nextChecked[s.id] = isFixed;
      nextValues[s.id] = String(isFixed ? fixed[s.id] : G(s, s.def));
    }
    setChecked(nextChecked);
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
    applySaved(active?.fixedSetup ?? {});
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [championship]);

  // Convierte las filas marcadas en { id: valor } y valida los rangos.
  const buildFixed = (): { fixed: Record<string, number>; error?: string } => {
    const fixed: Record<string, number> = {};
    for (const s of SETTINGS) {
      if (!checked[s.id]) continue;
      const raw = values[s.id]?.trim() ?? "";
      const n = Number(raw);
      if (raw === "" || !Number.isFinite(n)) {
        return { fixed, error: `Valor no válido en "${s.name}".` };
      }
      const [lo, hi] = rangeOf(s);
      const value = s.opts ? Math.round(n) : n;
      if (value < lo || value > hi) {
        return { fixed, error: `${s.name}: el valor debe estar entre ${lo} y ${hi}.` };
      }
      fixed[s.id] = value;
    }
    return { fixed };
  };

  const save = async (fixed: Record<string, number>) => {
    if (!championship || !username || !season) return;
    setWorking(true);
    const result = await setFixedSetup(championship.code, username, fixed);
    setWorking(false);

    if (result.error) {
      toast({ title: "No se pudo guardar", description: result.error, variant: "destructive" });
      return;
    }
    const saved = result.data?.fixedSetup ?? fixed;
    setSeason({ ...season, fixedSetup: saved });
    applySaved(saved);
    toast({ title: "Configuración fija guardada", description: `${Object.keys(saved).length} ajustes fijos` });
  };

  const handleSave = () => {
    const { fixed, error } = buildFixed();
    if (error) {
      toast({ title: "No se pudo guardar", description: error, variant: "destructive" });
      return;
    }
    save(fixed);
  };

  const handleClear = () => save({});

  const setValue = (id: string, value: string) => setValues((prev) => ({ ...prev, [id]: value }));
  const setFixed = (id: string, isChecked: boolean) => setChecked((prev) => ({ ...prev, [id]: isChecked }));

  const fixedCount = Object.keys(season?.fixedSetup ?? {}).length;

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
          Marca los ajustes que todos los pilotos deben usar en esta temporada. En Premium → Configuración aparecerán como fijos y no se podrán cambiar.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {SECTIONS.map(([title, settings]) => (
          <section key={title} className="space-y-3">
            <h3 className="text-sm font-semibold">{title}</h3>
            {settings.map((s) => {
              const isChecked = Boolean(checked[s.id]);
              const [lo, hi] = rangeOf(s);
              const fieldId = `fixed-${s.id}`;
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
