import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Lock, ChevronLeft, ChevronRight, CheckCircle2 } from "lucide-react";
import { NumberPlate } from "@/components/NumberPlate";
import { getRegistrationInfo, submitRegistration, RegistrationInfo } from "@/services/api";
import { STEPS, validateStep, checkNumber, teamSlot, MAX_NAME_LENGTH, MAX_TITULARES, MAX_RESERVAS } from "@shared/registration.js";
import { cn } from "@/lib/utils";

const PLATE_COLORS = ["#E10600", "#1E41FF", "#00D2BE", "#FF8700", "#22C55E", "#A855F7", "#FACC15", "#F5F5F5", "#0EA5E9", "#EC4899"];
const STEP_TITLES: Record<(typeof STEPS)[number], string> = {
  name: "Tu nombre",
  team: "Tu escudería",
  number: "Tu número",
  color: "Tu color",
};

type Form = { name: string; teamId: string; number: string; color: string };
type Stage = "form" | "success";

const RegistrationPage: React.FC = () => {
  const { code = "" } = useParams<{ code: string }>();
  const [info, setInfo] = useState<RegistrationInfo | null | "missing">(null);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Form>({ name: "", teamId: "", number: "", color: PLATE_COLORS[1] });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [stage, setStage] = useState<Stage>("form");
  const [result, setResult] = useState<{ number: number; estado: "Titular" | "Reserva"; teamName: string } | null>(null);

  useEffect(() => {
    getRegistrationInfo(code).then((res) => setInfo(res.data ?? "missing"));
  }, [code]);

  if (info === null) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (info === "missing") {
    return <p className="py-16 text-center text-muted-foreground">Este campeonato no existe.</p>;
  }

  if (!info.open) {
    return (
      <div className="mx-auto max-w-md space-y-3 px-3 py-16 text-center">
        <Lock className="mx-auto h-8 w-8 text-muted-foreground" />
        <h1 className="text-xl font-bold">Las inscripciones están cerradas</h1>
        <p className="text-sm text-muted-foreground">Pregunta al administrador de {info.championshipName}.</p>
      </div>
    );
  }

  const selectedTeam = info.teams.find((team) => team.id === form.teamId);
  const selectedSlot = selectedTeam ? teamSlot(selectedTeam.titulares, selectedTeam.reservas) : null;
  const currentStep = STEPS[step];
  const numberValue = Number(form.number) || null;

  const goNext = () => {
    const problem = validateStep(currentStep, { ...form }, info);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const goBack = () => {
    setError(null);
    setStep((s) => Math.max(s - 1, 0));
  };

  const submit = async () => {
    // Revisa todos los pasos antes de enviar: el primero con problema vuelve a mostrarse.
    for (let index = 0; index < STEPS.length; index++) {
      const problem = validateStep(STEPS[index], { ...form }, info);
      if (problem) {
        setStep(index);
        setError(problem);
        return;
      }
    }

    setSubmitting(true);
    const res = await submitRegistration({
      code,
      name: form.name.trim(),
      teamId: form.teamId,
      number: Number(form.number),
      color: form.color,
    });
    setSubmitting(false);

    if (res.error) {
      const field = (res.details as { field?: string } | undefined)?.field;
      const index = STEPS.findIndex((s) => (s === "name" && field === "name") || (s === "team" && field === "team") || (s === "number" && field === "number") || (s === "color" && field === "color"));
      setStep(index >= 0 ? index : step);
      setError(res.error);
      // Otro piloto pudo tomar el cupo o el número: se recargan los datos del formulario
      getRegistrationInfo(code).then((fresh) => fresh.data && setInfo(fresh.data));
      return;
    }

    setResult({
      number: Number(form.number),
      estado: res.data?.estado ?? "Titular",
      teamName: selectedTeam?.name ?? "",
    });
    setStage("success");
  };

  if (stage === "success" && result) {
    return (
      <div className="mx-auto max-w-md space-y-6 px-3 py-8 text-center">
        <div className="flex justify-center">
          <NumberPlate number={result.number} color={form.color} size="lg" />
        </div>
        <div className="space-y-2">
          <p className="inline-flex items-center gap-1 rounded bg-primary-strong px-2 py-0.5 text-xs font-bold uppercase text-white">
            <CheckCircle2 className="h-3 w-3" /> Inscripción confirmada
          </p>
          <h1 className="text-xl font-bold">
            Ya estás inscrito como #{result.number} en {result.teamName}
          </h1>
          <p className="text-sm text-muted-foreground">
            {result.estado === "Reserva"
              ? "La escudería ya tiene dos titulares: entras como reserva."
              : `Entras como ${result.estado}.`}
          </p>
        </div>
        <Button asChild className="w-full">
          <Link to={`/${code}`}>Ver la clasificación</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md space-y-5 px-3 pb-8">
      {/* Vista previa fija: la placa cambia en vivo en todos los pasos */}
      <div className="sticky top-0 z-10 -mx-3 flex items-center gap-4 border-b bg-background px-3 py-4">
        <NumberPlate
          number={numberValue ?? "?"}
          color={form.color}
          fallbackColor={selectedTeam?.color}
          size="lg"
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">{info.seasonName} · {info.championshipName}</p>
          <p className="truncate text-lg font-bold">{form.name.trim() || "Tu nombre"}</p>
          <p className="truncate text-sm text-muted-foreground">
            {selectedTeam?.name ?? "Sin escudería"}
            {selectedSlot && <span className="font-semibold text-foreground"> · {selectedSlot}</span>}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Paso {step + 1} de {STEPS.length}</p>
        </div>
      </div>

      <div className="space-y-4">
        <h1 className="text-xl font-bold">{STEP_TITLES[currentStep]}</h1>

        {currentStep === "name" && (
          <Input
            autoFocus
            maxLength={MAX_NAME_LENGTH}
            placeholder="Nombre de piloto"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
        )}

        {currentStep === "team" && (
          <div className="space-y-2">
            {info.teams.every((team) => !teamSlot(team.titulares, team.reservas)) && (
              <p className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">
                Todas las escuderías están completas. Habla con el administrador.
              </p>
            )}
            {info.teams.map((team) => {
              const slot = teamSlot(team.titulares, team.reservas);
              const selected = form.teamId === team.id && slot !== null;
              return (
                <button
                  key={team.id}
                  type="button"
                  disabled={!slot}
                  aria-pressed={selected}
                  onClick={() => {
                    setForm({ ...form, teamId: team.id });
                    setError(null);
                  }}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-md border p-3 text-left",
                    selected ? "border-primary bg-primary/10" : "border-border",
                    !slot && "cursor-not-allowed opacity-50"
                  )}
                >
                  <span className="h-8 w-1.5 flex-shrink-0 rounded-full" style={{ backgroundColor: team.color }} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{team.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      Titulares {Math.min(team.titulares, MAX_TITULARES)}/{MAX_TITULARES} · Reserva {Math.min(team.reservas, MAX_RESERVAS)}/{MAX_RESERVAS}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "flex-shrink-0 rounded px-2 py-1 text-xs font-bold",
                      slot === "Titular" && "bg-primary-strong text-white",
                      slot === "Reserva" && "border border-border text-foreground",
                      !slot && "bg-muted text-muted-foreground"
                    )}
                  >
                    {slot ? `Entras como ${slot}` : "Completa"}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {currentStep === "number" && (
          <div className="space-y-3">
            <div className="grid grid-cols-6 gap-2">
              {Array.from({ length: 99 }, (_, i) => i + 1).map((n) => {
                const takenBy = info.taken.find((entry) => entry.number === n);
                const selected = numberValue === n;
                const isChampionNumber = n === 1;
                const blocked = Boolean(takenBy) || isChampionNumber;
                return (
                  <button
                    key={n}
                    type="button"
                    disabled={false}
                    onClick={() => {
                      setForm({ ...form, number: String(n) });
                      const check = checkNumber(n, { taken: info.taken, championName: info.championName, seasonName: info.seasonName, allowOne: false });
                      setError("message" in check ? check.message : null);
                    }}
                    className={cn(
                      "relative h-10 rounded-md border text-sm font-bold",
                      selected && "border-primary bg-primary-strong text-white",
                      !selected && blocked && "text-muted-foreground opacity-50",
                      !selected && !blocked && "border-border hover:border-primary",
                      isChampionNumber && !selected && "border-champion"
                    )}
                  >
                    {isChampionNumber ? <Lock className="mx-auto h-3 w-3" /> : n}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground">
              {info.taken.length} números ocupados. El 1 está reservado para el campeón.
            </p>
          </div>
        )}

        {currentStep === "color" && (
          <div className="flex flex-wrap items-center gap-3">
            {PLATE_COLORS.map((swatch) => (
              <button
                key={swatch}
                type="button"
                aria-label={`Color ${swatch}`}
                onClick={() => setForm({ ...form, color: swatch })}
                className={cn("h-10 w-10 rounded-full border-2", form.color === swatch ? "border-foreground" : "border-transparent")}
                style={{ backgroundColor: swatch }}
              />
            ))}
            <Input
              type="color"
              value={form.color}
              onChange={(e) => setForm({ ...form, color: e.target.value.toUpperCase() })}
              className="h-10 w-14 p-1"
              aria-label="Color personalizado"
            />
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </p>
        )}
      </div>

      <div className="flex gap-3 pt-2">
        <Button variant="outline" className="flex-1" onClick={goBack} disabled={step === 0 || submitting}>
          <ChevronLeft className="mr-1 h-4 w-4" />
          Atrás
        </Button>
        {step < STEPS.length - 1 ? (
          <Button className="flex-1" onClick={goNext}>
            Siguiente
            <ChevronRight className="ml-1 h-4 w-4" />
          </Button>
        ) : (
          <Button className="flex-1" onClick={submit} disabled={submitting}>
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Registrarme"}
          </Button>
        )}
      </div>
    </div>
  );
};

export default RegistrationPage;
