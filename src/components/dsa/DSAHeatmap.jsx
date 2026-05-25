import React from "react";

const CELLS = [
  { key: "information_risk",  label: "IRS",   full: "Information Risk" },
  { key: "manipulation_risk", label: "MRS",   full: "Manipulation Risk" },
  { key: "autonomy_risk",     label: "UARS",  full: "Autonomy Risk" },
  { key: "societal_impact",   label: "SIRS",  full: "Societal Impact" },
  { key: "addictiveness",     label: "AS",    full: "Addictiveness" }
];

function heatColor(score) {
  if (score >= 81) return "bg-red-600 text-white";
  if (score >= 61) return "bg-orange-500 text-white";
  if (score >= 51) return "bg-yellow-500 text-slate-900";
  if (score >= 31) return "bg-yellow-300 text-slate-900";
  return "bg-emerald-500 text-white";
}

export default function DSAHeatmap({ profile }) {
  if (!profile) return null;
  return (
    <div>
      <p className="text-xs text-slate-400 mb-3 uppercase tracking-wide font-semibold">Severity Heatmap</p>
      <div className="grid grid-cols-5 gap-2">
        {CELLS.map(({ key, label, full }) => {
          const score = profile[key] ?? 0;
          return (
            <div key={key} className={`rounded-lg p-3 text-center ${heatColor(score)}`} title={full}>
              <div className="text-xs font-semibold opacity-80">{label}</div>
              <div className="text-lg font-bold mt-1">{score}</div>
            </div>
          );
        })}
      </div>
      <div className="flex items-center gap-3 mt-3 text-xs text-slate-400 flex-wrap">
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-emerald-500 inline-block"/>Low (0–30)</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-yellow-400 inline-block"/>Moderate (31–60)</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-orange-500 inline-block"/>High (61–80)</span>
        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-red-600 inline-block"/>Severe (81–100)</span>
      </div>
    </div>
  );
}