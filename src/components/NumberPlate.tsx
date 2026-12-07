import { cn } from "@/lib/utils";
import { plateTextColor } from "@shared/registration.js";

interface Props {
  number: number | string;
  // Color personal del piloto; si no tiene, el de su escudería
  color?: string | null;
  fallbackColor?: string | null;
  size?: "sm" | "lg";
  champion?: boolean;
  className?: string;
}

// Placa de dorsal: número sobre el color del piloto.
export const NumberPlate = ({ number, color, fallbackColor, size = "sm", champion = false, className }: Props) => {
  const background = color || fallbackColor || "#666666";
  return (
    <div
      className={cn(
        "flex flex-shrink-0 items-center justify-center rounded font-black tabular-nums",
        size === "lg" ? "h-24 w-24 text-4xl" : "h-10 w-10 text-base",
        champion && "ring-2 ring-champion",
        className
      )}
      style={{ backgroundColor: background, color: plateTextColor(background) }}
    >
      {number}
    </div>
  );
};
