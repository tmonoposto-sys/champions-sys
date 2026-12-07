import React, { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { usePublicChampionship } from "./PublicLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useDriverStandings } from "@/utils/processData";
import { pointsByTeam, scoreRace, isRaceCompleted, championshipRaces, roundLabel } from "@shared/scoring.js";

const PublicDriverProfile: React.FC = () => {
  const { code = "", driverId = "" } = useParams<{ code: string; driverId: string }>();
  const { drivers, races, results, teams, getTeamById, getCircuitInfo } = usePublicChampionship();

  const driver = drivers.find((d) => d._id === driverId);
  const standings = useMemo(
    () => useDriverStandings(drivers, results, races, getTeamById),
    [drivers, results, races, getTeamById]
  );
  const standing = standings.find((s) => s.driver.id === driverId);

  const teamGroups = useMemo(
    () => pointsByTeam(driverId, races, results, drivers),
    [driverId, races, results, drivers]
  );

  const raceByRace = useMemo(() => {
    const raceById = new Map(championshipRaces(races).map((race) => [race._id, race]));
    return results
      .filter((result) => isRaceCompleted(result) && raceById.has(result.raceId))
      .map((result) => ({ race: raceById.get(result.raceId)!, result }))
      .sort((a, b) => (a.race.order ?? 0) - (b.race.order ?? 0))
      .flatMap(({ race, result }) => {
        const entry = scoreRace(race, result, drivers).find((item) => item.driverId === driverId);
        return entry ? [{ race, entry }] : [];
      });
  }, [races, results, drivers, driverId]);

  if (!driver) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        No encontramos a este piloto en el campeonato.
      </div>
    );
  }

  const currentTeam = getTeamById(driver.teamId);
  const totalPoints = teamGroups.reduce((sum, group) => sum + group.points, 0);
  const teamName = (teamId: string) => teams.find((team) => team._id === teamId)?.name || "Sin equipo";
  const teamColor = (teamId: string) => teams.find((team) => team._id === teamId)?.color || "#666";

  return (
    <div className="space-y-6">
      <Link to={`/${code}/drivers`} className="text-sm text-primary hover:underline">
        ← Campeonato de pilotos
      </Link>

      <section className="flex flex-wrap items-center gap-6 rounded-lg border border-border bg-card p-6">
        <div
          className="flex h-24 w-24 items-center justify-center rounded-lg text-4xl font-black text-white"
          style={{ backgroundColor: currentTeam?.color || "#666" }}
        >
          {driver.number}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground">Ficha de piloto</p>
          <h1 className="truncate text-3xl font-black">{driver.name}</h1>
          <p className="text-sm text-muted-foreground">
            {currentTeam?.name || "Sin equipo"} · {driver.estado}
          </p>
        </div>
        <div className="flex gap-8 text-right">
          <div>
            <p className="text-xs text-muted-foreground">Posición</p>
            <p className="text-3xl font-bold">{standing?.position ?? "-"}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Puntos totales</p>
            <p className="text-3xl font-bold">{totalPoints}</p>
          </div>
        </div>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Puntos por escudería</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {teamGroups.length === 0 && (
            <p className="text-sm text-muted-foreground">Sin carreras disputadas todavía.</p>
          )}
          {teamGroups.map((group) => (
            <div key={group.teamId} className="flex items-center justify-between gap-4 border-b border-border/50 pb-2 last:border-0">
              <div className="flex items-center gap-3">
                <span className="h-6 w-1 rounded-full" style={{ backgroundColor: teamColor(group.teamId) }} />
                <span className="font-semibold">{teamName(group.teamId)}</span>
              </div>
              <span className="text-sm text-muted-foreground">
                Rondas {group.rounds.join(", ")}
              </span>
              <span className="text-lg font-bold">{group.points} pts</span>
            </div>
          ))}
          {teamGroups.length > 0 && (
            <div className="flex justify-between pt-1 text-sm font-semibold">
              <span>Total</span>
              <span>{totalPoints} pts</span>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Carrera por carrera</CardTitle>
        </CardHeader>
        <CardContent>
          {raceByRace.length === 0 ? (
            <p className="text-sm text-muted-foreground">Todavía no hay carreras terminadas.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="px-2 py-2">Ronda</th>
                  <th className="px-2 py-2">Gran Premio</th>
                  <th className="px-2 py-2">Escudería</th>
                  <th className="px-2 py-2 text-right">Pos.</th>
                  <th className="px-2 py-2 text-right">Pts</th>
                </tr>
              </thead>
              <tbody>
                {raceByRace.map(({ race, entry }) => (
                  <tr key={race._id} className="border-b border-border/50">
                    <td className="px-2 py-2 font-semibold">{roundLabel(race, races)}</td>
                    <td className="px-2 py-2">{getCircuitInfo(race.circuitId)?.name || race.circuitId}</td>
                    <td className="px-2 py-2">
                      <span className="flex items-center gap-2">
                        <span className="h-4 w-1 rounded-full" style={{ backgroundColor: teamColor(entry.teamId || "") }} />
                        {teamName(entry.teamId || "")}
                      </span>
                    </td>
                    <td className="px-2 py-2 text-right">{entry.classifiedPosition ?? entry.status}</td>
                    <td className="px-2 py-2 text-right font-bold">{entry.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default PublicDriverProfile;
