import React from "react";
import { Badge } from "@/components/ui/badge";
import { Globe, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { API_RISK_LEVEL, ASM_REGULATION_LEVEL, BEHAVIOR_LABELS, getCASStandard } from "@/lib/casASM";

function ScoreBar({ value, max = 100, colorClass }) {
  return (
    <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2">
      <div
        className={`h-2 rounded-full transition-all duration-500 ${colorClass}`}
        style={{ width: `${Math.min(100, (value / max) * 100)}%` }}
      />
    </div>
  );
}

export default function WebsiteASMReport({ simulationResults, record }) {
  if (!simulationResults || simulationResults.length === 0) return null;

  const result = simulationResults[0];
  const cycles = result.cycles;
  const last = cycles[cycles.length - 1];
  const first = cycles[0];

  const apiRisk = API_RISK_LEVEL(last.api);
  const asmLevel = ASM_REGULATION_LEVEL(last.asm_score);
  const standard = getCASStandard(last.asm_score, last.api);

  const apiTrend = last.api - first.api;
  const asmTrend = last.asm_score - first.asm_score;

  const TrendIcon = ({ val }) => {
    if (Math.abs(val) < 1) return <Minus className="w-4 h-4 text-slate-400" />;
    if (val > 0) return <TrendingUp className="w-4 h-4 text-red-500" />;
    return <TrendingDown className="w-4 h-4 text-emerald-500" />;
  };

  return (
    <div className="space-y-6 mt-6 border-t border-slate-200 dark:border-slate-700 pt-6">

      {/* Report header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Globe className="w-6 h-6 text-indigo-500" />
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              ASM Diagnostic Report
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {record?.website_label || "Website"} · {record?.website_url}
            </p>
          </div>
        </div>
        <div className={`text-center px-4 py-2 rounded-xl border ${standard.bg}`}>
          <div className="text-2xl">{standard.icon}</div>
          <div className={`text-sm font-bold ${standard.color}`}>{standard.standard}</div>
          <div className="text-xs text-slate-400">CAS Standard</div>
        </div>
      </div>

      {/* Final determination banner */}
      <div className={`rounded-xl border p-4 ${standard.bg}`}>
        <p className={`text-sm font-semibold ${standard.color}`}>{standard.description}</p>
      </div>

      {/* Key metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Final ASM Score", value: last.asm_score, sub: asmLevel.label, color: asmLevel.color },
          { label: "Attention Pressure", value: last.api, sub: apiRisk.label, color: apiRisk.color },
          { label: "Recovery Score", value: `${last.recovery_score}/10`, sub: "Collapse resistance", color: "text-slate-700 dark:text-slate-200" },
          { label: "Safeguard Freq.", value: `${last.safeguard_activation_frequency}/10`, sub: "Regulation activations", color: "text-slate-700 dark:text-slate-200" },
        ].map(({ label, value, sub, color }) => (
          <div key={label} className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-center">
            <div className={`text-2xl font-bold ${color}`}>{value}</div>
            <div className="text-xs text-slate-500 mt-0.5">{label}</div>
            <div className={`text-xs font-medium mt-1 ${color}`}>{sub}</div>
          </div>
        ))}
      </div>

      {/* Score bars */}
      <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4 space-y-4">
        <h4 className="text-sm font-bold text-slate-700 dark:text-slate-200">Score Breakdown</h4>
        {[
          { label: "ASM Score (Regulation)", value: last.asm_score, max: 100, colorClass: "bg-indigo-500" },
          { label: "Recovery Score", value: last.recovery_score, max: 10, colorClass: "bg-emerald-500" },
          { label: "Safeguard Activation", value: last.safeguard_activation_frequency, max: 10, colorClass: "bg-blue-500" },
          { label: "Attention Load Volatility (lower=better)", value: 10 - last.attention_load_volatility, max: 10, colorClass: "bg-orange-400" },
        ].map(({ label, value, max, colorClass }) => (
          <div key={label}>
            <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400 mb-1">
              <span>{label}</span>
              <span className="font-semibold">{value}{max === 100 ? "" : `/${max}`}</span>
            </div>
            <ScoreBar value={value} max={max} colorClass={colorClass} />
          </div>
        ))}
      </div>

      {/* Cycle trend */}
      <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4">
        <h4 className="text-sm font-bold text-slate-700 dark:text-slate-200 mb-3">Simulation Cycle Trend</h4>
        <div className="flex gap-6 mb-3">
          <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
            <TrendIcon val={apiTrend} />
            <span>API {apiTrend >= 0 ? "+" : ""}{apiTrend.toFixed(1)} over {cycles.length} cycles</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
            <TrendIcon val={-asmTrend} />
            <span>ASM {asmTrend >= 0 ? "+" : ""}{asmTrend.toFixed(1)} over {cycles.length} cycles</span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="text-slate-400 border-b border-slate-100 dark:border-slate-700">
                <th className="pb-2 pr-3">Cycle</th>
                <th className="pb-2 pr-3">API</th>
                <th className="pb-2 pr-3">ASM Score</th>
                <th className="pb-2 pr-3">Recovery</th>
                <th className="pb-2">Active Safeguards</th>
              </tr>
            </thead>
            <tbody>
              {cycles.map((c) => (
                <tr key={c.cycle} className="border-b border-slate-50 dark:border-slate-800">
                  <td className="py-1.5 pr-3 font-semibold text-slate-700 dark:text-slate-300">C{c.cycle}</td>
                  <td className={`py-1.5 pr-3 font-bold ${API_RISK_LEVEL(c.api).color}`}>{c.api}</td>
                  <td className={`py-1.5 pr-3 font-bold ${ASM_REGULATION_LEVEL(c.asm_score).color}`}>{c.asm_score}</td>
                  <td className="py-1.5 pr-3 text-slate-600 dark:text-slate-400">{c.recovery_score}</td>
                  <td className="py-1.5">
                    <div className="flex flex-wrap gap-1">
                      {c.behaviors.length === 0
                        ? <span className="text-slate-300 dark:text-slate-600">—</span>
                        : c.behaviors.map((b) => (
                          <span key={b} className="bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 px-1.5 py-0.5 rounded-full">
                            {BEHAVIOR_LABELS[b]}
                          </span>
                        ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Active safeguard behaviors */}
      {last.behaviors.length > 0 && (
        <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-4">
          <h4 className="text-sm font-bold text-slate-700 dark:text-slate-200 mb-2">Active Attentional Safeguard Behaviors</h4>
          <div className="flex flex-wrap gap-2">
            {last.behaviors.map((b) => (
              <Badge key={b} className="bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-700">
                {BEHAVIOR_LABELS[b]}
              </Badge>
            ))}
          </div>
        </div>
      )}

      {/* Recommendations */}
      <div className={`rounded-xl border p-4 ${standard.bg}`}>
        <h4 className={`text-sm font-bold mb-3 ${standard.color}`}>Recommendations</h4>
        <ul className="space-y-2">
          {standard.recommendations.map((rec, i) => (
            <li key={i} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
              <span className={`font-bold flex-shrink-0 ${standard.color}`}>{i + 1}.</span>
              {rec}
            </li>
          ))}
        </ul>
      </div>

      <p className="text-xs text-slate-400 dark:text-slate-500 text-center italic">
        ⚠ This report is an automated CAS diagnostic only. Final certification requires accredited human review.
      </p>
    </div>
  );
}