import React from "react";

const TONE_STYLES = {
  excellent: { bar: "bg-emerald-500", badge: "bg-emerald-900/40 text-emerald-300 border-emerald-700/40" },
  good: { bar: "bg-cyan-500", badge: "bg-cyan-900/40 text-cyan-300 border-cyan-700/40" },
  neutral: { bar: "bg-amber-500", badge: "bg-amber-900/40 text-amber-300 border-amber-700/40" },
  concern: { bar: "bg-orange-500", badge: "bg-orange-900/40 text-orange-300 border-orange-700/40" },
  critical: { bar: "bg-red-500", badge: "bg-red-900/40 text-red-300 border-red-700/40" },
};

export default function VariableReportCard({ narrative }) {
  const tone = TONE_STYLES[narrative.tone] || TONE_STYLES.neutral;
  return (
    <div className="bg-slate-950 border border-slate-800 rounded-lg p-4 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-100">{narrative.name}</p>
          <p className="text-xs text-slate-500">{narrative.short}</p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className={`text-[10px] uppercase tracking-wide px-2 py-0.5 rounded border ${tone.badge}`}>
            {narrative.band}
          </span>
          <span className="text-sm font-bold text-slate-100 tabular-nums">
            {narrative.value.toFixed(3)}
          </span>
        </div>
      </div>

      <div className="w-full h-2 bg-slate-800 rounded overflow-hidden">
        <div
          className={`h-full ${tone.bar} transition-all`}
          style={{ width: `${narrative.percent}%` }}
        />
      </div>

      <p className="text-xs text-slate-400 leading-relaxed">{narrative.long}</p>
      <p className="text-xs text-slate-300 leading-relaxed">
        <span className="font-semibold text-slate-200">What this score means: </span>
        {narrative.interpretation}
      </p>
    </div>
  );
}