import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/* Placa de dorsal: número en cursiva pesada sobre el color del piloto. */
export function DriverPlate({
  number,
  color,
  size = "sm"
}: {
  number: number;
  color: string;
  size?: "sm" | "lg";
}) {
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center rounded-lg font-black italic text-white",
        size === "lg" ? "h-24 w-24 text-5xl" : "h-12 w-12 text-xl"
      )}
      style={{ backgroundColor: color }}
    >
      {number}
    </div>
  );
}

const OUT_LABELS = ["DNF", "DSQ", "DNS"];

/* Chip de resultado. El texto siempre es visible; P1 lleva borde blanco. */
export function ResultChip({ label }: { label: string }) {
  const isP1 = label === "P1";
  const isOut = OUT_LABELS.includes(label.toUpperCase());
  return (
    <span
      className={cn(
        "inline-flex h-10 w-10 items-center justify-center rounded border text-xs font-bold tabular-nums",
        isP1 ? "border-white" : "border-border",
        isOut ? "text-muted-foreground" : "text-white"
      )}
    >
      {label}
    </span>
  );
}

type ScoreValueState = "win" | "lose" | "tie";

function ScoreValue({
  value,
  state,
  align
}: {
  value: number | string;
  state: ScoreValueState;
  align: "left" | "right";
}) {
  return (
    <div
      className={cn(
        "text-lg font-bold tabular-nums",
        align === "right" ? "text-right" : "text-left",
        state === "lose" ? "text-muted-foreground" : "text-white"
      )}
    >
      {state === "win" && <span className="mr-1 text-xs">▲</span>}
      {value}
    </div>
  );
}

/* Fila de marcador: gana el mejor valor con ▲; empate sin ▲. */
export function ScoreRow({
  label,
  a,
  b,
  lowerIsBetter = false
}: {
  label: string;
  a: number | string;
  b: number | string;
  lowerIsBetter?: boolean;
}) {
  let winner: "a" | "b" | null = null;
  if (typeof a === "number" && typeof b === "number" && a !== b) {
    winner = (lowerIsBetter ? a < b : a > b) ? "a" : "b";
  }

  const stateA: ScoreValueState = winner === null ? "tie" : winner === "a" ? "win" : "lose";
  const stateB: ScoreValueState = winner === null ? "tie" : winner === "b" ? "win" : "lose";

  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-border py-2 last:border-b-0">
      <ScoreValue value={a} state={stateA} align="right" />
      <span className="text-center text-xs uppercase tracking-wide text-muted-foreground">{label}</span>
      <ScoreValue value={b} state={stateB} align="left" />
    </div>
  );
}

/* Texto oscuro sobre colores claros y blanco sobre los oscuros. */
function readableText(hex: string): string {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!match) return "#FFFFFF";
  const n = parseInt(match[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? "#121212" : "#FFFFFF";
}

type ShareSide = { label: string; value: number; color: string };

/* Barra horizontal repartida en proporción a los dos valores. */
export function ShareBar({ left, right }: { left: ShareSide; right: ShareSide }) {
  const total = left.value + right.value;
  const leftPct = total > 0 ? (left.value / total) * 100 : 50;
  const rightPct = 100 - leftPct;

  const segments: { side: ShareSide; pct: number }[] = [
    { side: left, pct: leftPct },
    { side: right, pct: rightPct }
  ];

  return (
    <div className="flex h-10 w-full overflow-hidden rounded-sm">
      {segments.map(({ side, pct }) => (
        <div
          key={side.label}
          className="flex min-w-0 items-center overflow-hidden whitespace-nowrap px-2 text-xs font-bold"
          style={{ width: `${pct}%`, backgroundColor: side.color, color: readableText(side.color) }}
        >
          {`${side.label} ${Math.round(pct)} % (${side.value} pts)`}
        </div>
      ))}
    </div>
  );
}

/* Tarjeta base de las secciones de Premium. */
export function Panel({
  title,
  right,
  children
}: {
  title: string;
  right?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-border bg-card p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-white">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

/* Sección que todavía se está construyendo. */
export function ComingSoon({ title, text }: { title: string; text: string }) {
  return (
    <Panel title={title} right={<span className="text-xs text-muted-foreground">En construcción</span>}>
      <p className="text-sm text-muted-foreground">{text}</p>
    </Panel>
  );
}
