import React from "react";
import { Badge } from "@/components/ui/badge";
import { ASM_REGULATION_LEVEL, BEHAVIOR_LABELS, API_RISK_LEVEL } from "@/lib/casASM";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";
import ASMSimulationReport from "@/components/asm/ASMSimulationReport";
import { scoreSIAFlags, getSeverity, SEVERITY_LABELS, CONFIRM_THRESHOLD } from "@/lib/siaScoring";
import { AIO_TRIGGERS, DDIO_FLAGS, RSIO_FLAGS } from "@/lib/siaRegistry";

const ALL_FLAGS = [...AIO_TRIGGERS, ...DDIO_FLAGS, ...RSIO_FLAGS];

export default function ASMDiagnosticPanel({ simulationResults }) {
  if (!simulationResults || simulationResults.length === 0) {
    return (
      <div className="text-center py-12 text-slate-400 dark:text-slate-500">
        <div className="text-4xl mb-2">📊</div>
        <p className="text-sm">Run simulation to see ASM diagnostic scores</p>
      </div>
    );
  }

  // Flatten for chart
  const chartData = [];
  const maxCycles = simulationResults[0]?.cycles?.length || 0;
  for (let i = 0; i < maxCycles; i++) {
    const point = { cycle: `C${i + 1}` };
    simulationResults.forEach(({ platform, cycles }) => {
      point[`${platform}_api`] = cycles[i]?.api;
      point[`${platform}_asm`] = cycles[i]?.asm_score;
    });
    chartData.push(point);
  }

  const PLATFORM_COLORS = {
    X: "#1d9bf0", Instagram: "#e1306c", TikTok: "#69c9d0",
    Reddit: "#ff4500", YouTube: "#ff0000", Facebook: "#1877f2",
    Threads: "#000000", Bluesky: "#0085ff", Website: "#6366f1",
  };

  return (
    <div className="space-y-6">
      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-card rounded-xl border border-border p-4">
          <h4 className="font-semibold text-sm text-slate-700 dark:text-slate-300 mb-3">
            Attention Pressure Index (API) — CAS Cycles
          </h4>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={chartData}>
              <XAxis dataKey="cycle" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              {simulationResults.map(({ platform }) => (
                <Line
                  key={platform}
                  type="monotone"
                  dataKey={`${platform}_api`}
                  name={`${platform} API`}
                  stroke={PLATFORM_COLORS[platform]}
                  strokeWidth={2}
                  dot={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-card rounded-xl border border-border p-4">
          <h4 className="font-semibold text-sm text-slate-700 dark:text-slate-300 mb-3">
            ASM Score — Diagnostic Indicator (Higher = Better Regulation)
          </h4>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={chartData}>
              <XAxis dataKey="cycle" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              {simulationResults.map(({ platform }) => (
                <Line
                  key={platform}
                  type="monotone"
                  dataKey={`${platform}_asm`}
                  name={`${platform} ASM`}
                  stroke={PLATFORM_COLORS[platform]}
                  strokeWidth={2}
                  strokeDasharray="4 2"
                  dot={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Per-platform final state */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {simulationResults.map(({ platform, cycles }) => {
          const last = cycles[cycles.length - 1];
          const apiRisk = API_RISK_LEVEL(last.api);
          const asmLevel = ASM_REGULATION_LEVEL(last.asm_score);
          return (
            <div key={platform} className="bg-card rounded-xl border border-border p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="font-bold text-slate-800 dark:text-slate-100">{platform}</span>
                <span className="text-xs text-slate-400">Cycle {last.cycle}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 mb-3">
                <div className="text-center p-2 rounded-lg bg-slate-50 dark:bg-slate-800">
                  <div className={`text-xl font-bold ${apiRisk.color}`}>{last.api}</div>
                  <div className="text-xs text-slate-500">API</div>
                </div>
                <div className="text-center p-2 rounded-lg bg-slate-50 dark:bg-slate-800">
                  <div className={`text-xl font-bold ${asmLevel.color}`}>{last.asm_score}</div>
                  <div className="text-xs text-slate-500">ASM</div>
                </div>
              </div>
              <div className="mb-2">
                <Badge className={`text-xs w-full justify-center ${asmLevel.color} bg-transparent border-current`}>
                  {asmLevel.label}
                </Badge>
              </div>
              {last.behaviors.length > 0 && (
                <div>
                  <div className="text-xs text-slate-500 mb-1">Active Safeguards</div>
                  <div className="flex flex-wrap gap-1">
                    {last.behaviors.map((b) => (
                      <span key={b} className="text-xs bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-full">
                        {BEHAVIOR_LABELS[b]}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <div className="mt-2 grid grid-cols-3 gap-1 text-center">
                <div>
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">{last.safeguard_activation_frequency}</div>
                  <div className="text-xs text-slate-400">Safeguard Freq</div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">{last.attention_load_volatility}</div>
                  <div className="text-xs text-slate-400">Load Volatility</div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">{last.recovery_score}</div>
                  <div className="text-xs text-slate-400">Recovery</div>
                </div>
              </div>

              {/* SIA Scoring & Harms */}
              {(() => {
                const siaResult = scoreSIAFlags({ platform, api: last.api, asmScore: last.asm_score, behaviors: last.behaviors });
                const confirmedFlags = ALL_FLAGS.filter(f => siaResult.confirmed[f.id]);
                const topHarms = confirmedFlags
                  .sort((a, b) => siaResult.scores[b.id] - siaResult.scores[a.id])
                  .slice(0, 4);

                // Aggregate severity counts
                const sevCounts = { critical: 0, high: 0, moderate: 0, low: 0 };
                ALL_FLAGS.forEach(f => { if (siaResult.scores[f.id] != null) sevCounts[getSeverity(siaResult.scores[f.id])]++; });

                return (
                  <div className="mt-3 border-t border-border pt-3 space-y-2">
                    <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">SIA Integration</div>
                    {/* Severity summary */}
                    <div className="flex gap-1 flex-wrap">
                      {sevCounts.critical > 0 && <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400 font-semibold">{sevCounts.critical} Critical</span>}
                      {sevCounts.high > 0 && <span className="text-xs px-2 py-0.5 rounded-full bg-orange-100 dark:bg-orange-900/40 text-orange-600 dark:text-orange-400 font-semibold">{sevCounts.high} High</span>}
                      {sevCounts.moderate > 0 && <span className="text-xs px-2 py-0.5 rounded-full bg-yellow-100 dark:bg-yellow-900/40 text-yellow-600 dark:text-yellow-400 font-semibold">{sevCounts.moderate} Moderate</span>}
                    </div>
                    {/* Top confirmed harms */}
                    {topHarms.length > 0 ? (
                      <div className="space-y-1">
                        <div className="text-xs text-slate-500 mb-1">Top Confirmed Harms</div>
                        {topHarms.map(f => {
                          const sev = SEVERITY_LABELS[getSeverity(siaResult.scores[f.id])];
                          return (
                            <div key={f.id} className="flex items-start gap-2">
                              <span className={`text-xs font-bold shrink-0 ${sev.color}`}>{f.id}</span>
                              <span className="text-xs text-slate-600 dark:text-slate-400 leading-tight">{f.hpa.likely_harm_outcome}</span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="text-xs text-slate-400 italic">No confirmed SIA flags at current pressure levels.</div>
                    )}
                  </div>
                );
              })()}
            </div>
          );
        })}
      </div>

      <p className="text-xs text-slate-400 dark:text-slate-500 text-center italic">
        ⚠ ASM scores are diagnostic indicators only. They do not alter agent behavior or constitute system control.
      </p>

      <ASMSimulationReport simulationResults={simulationResults} />
    </div>
  );
}