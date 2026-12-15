import React, { useMemo } from "react";
import { useParams } from "react-router-dom";
import { Crown, Swords } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { usePublicChampionship } from "../PublicLayout";
import { usePublicFiltersStore } from "@/stores/publicFiltersStore";
import {
  computeConstructorStats,
  computeDriverStats,
  getRemainingRacesCount,
  getTitleNeedRealistic,
  getTitleNeedTheoretical
} from "@/utils/analytics/championshipEngine";
import { getRemainingRaces } from "@shared/scoring.js";

const LegacyTitleNeed: React.FC = () => {
  const { code = "" } = useParams<{ code: string }>();
  const { teams, drivers, races, results } = usePublicChampionship();
  const { getFilters } = usePublicFiltersStore();
  const filters = getFilters(code);

  const driverStats = useMemo(() => computeDriverStats(drivers, races, results), [drivers, races, results]);
  const constructorStats = useMemo(
    () => computeConstructorStats(teams, drivers, races, results),
    [teams, drivers, races, results]
  );
  const remainingRaces = useMemo(() => getRemainingRacesCount(races, results), [races, results]);
  const remainingRaceList = useMemo(() => getRemainingRaces(races, results), [races, results]);

  const driversLeader = driverStats[0];
  const driversContender = driverStats[1];
  const constructorsLeader = constructorStats[0];
  const constructorsContender = constructorStats[1];

  const driversNeedTheoretical =
    driversLeader && driversContender
      ? getTitleNeedTheoretical(driversContender, driversLeader, remainingRaceList, false)
      : null;
  const constructorsNeedTheoretical =
    constructorsLeader && constructorsContender
      ? getTitleNeedTheoretical(constructorsContender, constructorsLeader, remainingRaceList, true)
      : null;

  const driversNeedRealistic =
    driversLeader && driversContender
      ? getTitleNeedRealistic(driversContender, driversLeader, remainingRaces, filters.trendWindow, {
          allEntities: driverStats,
          races,
          results,
          maxPointsPerRace: 26
        })
      : null;
  const constructorsNeedRealistic =
    constructorsLeader && constructorsContender
      ? getTitleNeedRealistic(constructorsContender, constructorsLeader, remainingRaces, filters.trendWindow, {
          allEntities: constructorStats,
          races,
          results,
          maxPointsPerRace: 44
        })
      : null;

  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Qué necesita para ser campeón - Pilotos</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {driversNeedTheoretical && driversNeedRealistic ? (
            <>
              <p className="flex items-center gap-2"><Swords className="w-4 h-4" /> Retador: <strong>{driversNeedTheoretical.contenderName}</strong></p>
              <p>Líder actual: <strong>{driversNeedTheoretical.leaderName}</strong></p>
              <p>Gap actual: <strong>{driversNeedTheoretical.pointsGapToLeader}</strong> pts</p>
              <p>Carreras restantes: <strong>{driversNeedTheoretical.remainingRaces}</strong></p>
              <p>Máximo teórico disponible: <strong>{driversNeedTheoretical.maxPointsAvailable}</strong> pts</p>
              <p>Necesita al menos: <strong>{driversNeedTheoretical.minPointsToPassLeader}</strong> pts más que el líder</p>
              <p>¿Sigue vivo matemáticamente?: <strong>{driversNeedTheoretical.canStillWin ? "Sí" : "No"}</strong></p>
              <p className="pt-1 border-t">
                Proyección realista: <strong>{driversNeedRealistic.projectedContenderFinal.toFixed(1)}</strong> vs{" "}
                <strong>{driversNeedRealistic.projectedLeaderFinal.toFixed(1)}</strong>
              </p>
              <p>Prob. título (simulación directa): <strong>{driversNeedRealistic.contenderTitleProbabilityRaw.toFixed(2)}%</strong></p>
              <p>Prob. título (ajustada): <strong>{driversNeedRealistic.contenderTitleProbability.toFixed(2)}%</strong></p>
              <p>Probabilidad top3 (directa/ajustada): <strong>{driversNeedRealistic.contenderTop3ProbabilityRaw.toFixed(2)}%</strong> / <strong>{driversNeedRealistic.contenderTop3Probability.toFixed(2)}%</strong></p>
              <p>Escenarios ganados: <strong>{driversNeedRealistic.contenderTitleScenarios}</strong> / {driversNeedRealistic.simulations}</p>
              <p>Objetivo por carrera: <strong>{driversNeedRealistic.recommendedTargetPerRace.toFixed(1)} pts</strong></p>
              <p>Desglose factores: forma {driversNeedRealistic.factorBreakdown.form.toFixed(2)} | sprint {driversNeedRealistic.factorBreakdown.sprint.toFixed(2)} | lluvia {driversNeedRealistic.factorBreakdown.rain.toFixed(2)} | pista {driversNeedRealistic.factorBreakdown.trackProfile.toFixed(2)}</p>
              <p className="text-muted-foreground">{driversNeedRealistic.insight}</p>
            </>
          ) : (
            <p>No hay datos suficientes.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Qué necesita para ser campeón - Constructores</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {constructorsNeedTheoretical && constructorsNeedRealistic ? (
            <>
              <p className="flex items-center gap-2"><Crown className="w-4 h-4" /> Retador: <strong>{constructorsNeedTheoretical.contenderName}</strong></p>
              <p>Líder actual: <strong>{constructorsNeedTheoretical.leaderName}</strong></p>
              <p>Gap actual: <strong>{constructorsNeedTheoretical.pointsGapToLeader}</strong> pts</p>
              <p>Carreras restantes: <strong>{constructorsNeedTheoretical.remainingRaces}</strong></p>
              <p>Máximo teórico disponible: <strong>{constructorsNeedTheoretical.maxPointsAvailable}</strong> pts</p>
              <p>Necesita al menos: <strong>{constructorsNeedTheoretical.minPointsToPassLeader}</strong> pts más que el líder</p>
              <p>¿Sigue vivo matemáticamente?: <strong>{constructorsNeedTheoretical.canStillWin ? "Sí" : "No"}</strong></p>
              <p className="pt-1 border-t">
                Proyección realista: <strong>{constructorsNeedRealistic.projectedContenderFinal.toFixed(1)}</strong> vs{" "}
                <strong>{constructorsNeedRealistic.projectedLeaderFinal.toFixed(1)}</strong>
              </p>
              <p>Prob. título (simulación directa): <strong>{constructorsNeedRealistic.contenderTitleProbabilityRaw.toFixed(2)}%</strong></p>
              <p>Prob. título (ajustada): <strong>{constructorsNeedRealistic.contenderTitleProbability.toFixed(2)}%</strong></p>
              <p>Probabilidad top3 (directa/ajustada): <strong>{constructorsNeedRealistic.contenderTop3ProbabilityRaw.toFixed(2)}%</strong> / <strong>{constructorsNeedRealistic.contenderTop3Probability.toFixed(2)}%</strong></p>
              <p>Escenarios ganados: <strong>{constructorsNeedRealistic.contenderTitleScenarios}</strong> / {constructorsNeedRealistic.simulations}</p>
              <p>Objetivo por carrera: <strong>{constructorsNeedRealistic.recommendedTargetPerRace.toFixed(1)} pts</strong></p>
              <p>Desglose factores: forma {constructorsNeedRealistic.factorBreakdown.form.toFixed(2)} | sprint {constructorsNeedRealistic.factorBreakdown.sprint.toFixed(2)} | lluvia {constructorsNeedRealistic.factorBreakdown.rain.toFixed(2)} | pista {constructorsNeedRealistic.factorBreakdown.trackProfile.toFixed(2)}</p>
              <p className="text-muted-foreground">{constructorsNeedRealistic.insight}</p>
            </>
          ) : (
            <p>No hay datos suficientes.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default LegacyTitleNeed;
