import { motion } from "motion/react";
import { useId } from "react";
import { cn } from "@/lib/utils";

const FACETS = [
  { d: "M0 0 L0 -46 Q2.5 -18 7 -10 Z", from: 1, to: 2 },
  { d: "M0 0 L0 -46 Q-2.5 -18 -7 -10 Z", from: 2, to: 3 },
  { d: "M0 0 L30 0 Q13 -3.5 7 -10 Z", from: 3, to: 2 },
  { d: "M0 0 L30 0 Q13 3.5 7 10 Z", from: 2, to: 1 },
  { d: "M0 0 L0 46 Q2.5 18 7 10 Z", from: 4, to: 3 },
  { d: "M0 0 L0 46 Q-2.5 18 -7 10 Z", from: 3, to: 2 },
  { d: "M0 0 L-30 0 Q-13 3.5 -7 10 Z", from: 2, to: 3 },
  { d: "M0 0 L-30 0 Q-13 -3.5 -7 -10 Z", from: 1, to: 2 },
] as const;

type StarProps = {
  /** Pixel size of the mark, badge included. */
  size?: number;
  generating?: boolean;
  className?: string;
};

/**
 * The Титька AI mark: a sharp four-point crystal star. White glow in dark mode,
 * black badge in light mode. Breathes when idle, turns and pulses while generating.
 */
export function Star({ size = 28, generating = false, className }: StarProps) {
  const id = useId().replace(/:/g, "");
  return (
    <span
      className={cn("relative inline-flex shrink-0 items-center justify-center", className)}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <motion.span
        className="absolute rounded-full"
        style={{
          inset: "-45%",
          background: "radial-gradient(circle, var(--star-glow) 0%, transparent 62%)",
        }}
        animate={
          generating
            ? { opacity: [0.55, 1, 0.55], scale: [0.95, 1.2, 0.95] }
            : { opacity: [0.35, 0.7, 0.35], scale: [0.92, 1.04, 0.92] }
        }
        transition={{ duration: generating ? 1.4 : 4.5, repeat: Infinity, ease: "easeInOut" }}
      />
      <span className="absolute inset-0 rounded-full bg-star-badge" />
      <motion.svg
        viewBox="-50 -50 100 100"
        className="relative"
        style={{ width: "72%", height: "72%" }}
        animate={
          generating ? { rotate: 360, scale: [1, 1.12, 1] } : { rotate: 0, scale: [1, 1.05, 1] }
        }
        transition={
          generating
            ? {
                rotate: { duration: 6, repeat: Infinity, ease: "linear" },
                scale: { duration: 1.4, repeat: Infinity, ease: "easeInOut" },
              }
            : {
                rotate: { type: "spring", stiffness: 60, damping: 14 },
                scale: { duration: 4.5, repeat: Infinity, ease: "easeInOut" },
              }
        }
      >
        <defs>
          {FACETS.map((facet, index) => (
            <linearGradient key={facet.d} id={`${id}-f${index}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={`var(--crystal-${facet.from})`} />
              <stop offset="100%" stopColor={`var(--crystal-${facet.to})`} />
            </linearGradient>
          ))}
        </defs>
        {FACETS.map((facet, index) => (
          <path key={facet.d} d={facet.d} fill={`url(#${id}-f${index})`} />
        ))}
      </motion.svg>
    </span>
  );
}

export function Logo({ generating = false }: { generating?: boolean }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 text-lg font-bold tracking-tight text-foreground"
      aria-label="Титька AI"
      role="img"
    >
      <span aria-hidden="true">Титька</span>
      <Star size={24} generating={generating} />
      <span aria-hidden="true">AI</span>
    </span>
  );
}
