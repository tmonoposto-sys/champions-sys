import React from "react";
import { Link, Navigate, useLocation, useParams } from "react-router-dom";
import { BarChart3 } from "lucide-react";
import { usePublicChampionship } from "./PublicLayout";
import { usePublicFiltersStore } from "@/stores/publicFiltersStore";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { Panel } from "./premium/components";
import MiTemporada from "./premium/MiTemporada";
import Duelo from "./premium/Duelo";
import Simulador from "./premium/Simulador";
import QueNecesito from "./premium/QueNecesito";
import ProximaCarrera from "./premium/ProximaCarrera";

const TABS = [
  { slug: "mi-temporada", label: "Mi temporada" },
  { slug: "duelo", label: "Duelo" },
  { slug: "simulador", label: "Simulador" },
  { slug: "que-necesito", label: "Qué necesito" },
  { slug: "proxima-carrera", label: "Próxima carrera" },
  { slug: "estrategia", label: "Estrategia" },
  { slug: "configuracion", label: "Configuración" }
] as const;

type TabSlug = (typeof TABS)[number]["slug"];

const DEFAULT_TAB: TabSlug = "mi-temporada";
const DRIVER_TABS: TabSlug[] = ["mi-temporada", "proxima-carrera"];

const PublicPremium: React.FC = () => {
  const { code = "", tab } = useParams<{ code: string; tab?: string }>();
  const location = useLocation();
  const { drivers } = usePublicChampionship();
  const { getFilters, setFilters } = usePublicFiltersStore();
  const filters = getFilters(code);

  const activeTab = TABS.find((t) => t.slug === tab);
  if (!activeTab) {
    return <Navigate to={`/${code}/premium/${DEFAULT_TAB}${location.search}`} replace />;
  }

  const selectableDrivers = drivers.filter((d) => d.estado !== "Expiloto");
  const selectedDriver =
    selectableDrivers.find((d) => d._id === filters.selectedDriverId) ?? selectableDrivers[0];
  const showDriverSelect = DRIVER_TABS.includes(activeTab.slug) && selectableDrivers.length > 0;

  const renderContent = () => {
    switch (activeTab.slug) {
      case "mi-temporada":
        return <MiTemporada driverId={selectedDriver?._id ?? ""} />;
      case "duelo":
        return <Duelo />;
      case "simulador":
        return <Simulador />;
      case "que-necesito":
        return <QueNecesito />;
      case "proxima-carrera":
        return <ProximaCarrera driverId={selectedDriver?._id ?? ""} />;
      case "estrategia":
        return (
          <Panel title="Estrategia">
            <p className="text-sm text-muted-foreground">
              Herramienta para planear la estrategia de carrera. Se abre en una página aparte.
            </p>
            <a
              href="/estrategia/"
              target="_self"
              className="mt-4 inline-flex min-h-[48px] items-center justify-center rounded-md bg-primary-strong px-4 text-sm font-bold text-white hover:opacity-90"
            >
              Abrir calculadora de estrategia
            </a>
          </Panel>
        );
      case "configuracion":
        return (
          <Panel title="Configuración">
            <p className="text-sm text-muted-foreground">
              Herramienta para ajustar la configuración. Se abre en una página aparte.
            </p>
            <a
              href="/configuracion/"
              target="_self"
              className="mt-4 inline-flex min-h-[48px] items-center justify-center rounded-md bg-primary-strong px-4 text-sm font-bold text-white hover:opacity-90"
            >
              Abrir calculadora de configuración
            </a>
          </Panel>
        );
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <section className="border-b border-border bg-card py-8">
        <div className="container mx-auto px-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-secondary rounded flex items-center justify-center">
              <BarChart3 className="w-6 h-6 text-secondary-foreground" />
            </div>
            <div>
              <h1 className="text-3xl font-black text-primary-foreground">Panel Premium</h1>
              <p className="text-primary-foreground/70">
                Tu temporada, duelos, simulador y lo que necesitas para el campeonato
              </p>
            </div>
          </div>
        </div>
      </section>

      <nav aria-label="Secciones de Premium" className="border-b border-border bg-background">
        <div className="container mx-auto px-4 flex gap-2 overflow-x-auto scrollbar-hide">
          {TABS.map((t) => {
            const isActive = t.slug === activeTab.slug;
            return (
              <Link
                key={t.slug}
                to={`/${code}/premium/${t.slug}${location.search}`}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative inline-flex min-h-[48px] shrink-0 items-center px-3 text-sm font-semibold whitespace-nowrap transition-colors",
                  isActive ? "text-white" : "text-muted-foreground hover:text-white"
                )}
              >
                {t.label}
                {isActive && <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 bg-primary" />}
              </Link>
            );
          })}
        </div>
      </nav>

      <section className="py-8">
        <div className="container mx-auto px-4 space-y-6">
          {showDriverSelect && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <span className="text-sm text-muted-foreground">Piloto</span>
              <Select
                value={selectedDriver?._id ?? ""}
                onValueChange={(value) => setFilters(code, { selectedDriverId: value })}
              >
                <SelectTrigger aria-label="Piloto" className="h-12 w-full sm:w-72">
                  <SelectValue placeholder="Elige un piloto" />
                </SelectTrigger>
                <SelectContent>
                  {selectableDrivers.map((d) => (
                    <SelectItem key={d._id} value={d._id}>
                      {`#${d.number} ${d.name}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {renderContent()}
        </div>
      </section>
    </div>
  );
};

export default PublicPremium;
