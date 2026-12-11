"use client";

import type { WeeklyActivity } from "@/lib/types";

export function MasteryChart({ week }: { week: WeeklyActivity[] }) {
  const width = 680;
  const height = 240;
  const paddingX = 24;
  const paddingY = 24;
  const maxValue = 100;

  // The line is built only from the learner's own evidence.
  const points = week.map((day, index) => {
    const value = week
      .slice(0, index + 1)
      .reduce((sum, item) => sum + item.masteryDelta, 0);
    const x = paddingX + (index / Math.max(1, week.length - 1)) * (width - paddingX * 2);
    const y = height - paddingY - (Math.min(value, maxValue) / maxValue) * (height - paddingY * 2);
    return { x, y, value, label: day.day };
  });

  const hasEvidence = points.some((point) => point.value > 0);

  if (!hasEvidence) {
    return (
      <div className="w-full">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="eyebrow">Mastery trajectory</p>
            <h3 className="mt-1.5 font-display text-2xl font-semibold">Evidence over time</h3>
          </div>
          <div className="flex items-center gap-2 text-[0.65rem] font-bold text-ink-faint">
            <span className="size-2 rounded-full bg-pine" /> Estimated mastery
          </div>
        </div>
        <div className="mt-5 grid min-h-56 place-content-center rounded-2xl border border-dashed border-line-strong bg-canvas/35 px-6 text-center">
          <p className="font-display text-xl font-semibold">Nothing to plot yet.</p>
          <p className="mt-2 max-w-sm text-sm leading-6 text-ink-soft">
            Your own line appears here after your first session. We never draw a sample curve.
          </p>
        </div>
      </div>
    );
  }

  const linePath = points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`)
    .join(" ");
  const areaPath = `${linePath} L ${points[points.length - 1].x} ${height - paddingY} L ${points[0].x} ${height - paddingY} Z`;
  const last = points[points.length - 1];

  return (
    <div className="w-full">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="eyebrow">Mastery trajectory</p>
          <h3 className="mt-1.5 font-display text-2xl font-semibold">Evidence over time</h3>
        </div>
        <div className="flex items-center gap-2 text-[0.65rem] font-bold text-ink-faint">
          <span className="size-2 rounded-full bg-pine" /> Estimated mastery
        </div>
      </div>

      <div className="mt-5 overflow-hidden rounded-2xl border border-line bg-canvas/45 p-3">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label={`Mastery reached ${last.value} points this week`}>
          <defs>
            <linearGradient id="mastery-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#176b50" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#176b50" stopOpacity="0.015" />
            </linearGradient>
          </defs>
          {[25, 50, 75, 100].map((tick) => {
            const y = height - paddingY - (tick / maxValue) * (height - paddingY * 2);
            return (
              <g key={tick}>
                <line x1={paddingX} x2={width - paddingX} y1={y} y2={y} stroke="#dfe4dc" strokeDasharray="3 5" />
                <text x={paddingX} y={y - 7} fill="#7b8881" fontSize="9" fontWeight="700">{tick}</text>
              </g>
            );
          })}
          <path d={areaPath} fill="url(#mastery-area)" />
          <path d={linePath} fill="none" stroke="#176b50" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          {points.map((point, index) => (
            <g key={point.label}>
              <circle cx={point.x} cy={point.y} r={index === points.length - 1 ? 6 : 4} fill="#fbfcf8" stroke="#176b50" strokeWidth="2.5" />
              <text x={point.x} y={height - 5} textAnchor="middle" fill="#7b8881" fontSize="9" fontWeight="700">{point.label}</text>
            </g>
          ))}
          <g transform={`translate(${last.x - 27},${last.y - 36})`}>
            <rect width="54" height="22" rx="8" fill="#0c3328" />
            <text x="27" y="15" textAnchor="middle" fill="white" fontSize="10" fontWeight="700">{last.value}</text>
          </g>
        </svg>
      </div>
      <p className="mt-3 text-[0.65rem] leading-5 text-ink-faint">
        This line reflects demonstrated understanding, not minutes watched or questions answered. Rest days do not lower it.
      </p>
    </div>
  );
}
