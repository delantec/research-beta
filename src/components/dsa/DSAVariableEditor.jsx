import React, { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

const VARIABLE_GROUPS = [
  {
    label: "Information Risk (IRS)",
    vars: [
      { key: "virality_rate",       label: "Virality Rate" },
      { key: "amplification_bias",  label: "Amplification Bias" },
      { key: "exposure_skew",       label: "Exposure Skew" }
    ]
  },
  {
    label: "Manipulation Risk (MRS)",
    vars: [
      { key: "algorithmic_weight",          label: "Algorithmic Weight" },
      { key: "engagement_loop_strength",    label: "Engagement Loop Strength" },
      { key: "recommendation_dependency",   label: "Recommendation Dependency" }
    ]
  },
  {
    label: "Autonomy Risk (UARS)",
    vars: [
      { key: "default_bias",      label: "Default Bias" },
      { key: "control_access",    label: "Control Access" },
      { key: "opt_out_barriers",  label: "Opt-Out Barriers" }
    ]
  },
  {
    label: "Societal Impact (SIRS)",
    vars: [
      { key: "content_clustering",  label: "Content Clustering" },
      { key: "echo_chamber_score",  label: "Echo Chamber Score" },
      { key: "exposure_divergence", label: "Exposure Divergence" }
    ]
  },
  {
    label: "Addictiveness (AS)",
    vars: [
      { key: "scroll_trigger",  label: "Scroll Trigger" },
      { key: "autoplay",        label: "Autoplay" },
      { key: "infinite_feed",   label: "Infinite Feed" },
      { key: "session_duration",label: "Session Duration" }
    ]
  }
];

export default function DSAVariableEditor({ values, onChange }) {
  const [open, setOpen] = useState(false);

  const handleChange = (key, val) => {
    const num = Math.min(100, Math.max(0, Number(val)));
    onChange({ ...values, [key]: num });
  };

  return (
    <div className="border border-slate-700 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 bg-slate-800/60 text-xs font-semibold text-slate-300 hover:bg-slate-800 transition-colors"
      >
        <span>⚙️ Override Sub-Variables (optional — defaults auto-set per platform)</span>
        {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
      </button>
      {open && (
        <div className="p-4 bg-slate-900/40 space-y-5">
          {VARIABLE_GROUPS.map(group => (
            <div key={group.label}>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">{group.label}</p>
              <div className="grid grid-cols-3 gap-3">
                {group.vars.map(({ key, label }) => (
                  <div key={key}>
                    <label className="text-xs text-slate-400 block mb-1">{label}</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="range" min={0} max={100} step={1}
                        value={values[key] ?? 50}
                        onChange={e => handleChange(key, e.target.value)}
                        className="flex-1 h-1 accent-indigo-500"
                      />
                      <span className="text-xs font-bold text-slate-200 w-7 text-right">{values[key] ?? 50}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}