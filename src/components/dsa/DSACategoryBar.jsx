import React from "react";
import { RISK_COLOR } from "@/lib/dsaRiskEngine";

const CATEGORIES = [
  { key: "information_risk",  label: "Information Risk (IRS)" },
  { key: "manipulation_risk", label: "Manipulation Risk (MRS)" },
  { key: "autonomy_risk",     label: "Autonomy Risk (UARS)" },
  { key: "societal_impact",   label: "Societal Impact (SIRS)" },
  { key: "addictiveness",     label: "Addictiveness (AS)" }
];

export default function DSACategoryBar({ profile }) {
  if (!profile) return null;
  return (
    <div className="space-y-3">
      {CATEGORIES.map(({ key, label }) => {
        const score = profile[key] ?? 0;
        const { text } = RISK_COLOR(score);
        const barColor = score >= 81 ? "bg-red-500" : score >= 61 ? "bg-orange-500" : score >= 31 ? "bg-yellow-500" : "bg-emerald-500";
        return (
          <div key={key}>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300">{label}</span>
              <span className={`font-bold ${text}`}>{score}</span>
            </div>
            <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-700 ${barColor}`}
                style={{ width: `${score}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}