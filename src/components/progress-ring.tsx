import { cn } from "@/lib/utils";

export function ProgressRing({
  value,
  size = 96,
  stroke = 7,
  label,
  sublabel,
  tone = "pine",
  className,
}: {
  value: number;
  size?: number;
  stroke?: number;
  label?: string;
  sublabel?: string;
  tone?: "pine" | "sage" | "sand" | "slate";
  className?: string;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, value)) / 100) * circumference;
  const tones = {
    pine: "#176b50",
    sage: "#78917f",
    sand: "#b7a47d",
    slate: "#657370",
  };

  return (
    <div className={cn("relative inline-grid place-items-center", className)} style={{ width: size, height: size }}>
      <svg className="-rotate-90" width={size} height={size} aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-line"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={tones[tone]}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <span className="font-display text-xl font-semibold leading-none text-ink">{label ?? `${value}%`}</span>
        {sublabel && <span className="mt-1 text-[0.625rem] font-semibold uppercase tracking-[0.12em] text-ink-faint">{sublabel}</span>}
      </div>
    </div>
  );
}
