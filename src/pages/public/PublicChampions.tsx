import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { listSeasons, SeasonSummary } from "@/services/api";
import { Loader2 } from "lucide-react";

// Campeones de cada temporada cerrada, con la placa del campeón en dorado.
const PublicChampions: React.FC = () => {
  const { code = "" } = useParams<{ code: string }>();
  const [seasons, setSeasons] = useState<SeasonSummary[] | null>(null);

  useEffect(() => {
    if (!code) return;
    listSeasons(code).then((result) => setSeasons(result.data ?? []));
  }, [code]);

  if (seasons === null) {
    return (
      <div className="flex h-48 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const closed = seasons.filter((season) => season.status === "closed");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-black">Campeones</h1>
        <p className="text-sm text-muted-foreground">Palmarés oficial por temporada</p>
      </div>

      {closed.length === 0 && (
        <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
          Todavía no hay temporadas cerradas.
        </p>
      )}

      {closed.map((season) => (
        <section key={season.id} className="space-y-3 rounded-lg border border-border bg-card p-4">
          <header className="flex items-center justify-between">
            <h2 className="text-lg font-bold">{season.name}</h2>
            <span className="text-xs text-muted-foreground">
              {season.closedAt ? `Cerrada el ${new Date(season.closedAt).toLocaleDateString("es")}` : "Cerrada"}
            </span>
          </header>

          <div className="grid gap-3 md:grid-cols-2">
            {season.champion && (
              <div className="flex items-center gap-4 rounded-md border border-champion/60 p-4">
                <span className="flex h-12 w-12 items-center justify-center rounded bg-champion text-xl font-black text-background">1</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Campeón de pilotos</p>
                  <p className="truncate font-bold">{season.champion.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {season.champion.teamName} · dorsal anterior #{season.champion.number}
                  </p>
                </div>
                <span className="text-right text-xl font-bold">{season.champion.points}<span className="block text-[10px] text-muted-foreground">PTS</span></span>
              </div>
            )}
            {season.constructorChampion && (
              <div className="flex items-center gap-4 rounded-md border border-border p-4">
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Escudería campeona</p>
                  <p className="truncate font-bold">{season.constructorChampion.name}</p>
                </div>
                <span className="text-right text-xl font-bold">{season.constructorChampion.points}<span className="block text-[10px] text-muted-foreground">PTS</span></span>
              </div>
            )}
          </div>
        </section>
      ))}
    </div>
  );
};

export default PublicChampions;
