import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/stores/authStore";
import { getRegistrationInfo, setRegistration } from "@/services/api";
import { Copy, ExternalLink, UserPlus } from "lucide-react";

// Enlace de inscripción de pilotos del campeonato, con el interruptor de inscripciones abiertas.
export const RegistrationLinkCard: React.FC = () => {
  const { championship, username } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);

  const link = championship ? `${window.location.origin}/${championship.code}/inscripcion` : "";

  useEffect(() => {
    if (!championship) return;
    getRegistrationInfo(championship.code).then((result) => {
      setOpen(result.data?.open ?? false);
    });
  }, [championship]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      toast({ title: "Enlace copiado", description: "Compártelo con los pilotos" });
    } catch {
      toast({ title: "Error", description: "No se pudo copiar el enlace", variant: "destructive" });
    }
  };

  const toggle = async (next: boolean) => {
    if (!championship || !username) return;
    setSaving(true);
    const result = await setRegistration(championship.code, username, next);
    setSaving(false);
    if (result.error) {
      toast({ title: "Error", description: result.error, variant: "destructive" });
      return;
    }
    setOpen(next);
    toast({ title: next ? "Inscripciones abiertas" : "Inscripciones cerradas" });
  };

  return (
    <div className="space-y-4 rounded-lg border p-4">
      <div className="flex items-center gap-3">
        <UserPlus className="h-5 w-5 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Enlace de inscripción</p>
          <p className="text-xs text-muted-foreground">
            Los pilotos se inscriben desde este enlace y entran directo al campeonato.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">{open ? "Abiertas" : "Cerradas"}</span>
          <Switch checked={Boolean(open)} disabled={open === null || saving} onCheckedChange={toggle} />
        </div>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          readOnly
          value={link}
          className="h-9 min-w-0 flex-1 rounded-md border bg-background px-3 text-sm"
          onFocus={(e) => e.currentTarget.select()}
        />
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={copy}>
            <Copy className="mr-2 h-4 w-4" />
            Copiar enlace
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a href={link} target="_blank" rel="noreferrer">
              <ExternalLink className="mr-2 h-4 w-4" />
              Abrir
            </a>
          </Button>
        </div>
      </div>
    </div>
  );
};
