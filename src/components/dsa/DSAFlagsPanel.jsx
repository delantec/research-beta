import React from "react";
import { AlertTriangle, ShieldAlert, Info } from "lucide-react";

function flagSeverity(flag) {
  if (flag.toLowerCase().includes("severe") || flag.toLowerCase().includes("immediate")) return "critical";
  if (flag.toLowerCase().includes("alert") || flag.toLowerCase().includes("high")) return "high";
  return "moderate";
}

const SEV_STYLE = {
  critical: { icon: ShieldAlert, bg: "bg-red-900/40 border-red-700", text: "text-red-300", iconColor: "text-red-400" },
  high:     { icon: AlertTriangle, bg: "bg-orange-900/30 border-orange-700", text: "text-orange-300", iconColor: "text-orange-400" },
  moderate: { icon: Info, bg: "bg-yellow-900/20 border-yellow-700", text: "text-yellow-200", iconColor: "text-yellow-400" }
};

export default function DSAFlagsPanel({ flags = [] }) {
  if (!flags.length) {
    return (
      <div className="flex items-center gap-2 text-emerald-400 text-sm p-3 bg-emerald-900/20 border border-emerald-700 rounded-lg">
        <span className="text-emerald-400">✓</span> No compliance flags triggered
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {flags.map((flag, i) => {
        const sev = flagSeverity(flag);
        const { icon: Icon, bg, text, iconColor } = SEV_STYLE[sev];
        return (
          <div key={i} className={`flex items-start gap-2 p-3 rounded-lg border text-xs ${bg}`}>
            <sev.icon className={`w-4 h-4 mt-0.5 flex-shrink-0 ${iconColor}`} />
            <span className={text}>{flag}</span>
          </div>
        );
      })}
    </div>
  );
}