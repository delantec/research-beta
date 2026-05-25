import React, { useState } from "react";
import { ChevronDown, ChevronUp, CheckCircle2, AlertTriangle } from "lucide-react";

const SEVERITY_COLORS = {
  critical: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
  high:     "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300",
  moderate: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
  low:      "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300",
};

const CATEGORY_ORDER = ["AIO", "DDIO", "RSIO"];
const CATEGORY_LABELS = {
  AIO:  "AIO — Attention Impact on Groups",
  DDIO: "DDIO — Digital Divide Impact",
  RSIO: "RSIO — Racialized Structural Impact",
};

function FlagRow({ flag }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`border rounded-lg overflow-hidden ${flag.confirmed ? "border-orange-200 dark:border-orange-800" : "border-slate-200 dark:border-slate-700"}`}>
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors text-left"
      >
        <div className="flex items-center gap-3">
          {flag.confirmed
            ? <AlertTriangle className="w-3.5 h-3.5 text-orange-500 flex-shrink-0" />
            : <CheckCircle2 className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 flex-shrink-0" />
          }
          <span className="text-xs font-mono text-indigo-600 dark:text-indigo-400 font-bold">{flag.flag_id}</span>
          <span className="text-sm font-medium text-slate-800 dark:text-slate-100">{flag.label}</span>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${SEVERITY_COLORS[flag.severity]}`}>
            {flag.severity} · {flag.score}
          </span>
          {open ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
        </div>
      </button>
      {open && (
        <div className="px-4 pb-3 pt-2 space-y-2 border-t border-slate-100 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/20">
          <p className="text-xs text-slate-500 dark:text-slate-400"><span className="font-semibold">Trigger:</span> {flag.trigger}</p>
          {flag.hpa && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-1">
              <div className="p-2 rounded bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800">
                <p className="text-xs font-bold text-indigo-700 dark:text-indigo-300 mb-0.5">Design Feature</p>
                <p className="text-xs text-indigo-600 dark:text-indigo-400">{flag.hpa.design_feature}</p>
              </div>
              <div className="p-2 rounded bg-orange-50 dark:bg-orange-900/20 border border-orange-100 dark:border-orange-800">
                <p className="text-xs font-bold text-orange-700 dark:text-orange-300 mb-0.5">Structural Vulnerability</p>
                <p className="text-xs text-orange-600 dark:text-orange-400">{flag.hpa.structural_vulnerability}</p>
              </div>
              <div className="p-2 rounded bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800">
                <p className="text-xs font-bold text-red-700 dark:text-red-300 mb-0.5">Likely Harm Outcome</p>
                <p className="text-xs text-red-600 dark:text-red-400">{flag.hpa.likely_harm_outcome}</p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function SIAFlagsPanel({ flags = [], syntheticApiScore = 0 }) {
  if (!flags || flags.length === 0) return null;

  const grouped = {};
  for (const cat of CATEGORY_ORDER) {
    grouped[cat] = flags.filter(f => {
      if (cat === "AIO") return f.flag_id.startsWith("AIO");
      if (cat === "DDIO") return f.flag_id.startsWith("DD");
      if (cat === "RSIO") return f.flag_id.startsWith("RSIO");
      return false;
    });
  }

  const confirmedCount = flags.filter(f => f.confirmed).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
          SIA Flag Scores · Synthetic API: {syntheticApiScore}/100
        </p>
        <span className="text-xs font-semibold text-orange-600 dark:text-orange-400">
          {confirmedCount} confirmed / {flags.length} total
        </span>
      </div>

      {CATEGORY_ORDER.map(cat => (
        <div key={cat} className="space-y-2">
          <p className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
            {CATEGORY_LABELS[cat]}
          </p>
          {grouped[cat].map(flag => <FlagRow key={flag.flag_id} flag={flag} />)}
        </div>
      ))}
    </div>
  );
}