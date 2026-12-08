import type { CSSProperties } from "react";

// Fixed positions so the burst looks the same every time (no layout shift).
const CONFETTI: { left: string; top: number; w: number; h: number; color: string; r: string; delay: string; round?: boolean }[] = [
  { left: "6%", top: 18, w: 10, h: 16, color: "#0869ee", r: "220deg", delay: "0s" },
  { left: "12%", top: 64, w: 8, h: 8, color: "#9bd4ff", r: "140deg", delay: ".08s", round: true },
  { left: "18%", top: 30, w: 12, h: 6, color: "#f2b632", r: "260deg", delay: ".15s" },
  { left: "24%", top: 92, w: 8, h: 14, color: "#102840", r: "180deg", delay: ".05s" },
  { left: "30%", top: 14, w: 10, h: 10, color: "#e0592a", r: "300deg", delay: ".2s" },
  { left: "36%", top: 58, w: 6, h: 14, color: "#0869ee", r: "120deg", delay: ".12s" },
  { left: "42%", top: 22, w: 12, h: 8, color: "#9bd4ff", r: "240deg", delay: ".02s" },
  { left: "58%", top: 26, w: 10, h: 16, color: "#f2b632", r: "200deg", delay: ".1s" },
  { left: "64%", top: 70, w: 8, h: 8, color: "#e0592a", r: "160deg", delay: ".18s", round: true },
  { left: "70%", top: 16, w: 12, h: 6, color: "#102840", r: "280deg", delay: ".06s" },
  { left: "76%", top: 96, w: 8, h: 14, color: "#0869ee", r: "210deg", delay: ".22s" },
  { left: "82%", top: 38, w: 10, h: 10, color: "#9bd4ff", r: "130deg", delay: ".04s" },
  { left: "88%", top: 60, w: 6, h: 14, color: "#f2b632", r: "250deg", delay: ".14s" },
  { left: "94%", top: 20, w: 10, h: 8, color: "#e0592a", r: "190deg", delay: ".09s" },
  { left: "3%", top: 160, w: 8, h: 12, color: "#f2b632", r: "230deg", delay: ".3s" },
  { left: "9%", top: 230, w: 10, h: 6, color: "#0869ee", r: "170deg", delay: ".36s" },
  { left: "91%", top: 180, w: 8, h: 12, color: "#102840", r: "290deg", delay: ".33s" },
  { left: "96%", top: 250, w: 10, h: 10, color: "#9bd4ff", r: "150deg", delay: ".4s", round: true },
];

export function Confetti() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {CONFETTI.map((p, i) => (
        <span
          key={i}
          className="cg-confetti"
          style={
            {
              left: p.left,
              top: p.top,
              width: p.w,
              height: p.h,
              background: p.color,
              borderRadius: p.round ? 999 : 2,
              animationDelay: p.delay,
              "--cg-r": p.r,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
