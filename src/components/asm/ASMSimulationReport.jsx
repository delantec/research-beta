import React from "react";
import { Badge } from "@/components/ui/badge";
import { ASM_REGULATION_LEVEL, API_RISK_LEVEL, BEHAVIOR_LABELS } from "@/lib/casASM";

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
    "Reduce content frequency intake during high-API windows.",
  ],
  collapse: [
    "CRITICAL: Attention collapse risk detected.",
    "Immediate disengagement and withdrawal safeguards should activate.",
    "All high-pressure platform inputs should be suspended.",
    "Full recovery cycle required before re-observation.",
    "Escalate to senior Scorer review before proceeding.",
  ],
};

function getRecommendations(asmScore) {
  if (asmScore >= 75) return RECOMMENDATIONS.strong;
  if (asmScore >= 50) return RECOMMENDATIONS.moderate;
  if (asmScore >= 25) return RECOMMENDATIONS.weak;
  return RECOMMENDATIONS.collapse;
}

function ScoreBar({ value, max = 10, color }) {
  const pct = Math.min(100, (value / max) * 100);
  return (
    <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-1.5">
      <div className={`h-1.5 rounded-full transition-all duration-500 ${color}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export default function ASMSimulationReport({ simulationResults, platformValues }) {
  if (!simulationResults || simulationResults.length === 0) return null;

  // Aggregate final-cycle data per platform
  const platformReports = simulationResults.map(({ platform, cycles }) => {
    const last = cycles[cycles.length - 1];
    const apiRisk = API_RISK_LEVEL(last.api);
    const asmLevel = ASM_REGULATION_LEVEL(last.asm_score);
    return { platform, last, apiRisk, asmLevel };
  });

  // Overall composite score (average ASM across platforms)
  const overallASM = Math.round(
    platformReports.reduce((sum, r) => sum + r.last.asm_score, 0) / platformReports.length * 10
  ) / 10;
  const overallLevel = ASM_REGULATION_LEVEL(overallASM);
  const overallRecs = getRecommendations(overallASM);

  const runTimestamp = new Date().toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

  return (
    <div className="space-y-6 mt-6 border-t border-border pt-6">
      {/* Report Header */}
      <div className="bg-gradient-to-r from-indigo-50 to-purple-50 dark:from-indigo-900/20 dark:to-purple-900/20 border border-indigo-200 dark:border-indigo-800 rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              ASM Evaluation Report
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Attention Safeguard Model · CAS Simulation Output · {runTimestamp}
            </p>
          </div>
          <div className="text-right">
            <div className={`text-3xl font-bold ${overallLevel.color}`}>{overallASM}</div>
            <Badge className={`text-xs ${overallLevel.color} bg-transparent border-current`}>
              {overallLevel.label}
            </Badge>
          </div>
        </div>
        {/* Overall score bar */}
        <div className="mt-4">
          <div className="flex justify-between text-xs text-slate-500 mb-1">
            <span>Composite ASM Score</span><span>{overallASM} / 100</span>
          </div>
          <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-3">
            <div
              className={`h-3 rounded-full transition-all duration-700 ${
                overallASM >= 75 ? "bg-emerald-500" : overallASM >= 50 ? "bg-blue-500" : overallASM >= 25 ? "bg-yellow-500" : "bg-red-500"
              }`}
              style={{ width: `${overallASM}%` }}
            />
          </div>
        </div>
      </div>

      {/* Per-Platform Scoring Breakdown */}
      <div>
        <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-3 uppercase tracking-wider">
          Platform Scoring Breakdown
        </h3>
        <div className="space-y-3">
          {platformReports.map(({ platform, last, apiRisk, asmLevel }) => (
            <div key={platform} className="bg-card rounded-xl border border-border p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="font-bold text-slate-800 dark:text-slate-100">{platform}</span>
                <div className="flex items-center gap-2">
                  <Badge className={`text-xs ${apiRisk.color} bg-transparent border-current`}>
                    API {last.api} · {apiRisk.label}
                  </Badge>
                  <Badge className={`text-xs ${asmLevel.color} bg-transparent border-current`}>
                    ASM {last.asm_score}
                  </Badge>
                </div>
              </div>

              {/* Sub-scores */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
                <div>
                  <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400 mb-1">
                    <span>Safeguard Activation</span>
                    <span className="font-semibold">{last.safeguard_activation_frequency}/10</span>
                  </div>
                  <ScoreBar value={last.safeguard_activation_frequency} max={10} color="bg-indigo-500" />
                </div>
                <div>
                  <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400 mb-1">
                    <span>Load Volatility</span>
                    <span className="font-semibold">{last.attention_load_volatility}/10</span>
                  </div>
                  <ScoreBar value={last.attention_load_volatility} max={10} color="bg-orange-500" />
                </div>
                <div>
                  <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400 mb-1">
                    <span>Recovery Score</span>
                    <span className="font-semibold">{last.recovery_score}/10</span>
                  </div>
                  <ScoreBar value={last.recovery_score} max={10} color="bg-emerald-500" />
                </div>
              </div>

              {/* ASM Score bar */}
              <div className="mb-2">
                <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400 mb-1">
                  <span>Final ASM Score</span>
                  <span className={`font-bold ${asmLevel.color}`}>{last.asm_score}/100</span>
                </div>
                <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-all duration-500 ${
                      last.asm_score >= 75 ? "bg-emerald-500" : last.asm_score >= 50 ? "bg-blue-500" : last.asm_score >= 25 ? "bg-yellow-500" : "bg-red-500"
                    }`}
                    style={{ width: `${last.asm_score}%` }}
                  />
                </div>
              </div>

              {/* Active safeguard behaviors */}
              {last.behaviors.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {last.behaviors.map((b) => (
                    <span key={b} className="text-xs bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-full">
                      {BEHAVIOR_LABELS[b]}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Final Score Summary Table */}
      <div>
        <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-3 uppercase tracking-wider">
          Final Score Summary
        </h3>
        <div className="bg-card rounded-xl border border-border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800 border-b border-border">
              <tr>
                <th className="text-left px-4 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-400">Platform</th>
                <th className="text-center px-4 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-400">API</th>
                <th className="text-center px-4 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-400">Safeguard Freq</th>
                <th className="text-center px-4 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-400">Volatility</th>
                <th className="text-center px-4 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-400">Recovery</th>
                <th className="text-center px-4 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-400">ASM Score</th>
                <th className="text-center px-4 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-400">Regulation</th>
              </tr>
            </thead>
            <tbody>
              {platformReports.map(({ platform, last, asmLevel }, i) => (
                <tr key={platform} className={i % 2 === 0 ? "" : "bg-slate-50 dark:bg-slate-800/50"}>
                  <td className="px-4 py-2.5 font-semibold text-slate-800 dark:text-slate-200">{platform}</td>
                  <td className="px-4 py-2.5 text-center text-slate-700 dark:text-slate-300">{last.api}</td>
                  <td className="px-4 py-2.5 text-center text-slate-700 dark:text-slate-300">{last.safeguard_activation_frequency}</td>
                  <td className="px-4 py-2.5 text-center text-slate-700 dark:text-slate-300">{last.attention_load_volatility}</td>
                  <td className="px-4 py-2.5 text-center text-slate-700 dark:text-slate-300">{last.recovery_score}</td>
                  <td className={`px-4 py-2.5 text-center font-bold ${asmLevel.color}`}>{last.asm_score}</td>
                  <td className="px-4 py-2.5 text-center">
                    <Badge className={`text-xs ${asmLevel.color} bg-transparent border-current`}>{asmLevel.label}</Badge>
                  </td>
                </tr>
              ))}
              <tr className="border-t-2 border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-900/20">
                <td className="px-4 py-2.5 font-bold text-slate-900 dark:text-slate-100" colSpan={5}>Composite Score (All Platforms)</td>
                <td className={`px-4 py-2.5 text-center font-bold text-lg ${overallLevel.color}`}>{overallASM}</td>
                <td className="px-4 py-2.5 text-center">
                  <Badge className={`text-xs ${overallLevel.color} bg-transparent border-current`}>{overallLevel.label}</Badge>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Recommendations */}
      <div>
        <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-3 uppercase tracking-wider">
          Recommendations
        </h3>
        <div className={`rounded-xl border p-4 space-y-2 ${overallLevel.bg}`}>
          {overallRecs.map((rec, i) => (
            <div key={i} className="flex items-start gap-2 text-sm">
              <span className={`mt-0.5 font-bold ${overallLevel.color}`}>→</span>
              <span className="text-slate-700 dark:text-slate-300">{rec}</span>
            </div>
          ))}
        </div>
      </div>

      <p className="text-xs text-slate-400 dark:text-slate-500 text-center italic">
        ⚠ This report is a diagnostic output only. ASM scores do not alter agent behavior or constitute system control decisions.
      </p>
    </div>
  );
}