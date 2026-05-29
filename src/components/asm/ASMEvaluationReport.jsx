import React from "react";
import { Badge } from "@/components/ui/badge";
import { ASM_REGULATION_LEVEL, API_RISK_LEVEL, BEHAVIOR_LABELS, getCASStandard } from "@/lib/casASM";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { ShieldCheck, AlertTriangle, TrendingUp, FileText } from "lucide-react";

const RECOMMENDATIONS = {
  strong: [
    "Attention regulation is operating effectively across cycles.",
    "Maintain current safeguard activation thresholds.",
    "Monitor for volatility spikes during high-frequency content periods.",
  ],
  moderate: [
    "Regulation is functional but showing signs of load strain.",
    "Consider increasing safeguard sensitivity thresholds.",
    "Evaluate feedback loop dampening for high-velocity platforms.",
    "Introduce cooldown intervals between high-engagement sessions.",
  ],
  weak: [
    "Attention regulation is underperforming — intervention recommended.",
    "Activate additional muting and avoidance safeguard behaviors.",
    "Review algorithmic amplification exposure limits.",
    "Increase recovery score targets before re-engagement.",
  ],
  collapse: [
    "CRITICAL: Attention collapse risk detected.",
    "Immediate disengagement and withdrawal safeguards should activate.",
    "All high-pressure platform inputs should be suspended.",
    "Full recovery cycle required before re-observation.",
  ],
};

function getRecommendations(score) {
  if (score >= 75) return RECOMMENDATIONS.strong;
  if (score >= 50) return RECOMMENDATIONS.moderate;
  if (score >= 25) return RECOMMENDATIONS.weak;
  return RECOMMENDATIONS.collapse;
}

export default function ASMEvaluationReport({ simResult, platform, api }) {
  if (!simResult) return null;

  const last = simResult.cycles[simResult.cycles.length - 1];
  const asmLevel = ASM_REGULATION_LEVEL(last.asm_score);
  const apiRisk = API_RISK_LEVEL(last.api);
  const standard = getCASStandard(last.asm_score, last.api);
  const recs = getRecommendations(last.asm_score);

  const chartData = simResult.cycles.map((c) => ({
    cycle: `C${c.cycle}`,
    API: c.api,
    ASM: c.asm_score,
  }));

  const timestamp = new Date().toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

  return (
    <div className="mt-2 bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
      {/* Report Header */}
      <div className="bg-gradient-to-r from-indigo-600 to-purple-600 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-white" />
          <span className="text-sm font-bold text-white">ASM Evaluation Report</span>
        </div>
        <span className="text-xs text-indigo-200">{timestamp}</span>
      </div>

      <div className="p-4 space-y-4">
        {/* Platform + determination */}
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Platform</p>
            <p className="text-lg font-bold text-slate-800 dark:text-slate-100">{platform}</p>
          </div>
          <div className="text-right">
            <div className={`text-3xl font-black ${asmLevel.color}`}>{last.asm_score}</div>
            <Badge className={`text-xs ${asmLevel.color} bg-transparent border-current`}>{asmLevel.label}</Badge>
          </div>
        </div>

        {/* ASM Score progress bar */}
        <div>
          <div className="flex justify-between text-xs text-slate-500 mb-1">
            <span>Final ASM Score</span><span>{last.asm_score}/100</span>
          </div>
          <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-3">
            <div
              className={`h-3 rounded-full transition-all duration-700 ${
                last.asm_score >= 70 ? "bg-emerald-500" : last.asm_score >= 40 ? "bg-yellow-500" : "bg-red-500"
              }`}
              style={{ width: `${last.asm_score}%` }}
            />
          </div>
        </div>

        {/* Scores breakdown */}
        <div className="grid grid-cols-4 gap-2 text-center">
          {[
            { label: "API", value: last.api, color: apiRisk.color },
            { label: "Safeguard", value: last.safeguard_activation_frequency, color: "text-indigo-600 dark:text-indigo-400" },
            { label: "Volatility", value: last.attention_load_volatility, color: "text-orange-600 dark:text-orange-400" },
            { label: "Recovery", value: last.recovery_score, color: "text-emerald-600 dark:text-emerald-400" },
          ].map(({ label, value, color }) => (
            <div key={label} className="bg-slate-50 dark:bg-slate-800 rounded-lg p-2">
              <div className={`text-base font-bold ${color}`}>{value}</div>
              <div className="text-xs text-slate-400">{label}</div>
            </div>
          ))}
        </div>

        {/* CAS Standard */}
        <div className={`rounded-lg border p-3 ${standard.bg}`}>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-lg">{standard.icon}</span>
            <span className={`text-sm font-bold ${standard.color}`}>{standard.standard}</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">{standard.description}</p>
        </div>

        {/* Cycle chart */}
        <div>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Cycle Trend</p>
          <ResponsiveContainer width="100%" height={100}>
            <LineChart data={chartData} margin={{ left: -20, right: 5 }}>
              <XAxis dataKey="cycle" tick={{ fontSize: 9, fill: "#94a3b8" }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 9, fill: "#94a3b8" }} />
              <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 6, fontSize: 11 }} />
              <Line type="monotone" dataKey="ASM" stroke="#6366f1" strokeWidth={2} dot={{ r: 2 }} />
              <Line type="monotone" dataKey="API" stroke="#f59e0b" strokeWidth={2} dot={{ r: 2 }} strokeDasharray="3 2" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Active behaviors */}
        {last.behaviors.length > 0 && (
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">Active Safeguard Behaviors</p>
            <div className="flex flex-wrap gap-1">
              {last.behaviors.map((b) => (
                <span key={b} className="text-xs bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-full">
                  {BEHAVIOR_LABELS[b]}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Evaluation narrative */}
        <div className="bg-slate-50 dark:bg-slate-800/60 rounded-lg p-3">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1">
            <TrendingUp className="w-3 h-3" /> Evaluation
          </p>
          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            The observed attention environment for <strong>{platform}</strong> exhibits{" "}
            {last.api > 75 ? "critical" : last.api > 50 ? "elevated" : "moderate"} attention extraction pressure
            (API {last.api}/100). Feedback mechanisms are{" "}
            {last.api > 60 ? "strongly amplifying engagement" : "moderately engaged"} with recovery capacity rated as{" "}
            {last.recovery_score >= 7 ? "strong" : last.recovery_score >= 5 ? "moderate" : "weak"} ({last.recovery_score}/10).
            {last.asm_score < 40 && (
              <span className="text-red-600 dark:text-red-400 font-medium">
                {" "}This platform exhibits systemic attention regulation failure. Immediate remediation is recommended before any certification consideration.
              </span>
            )}
            {last.asm_score >= 70 && (
              <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                {" "}Attention safeguards are functioning within acceptable bounds.
              </span>
            )}
          </p>
        </div>

        {/* Recommendations */}
        <div>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1">
            {last.asm_score >= 70 ? <ShieldCheck className="w-3 h-3 text-emerald-500" /> : <AlertTriangle className="w-3 h-3 text-amber-500" />}
            Recommendations
          </p>
          <div className="space-y-1.5">
            {recs.map((rec, i) => (
              <div key={i} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                <span className={`font-bold mt-0.5 ${asmLevel.color}`}>→</span>
                {rec}
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs text-slate-400 dark:text-slate-500 italic text-center">
          ⚠ Diagnostic output only. ASM scores do not constitute system control decisions.
        </p>
      </div>
    </div>
  );
}