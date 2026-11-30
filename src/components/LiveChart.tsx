import React from 'react';

interface HighlightPoint {
  x: number;
  y: number;
  label: string;
  color: string;
}

interface LiveChartProps {
  title: string;
  xLabel: string;
  yLabel: string;
  series: { label: string; color: string; points: [number, number][] }[];
  highlightPoints?: HighlightPoint[];
}

export const LiveChart: React.FC<LiveChartProps> = ({
  title,
  xLabel,
  yLabel,
  series,
  highlightPoints,
}) => {
  const allPoints = series.flatMap((s) => s.points);
  if (allPoints.length < 2) return null;

  const xs = [
    ...allPoints.map((p) => p[0]),
    ...(highlightPoints ?? []).map((h) => h.x),
  ];
  const ys = [
    ...allPoints.map((p) => p[1]),
    ...(highlightPoints ?? []).map((h) => h.y),
  ];
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs) === minX ? minX + 1 : Math.max(...xs);
  const minY = Math.min(0, ...ys);
  const maxY = Math.max(...ys) === minY ? minY + 1 : Math.max(...ys);

  const W = 440;
  const H = 148;
  const padL = 44;
  const padR = 16;
  const padT = 14;
  const padB = 28;

  const sx = (x: number) => padL + ((x - minX) / (maxX - minX)) * (W - padL - padR);
  const sy = (y: number) => H - padB - ((y - minY) / (maxY - minY)) * (H - padT - padB);

  const summary = series[0]?.points
    .map(([x, y]) => `${x}: ${y}`)
    .slice(0, 6)
    .join(', ');

  return (
    <div
      className="bg-slate-950/85 border border-slate-800 rounded-2xl p-3"
      data-testid="live-chart"
    >
      <div className="flex flex-wrap items-center justify-between gap-1 mb-1.5">
        <span className="text-[11px] font-semibold text-slate-100 leading-snug" data-testid="live-chart-title">
          {title}
        </span>
        <span className="text-[10px] font-mono text-slate-400">
          {yLabel} vs {xLabel}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`${title}. ${yLabel} versus ${xLabel}. Sample values: ${summary}`}
        className="w-full h-32 overflow-visible"
      >
        {/* Horizontal Gridlines */}
        {[0, 0.5, 1].map((t, i) => {
          const val = minY + (maxY - minY) * t;
          const y = sy(val);
          return (
            <g key={i}>
              <line
                x1={padL}
                x2={W - padR}
                y1={y}
                y2={y}
                stroke="rgba(148,163,184,0.16)"
                strokeDasharray="3 3"
              />
              <text
                x={padL - 6}
                y={y + 3}
                textAnchor="end"
                fill="#cbd5e1"
                fontSize="10"
                fontFamily="JetBrains Mono"
              >
                {val.toFixed(val % 1 === 0 ? 0 : 1)}
              </text>
            </g>
          );
        })}

        {/* Axes */}
        <line x1={padL} x2={padL} y1={padT} y2={H - padB} stroke="rgba(148,163,184,0.45)" />
        <line x1={padL} x2={W - padR} y1={H - padB} y2={H - padB} stroke="rgba(148,163,184,0.45)" />

        {/* X Axis Labels */}
        <text x={padL} y={H - 8} fill="#cbd5e1" fontSize="10" fontFamily="JetBrains Mono">
          {minX}
        </text>
        <text
          x={(padL + W - padR) / 2}
          y={H - 8}
          textAnchor="middle"
          fill="#cbd5e1"
          fontSize="10"
          fontFamily="JetBrains Mono"
        >
          {xLabel}
        </text>
        <text x={W - padR} y={H - 8} textAnchor="end" fill="#cbd5e1" fontSize="10" fontFamily="JetBrains Mono">
          {maxX}
        </text>

        {/* Curves */}
        {series.map((s) => {
          const d = s.points
            .map(([x, y], idx) => `${idx === 0 ? 'M' : 'L'} ${sx(x).toFixed(1)} ${sy(y).toFixed(1)}`)
            .join(' ');
          return (
            <g key={s.label}>
              <path
                d={d}
                fill="none"
                stroke={s.color}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {s.points.map(([x, y], idx) => (
                <circle key={idx} cx={sx(x)} cy={sy(y)} r="2.6" fill={s.color} />
              ))}
            </g>
          );
        })}

        {/* Recorded & live highlight markers */}
        {(highlightPoints ?? []).map((hp, idx) => {
          const cx = sx(hp.x);
          const cy = sy(hp.y);
          return (
            <g key={`${hp.label}-${idx}`}>
              <circle cx={cx} cy={cy} r="5.2" fill={hp.color} stroke="#020617" strokeWidth="1.5" />
              <text
                x={Math.min(W - 34, Math.max(padL + 10, cx))}
                y={Math.max(12, cy - 8)}
                textAnchor="middle"
                fill={hp.color}
                fontSize="9.5"
                fontWeight="700"
                fontFamily="JetBrains Mono"
              >
                {hp.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
