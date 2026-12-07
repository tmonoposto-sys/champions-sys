import React, { useState, useEffect } from "react";
import { useAuth } from "@/stores/authStore";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  listDrivers,
  createDriver,
  updateDriver,
  deleteDriver,
  listTeams,
  Driver,
  Team,
} from "@/services/api";
import { Plus, Pencil, Trash2, Loader2, ArrowLeftRight } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { NumberPlate } from "@/components/NumberPlate";
import { RegistrationLinkCard } from "@/components/RegistrationLinkCard";

const PLATE_COLORS = ["#E10600", "#1E41FF", "#00D2BE", "#FF8700", "#22C55E", "#A855F7", "#FACC15", "#F5F5F5", "#0EA5E9", "#EC4899"];

const DriversPage: React.FC = () => {
  const { championship } = useAuth();
  const { toast } = useToast();
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [editingDriver, setEditingDriver] = useState<Driver | null>(null);
  const [deletingDriver, setDeletingDriver] = useState<Driver | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    teamId: "",
    number: 0,
    estado: "Titular",
    color: "",
  });
  const [saving, setSaving] = useState(false);
  const [transferDriver, setTransferDriver] = useState<Driver | null>(null);
  const [transferTeamId, setTransferTeamId] = useState("");
  const [transferring, setTransferring] = useState(false);

  const loadData = async () => {
    if (!championship) return;
    setLoading(true);
    const [driversResult, teamsResult] = await Promise.all([
      listDrivers(championship.code),
      listTeams(championship.code),
    ]);
    if (driversResult.data) setDrivers(driversResult.data);
    if (teamsResult.data) setTeams(teamsResult.data);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, [championship]);

  const getTeamName = (teamId: string) => {
    return teams.find((t) => t?._id === teamId)?.name || "Sin equipo";
  };

  const getTeamColor = (teamId: string) => {
    return teams.find((t) => t?._id === teamId)?.color || "#888888";
  };

  const openCreateDialog = () => {
    setEditingDriver(null);
    setFormData({ name: "", teamId: "", number: 0, estado: "Titular", color: "" });
    setDialogOpen(true);
  };

  const openEditDialog = (driver: Driver) => {
    setEditingDriver(driver);
    setFormData({
      name: driver.name,
      teamId: driver.teamId,
      number: driver.number,
      estado: driver.estado,
      color: driver.color || "",
    });
    setDialogOpen(true);
  };

  const handleSubmit = async () => {
    if (!championship) return;
    if (!formData.name.trim() || !formData.teamId) {
      toast({ title: "Error", description: "Nombre y equipo son requeridos", variant: "destructive" });
      return;
    }

    setSaving(true);

    let result;
    if (editingDriver) {
      result = await updateDriver(
        editingDriver?._id,
        formData.name,
        formData.teamId,
        formData.number,
        formData.estado,
        formData.color || undefined
      );
    } else {
      result = await createDriver(
        championship.code,
        formData.name,
        formData.teamId,
        formData.number,
        formData.estado,
        formData.color || undefined
      );
    }

    setSaving(false);

    if (result.error) {
      toast({ title: "Error", description: result.error, variant: "destructive" });
      return;
    }

    toast({ title: "Éxito", description: editingDriver ? "Piloto actualizado" : "Piloto creado" });
    setDialogOpen(false);
    loadData();
  };

  // Cambiar de escudería: los resultados ya guardados conservan la escudería de su carrera.
  const openTransferDialog = (driver: Driver) => {
    setTransferDriver(driver);
    setTransferTeamId("");
  };

  const handleTransfer = async () => {
    if (!transferDriver || !transferTeamId) {
      toast({ title: "Error", description: "Selecciona la nueva escudería", variant: "destructive" });
      return;
    }
    if (transferTeamId === transferDriver.teamId) {
      toast({ title: "Error", description: "Elige una escudería distinta a la actual", variant: "destructive" });
      return;
    }

    setTransferring(true);
    const result = await updateDriver(
      transferDriver._id,
      transferDriver.name,
      transferTeamId,
      transferDriver.number,
      transferDriver.estado
    );
    setTransferring(false);

    if (result.error) {
      toast({ title: "Error", description: result.error, variant: "destructive" });
      return;
    }

    toast({ title: "Éxito", description: `${transferDriver.name} cambió de escudería` });
    setTransferDriver(null);
    loadData();
  };

  const handleDelete = async () => {
    if (!deletingDriver) return;

    const result = await deleteDriver(deletingDriver?._id);

    if (result.error) {
      toast({ title: "Error", description: result.error, variant: "destructive" });
      return;
    }

    toast({ title: "Éxito", description: "Piloto eliminado" });
    setDeleteDialogOpen(false);
    setDeletingDriver(null);
    loadData();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div data-tour="page-drivers" className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Pilotos</h2>
          <p className="text-muted-foreground">Gestiona los pilotos del campeonato</p>
        </div>
        <Button onClick={openCreateDialog} disabled={teams.length === 0}>
          <Plus className="h-4 w-4 mr-2" />
          Nuevo Piloto
        </Button>
      </div>

      <RegistrationLinkCard />

      {teams.length === 0 && (
        <Card>
          <CardContent className="py-4 text-center text-muted-foreground">
            Primero debes crear al menos una escudería.
          </CardContent>
        </Card>
      )}

      {drivers.length === 0 && teams.length > 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            No hay pilotos registrados. Crea el primero.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {drivers.map((driver) => (
            <Card key={driver?._id}>
              <CardContent className="py-4 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <NumberPlate
                    number={driver.number}
                    color={driver.color}
                    fallbackColor={getTeamColor(driver.teamId)}
                  />
                  <div>
                    <span className="font-medium">{driver.name}</span>
                    <p className="text-sm text-muted-foreground">
                      {getTeamName(driver.teamId)} • {driver.estado}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => openTransferDialog(driver)} title="Cambiar de escudería">
                    <ArrowLeftRight className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => openEditDialog(driver)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setDeletingDriver(driver);
                      setDeleteDialogOpen(true);
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingDriver ? "Editar Piloto" : "Nuevo Piloto"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nombre</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Nombre del piloto"
              />
            </div>
            <div className="space-y-2">
              <Label>Escudería</Label>
              <SearchableSelect
                value={formData.teamId}
                onValueChange={(value) => setFormData({ ...formData, teamId: value })}
                placeholder="Selecciona una escudería"
                searchPlaceholder="Buscar escudería..."
                options={teams.map((team) => ({ value: team._id, label: team.name }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="number">Número</Label>
              <Input
                id="number"
                type="number"
                value={formData.number}
                onChange={(e) => setFormData({ ...formData, number: parseInt(e.target.value) || 0 })}
                placeholder="Número del piloto"
              />
            </div>
            <div className="space-y-2">
              <Label>Color del dorsal</Label>
              <div className="flex flex-wrap items-center gap-2">
                {PLATE_COLORS.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    aria-label={`Color ${swatch}`}
                    onClick={() => setFormData({ ...formData, color: swatch })}
                    className={`h-7 w-7 rounded-full border-2 ${formData.color === swatch ? "border-foreground" : "border-transparent"}`}
                    style={{ backgroundColor: swatch }}
                  />
                ))}
                <Input
                  type="color"
                  value={formData.color || "#666666"}
                  onChange={(e) => setFormData({ ...formData, color: e.target.value.toUpperCase() })}
                  className="h-8 w-12 p-1"
                  aria-label="Color personalizado"
                />
                {formData.color && (
                  <button type="button" className="text-xs text-muted-foreground underline" onClick={() => setFormData({ ...formData, color: "" })}>
                    Usar el de la escudería
                  </button>
                )}
              </div>
            </div>
            <div className="space-y-2">
              <Label>Estado</Label>
              <SearchableSelect
                value={formData.estado}
                onValueChange={(value) => setFormData({ ...formData, estado: value })}
                placeholder="Selecciona estado"
                searchPlaceholder="Buscar..."
                options={[
                  { value: "Titular", label: "Titular" },
                  { value: "Reserva", label: "Reserva" },
                  { value: "Expiloto", label: "Expiloto" },
                ]}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
            <Button onClick={handleSubmit} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cambiar de escudería */}
      <Dialog open={transferDriver !== null} onOpenChange={(open) => !open && setTransferDriver(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cambiar de escudería</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Escudería actual</Label>
              <div className="rounded-md border px-3 py-2 text-sm">{getTeamName(transferDriver?.teamId || "")}</div>
            </div>
            <div className="space-y-2">
              <Label>Nueva escudería</Label>
              <SearchableSelect
                value={transferTeamId}
                onValueChange={setTransferTeamId}
                placeholder="Seleccionar escudería destino"
                searchPlaceholder="Buscar escudería..."
                options={teams
                  .filter((team) => team._id !== transferDriver?.teamId)
                  .map((team) => ({ value: team._id, label: team.name }))}
              />
            </div>
            <p className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">
              Los puntos ya conseguidos se quedan en {getTeamName(transferDriver?.teamId || "")}. {transferDriver?.name} conserva
              todos sus puntos. El cambio aplica a las carreras que se carguen después.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTransferDriver(null)}>Cancelar</Button>
            <Button onClick={handleTransfer} disabled={transferring}>
              {transferring ? <Loader2 className="h-4 w-4 animate-spin" /> : "Cambiar de escudería"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar piloto?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta acción no se puede deshacer. Se eliminará "{deletingDriver?.name}" permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Eliminar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default DriversPage;
