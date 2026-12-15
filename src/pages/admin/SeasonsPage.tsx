import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/stores/authStore";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  listSeasons, listTeams, listDrivers, closeSeason, reopenSeason, createSeason,
  SeasonSummary, Team, Driver,
} from "@/services/api";
import FixedSetupCard from "@/components/admin/FixedSetupCard";
import { Loader2, Plus, Lock, RotateCcw } from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

const SeasonsPage: React.FC = () => {
  const { championship, username } = useAuth();
  const { toast } = useToast();
  const [seasons, setSeasons] = useState<SeasonSummary[]>([]);
  const [activeTeams, setActiveTeams] = useState<Team[]>([]);
  const [activeDrivers, setActiveDrivers] = useState<Driver[]>([]);
  const [lastClosed, setLastClosed] = useState<SeasonSummary | null>(null);
  const [previousTeams, setPreviousTeams] = useState<Team[]>([]);
  const [previousDrivers, setPreviousDrivers] = useState<Driver[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);

  const [closeOpen, setCloseOpen] = useState(false);
  const [tiedDriverIds, setTiedDriverIds] = useState<string[]>([]);
  const [championDriverId, setChampionDriverId] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [keptTeamIds, setKeptTeamIds] = useState<string[]>([]);
  const [keptDriverIds, setKeptDriverIds] = useState<string[]>([]);
  const [numberOneForChampion, setNumberOneForChampion] = useState(false);

  const activeSeason = seasons.find((s) => s.status === "active") ?? null;
  const closedSeasons = useMemo(() => seasons.filter((s) => s.status === "closed"), [seasons]);

  const load = async () => {
    if (!championship) return;
    setLoading(true);
    const seasonsResult = await listSeasons(championship.code);
    const list = seasonsResult.data ?? [];
    setSeasons(list);

    const [teamsResult, driversResult] = await Promise.all([
      listTeams(championship.code),
      listDrivers(championship.code),
    ]);
    setActiveTeams(teamsResult.data ?? []);
    setActiveDrivers(driversResult.data ?? []);

    const latest = list.find((s) => s.status === "closed") ?? null;
    setLastClosed(latest);
    if (latest) {
      const [prevTeams, prevDrivers] = await Promise.all([
        listTeams(championship.code, latest.id),
        listDrivers(championship.code, latest.id),
      ]);
      setPreviousTeams(prevTeams.data ?? []);
      setPreviousDrivers(prevDrivers.data ?? []);
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [championship]);

  const openCreate = () => {
    setKeptTeamIds(previousTeams.map((t) => t._id));
    setKeptDriverIds(previousDrivers.map((d) => d._id));
    setNumberOneForChampion(false);
    setCreateOpen(true);
  };

  const toggleTeam = (teamId: string, checked: boolean) => {
    setKeptTeamIds((prev) => (checked ? [...prev, teamId] : prev.filter((id) => id !== teamId)));
    if (!checked) {
      // Un piloto no puede seguir si su escudería no continúa
      setKeptDriverIds((prev) => prev.filter((id) => previousDrivers.find((d) => d._id === id)?.teamId !== teamId));
    }
  };

  const toggleDriver = (driverId: string, checked: boolean) => {
    setKeptDriverIds((prev) => (checked ? [...prev, driverId] : prev.filter((id) => id !== driverId)));
  };

  const championPersonId = lastClosed?.champion?.personId;
  const championKept = keptDriverIds.some((id) => previousDrivers.find((d) => d._id === id)?.personId === championPersonId);

  const handleClose = async () => {
    if (!championship || !username) return;
    setWorking(true);
    const result = await closeSeason(championship.code, username, championDriverId || undefined);
    setWorking(false);

    if (result.error) {
      toast({ title: "No se pudo cerrar", description: result.error, variant: "destructive" });
      return;
    }
    toast({ title: "Temporada cerrada", description: `Campeón: ${result.data?.champion?.name ?? ""}` });
    setCloseOpen(false);
    setTiedDriverIds([]);
    setChampionDriverId("");
    load();
  };

  const requestClose = async () => {
    if (!championship || !username) return;
    setWorking(true);
    const result = await closeSeason(championship.code, username);
    setWorking(false);
    if (!result.error) {
      toast({ title: "Temporada cerrada" });
      load();
      return;
    }

    const tied = (result.details as { tiedDriverIds?: string[] } | undefined)?.tiedDriverIds ?? [];
    if (tied.length > 0) {
      setTiedDriverIds(tied);
      setChampionDriverId("");
      setCloseOpen(true);
      return;
    }
    toast({ title: "No se pudo cerrar", description: result.error, variant: "destructive" });
  };

  const handleCreate = async () => {
    if (!championship || !username) return;
    setWorking(true);
    const result = await createSeason(championship.code, username, keptTeamIds, keptDriverIds, numberOneForChampion && championKept);
    setWorking(false);

    if (result.error) {
      toast({ title: "No se pudo crear", description: result.error, variant: "destructive" });
      return;
    }
    toast({ title: "Temporada creada", description: `Temporada ${result.data?.number} en curso` });
    setCreateOpen(false);
    load();
  };

  const handleReopen = async (season: SeasonSummary) => {
    if (!championship || !username) return;
    const result = await reopenSeason(championship.code, username, season.id);
    if (result.error) {
      toast({ title: "No se pudo reabrir", description: result.error, variant: "destructive" });
      return;
    }
    toast({ title: "Temporada reabierta" });
    load();
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-2xl font-bold">Temporadas</h2>
          <p className="text-muted-foreground">Cierra la temporada en curso y empieza la siguiente</p>
        </div>
        <Button onClick={openCreate} disabled={Boolean(activeSeason) || !lastClosed}>
          <Plus className="mr-2 h-4 w-4" />
          Nueva temporada
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Temporadas registradas</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {seasons.length === 0 && <p className="text-sm text-muted-foreground">Todavía no hay temporadas.</p>}

          {seasons.map((season) => (
            <div key={season.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3">
              <div>
                <p className="font-semibold">
                  {season.name} — {season.status === "active" ? "en curso" : "cerrada"}
                </p>
                {season.status === "closed" && season.champion && (
                  <p className="text-xs text-muted-foreground">
                    Campeón: {season.champion.name} ({season.champion.points} pts) · {season.constructorChampion?.name ?? "sin escudería campeona"}
                  </p>
                )}
              </div>
              {season.status === "active" ? (
                <Button variant="destructive" size="sm" onClick={requestClose} disabled={working}>
                  <Lock className="mr-2 h-4 w-4" />
                  Cerrar temporada
                </Button>
              ) : (
                season.id === lastClosed?.id && !activeSeason && (
                  <Button variant="outline" size="sm" onClick={() => handleReopen(season)}>
                    <RotateCcw className="mr-2 h-4 w-4" />
                    Reabrir
                  </Button>
                )
              )}
            </div>
          ))}

          <p className="text-xs text-muted-foreground">
            {activeSeason ? `${activeTeams.length} escuderías y ${activeDrivers.length} pilotos en la temporada en curso.` : ""}
            {closedSeasons.length > 0 ? ` ${closedSeasons.length} temporada(s) cerrada(s), congeladas.` : ""}
          </p>
        </CardContent>
      </Card>

      <FixedSetupCard />

      {/* Cerrar temporada */}
      <Dialog open={closeOpen} onOpenChange={setCloseOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cerrar {activeSeason?.name}</DialogTitle>
            <DialogDescription>
              Los resultados quedan congelados. El campeón podrá usar el número 1 en la siguiente temporada.
            </DialogDescription>
          </DialogHeader>
          {tiedDriverIds.length > 0 && (
            <div className="space-y-2">
              <Label>Hay empate en el primer puesto: elige al campeón</Label>
              {tiedDriverIds.map((id) => (
                <label key={id} className="flex items-center gap-2 text-sm">
                  <input type="radio" name="champion" value={id} checked={championDriverId === id} onChange={() => setChampionDriverId(id)} />
                  {activeDrivers.find((d) => d._id === id)?.name ?? id}
                </label>
              ))}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setCloseOpen(false)}>Cancelar</Button>
            <Button variant="destructive" onClick={handleClose} disabled={working || (tiedDriverIds.length > 0 && !championDriverId)}>
              {working ? <Loader2 className="h-4 w-4 animate-spin" /> : "Cerrar temporada"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Crear temporada */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Crear {`Temporada ${(lastClosed?.number ?? 0) + 1}`}</DialogTitle>
            <DialogDescription>Elige qué escuderías y pilotos continúan. Las carreras se cargan después.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>Escuderías que continúan</Label>
              {previousTeams.map((team) => (
                <label key={team._id} className="flex items-center gap-2 text-sm">
                  <Checkbox checked={keptTeamIds.includes(team._id)} onCheckedChange={(c) => toggleTeam(team._id, c === true)} />
                  <span className="h-3 w-1 rounded-full" style={{ backgroundColor: team.color }} />
                  {team.name}
                </label>
              ))}
            </div>
            <div className="space-y-2">
              <Label>Pilotos que continúan</Label>
              {previousDrivers.map((driver) => {
                const teamKept = keptTeamIds.includes(driver.teamId);
                const isChampion = driver.personId === championPersonId;
                return (
                  <div key={driver._id} className="flex items-center justify-between gap-2 text-sm">
                    <label className="flex items-center gap-2">
                      <Checkbox
                        checked={keptDriverIds.includes(driver._id)}
                        disabled={!teamKept}
                        onCheckedChange={(c) => toggleDriver(driver._id, c === true)}
                      />
                      <span className="font-mono text-xs">#{driver.number}</span>
                      {driver.name}
                    </label>
                    {isChampion && keptDriverIds.includes(driver._id) && (
                      <label className="flex items-center gap-1 text-xs">
                        <Checkbox checked={numberOneForChampion} onCheckedChange={(c) => setNumberOneForChampion(c === true)} />
                        Usar el número 1
                      </label>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancelar</Button>
            <Button onClick={handleCreate} disabled={working || keptDriverIds.length === 0}>
              {working ? <Loader2 className="h-4 w-4 animate-spin" /> : "Crear temporada"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SeasonsPage;
