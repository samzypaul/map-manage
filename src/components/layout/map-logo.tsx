import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Official MAP logo (extracted from MAP_Logo.docx → /public/map-logo.png).
 * Replace /public/map-logo.png with an SVG/high-res export if one is available.
 */
export function MapLogo({ className, height = 30, priority }: { className?: string; height?: number; priority?: boolean }) {
  const width = Math.round((332 / 67) * height);
  return (
    <Image
      src="/map-logo.png"
      alt="Malaria Atlas Project"
      width={width}
      height={height}
      priority={priority}
      className={cn("select-none", className)}
      style={{ width, height }}
    />
  );
}

export function HubWordmark({ className }: { className?: string }) {
  return (
    <span className={cn("text-[11px] font-semibold tracking-[0.14em] text-map-stone uppercase", className)}>
      Project &amp; Review Hub
    </span>
  );
}
