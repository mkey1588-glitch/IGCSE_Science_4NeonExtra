import React from 'react';

interface LiveChartProps {
  title: string;
  xLabel: string;
  yLabel: string;
  series: { label: string; color: string; points: [number, number][] }[];
}

export const LiveChart: React.FC<LiveChartProps> = ({ title, xLabel, yLabel, series }) => {
  const allPoints = series.flatMap((s) => s.points);
  if (allPoints.length < 2) return null;

  const xs = allPoints.map((p) => p[0]);
  const ys = allPoints.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs) === minX ? minX + 1 : Math.max(...xs);
  const minY = Math.min(0, ...ys);
  const maxY = Math.max(...ys) === minY ? minY + 1 : Math.max(...ys);

  const W = 420;
  const H = 148;
  const padL = 42;
  const padR = 14;
  const padT = 12;
  const padB = 26;

  const sx = (x: number) => padL + ((x - minX) / (maxX - minX)) * (W - padL - padR);
  const sy = (y: number) => H - padB - ((y - minY) / (maxY - minY)) * (H - padT - padB);

  return (
    <div className="bg-slate-950/75 border border-slate-800 rounded-2xl p-3">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[11px] font-semibold text-slate-200">{title}</span>
        <span className="text-[10px] font-mono text-slate-400">
          {yLabel} vs {xLabel}
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-32 overflow-visible">
        {/* Horizontal Gridlines */}
        {[0, 0.5, 1].map((t, i) => {
          const val = minY + (maxY - minY) * t;
          const y = sy(val);
          return (
            <g key={i}>
              <line x1={padL} x2={W - padR} y1={y} y2={y} stroke="rgba(148,163,184,0.15)" strokeDasharray="3 3" />
              <text x={padL - 6} y={y + 3} textAnchor="end" fill="#94a3b8" fontSize="9" fontFamily="JetBrains Mono">
                {val.toFixed(val % 1 === 0 ? 0 : 1)}
              </text>
            </g>
          );
        })}

        {/* Axes */}
        <line x1={padL} x2={padL} y1={padT} y2={H - padB} stroke="rgba(148,163,184,0.4)" />
        <line x1={padL} x2={W - padR} y1={H - padB} y2={H - padB} stroke="rgba(148,163,184,0.4)" />

        {/* X Axis Labels */}
        <text x={padL} y={H - 8} fill="#94a3b8" fontSize="9" fontFamily="JetBrains Mono">
          {minX}
        </text>
        <text x={(padL + W - padR) / 2} y={H - 8} textAnchor="middle" fill="#94a3b8" fontSize="9" fontFamily="JetBrains Mono">
          {xLabel}
        </text>
        <text x={W - padR} y={H - 8} textAnchor="end" fill="#94a3b8" fontSize="9" fontFamily="JetBrains Mono">
          {maxX}
        </text>

        {/* Curves */}
        {series.map((s) => {
          const d = s.points
            .map(([x, y], idx) => `${idx === 0 ? 'M' : 'L'} ${sx(x).toFixed(1)} ${sy(y).toFixed(1)}`)
            .join(' ');
          return (
            <g key={s.label}>
              <path d={d} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              {s.points.map(([x, y], idx) => (
                <circle key={idx} cx={sx(x)} cy={sy(y)} r="2.6" fill={s.color} />
              ))}
            </g>
          );
        })}
      </svg>
    </div>
  );
};
