import React, { useMemo } from "react";
import { AlertTriangle, TrendingDown, TrendingUp, Bell, CheckCircle2, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const THRESHOLDS = {
  critical: 30,
  warning: 55,
  watch: 70,
};

function getAlertLevel(score) {
  if (score === null || score === undefined) return null;
  if (score < THRESHOLDS.critical) return "critical";
  if (score < THRESHOLDS.warning) return "warning";
  if (score < THRESHOLDS.watch) return "watch";
  return "healthy";
}

const ALERT_CONFIG = {
  critical: {
    label: "Critical Risk",
    color: "text-red-400",
    bg: "bg-red-500/10 border-red-500/30",
    icon: XCircle,
  },
  warning: {
    label: "Warning",
    color: "text-yellow-400",
    bg: "bg-yellow-500/10 border-yellow-500/30",
    icon: AlertTriangle,
  },
  watch: {
    label: "Watch",
    color: "text-orange-400",
    bg: "bg-orange-500/10 border-orange-500/30",
    icon: Bell,
  },
  healthy: {
    label: "Healthy",
    color: "text-emerald-400",
    bg: "bg-emerald-500/10 border-emerald-500/30",
    icon: CheckCircle2,
  },
};

function predictTrend(runs) {
  // Use last 5 terminated runs with scores
  const scored = runs
    .filter((r) => r.status === "TERMINATED" && r.final_asm_score !== null && r.final_asm_score !== undefined)
    .slice(0, 5);

  if (scored.length < 2) return null;

  const scores = scored.map((r) => r.final_asm_score).reverse(); // oldest first
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  const last = scores[scores.length - 1];
  const first = scores[0];
  const delta = last - first;
  const rate = delta / (scores.length - 1); // per run

  const projected = last + rate * 2; // 2 runs ahead
  return {
    current: last,
    projected: Math.max(0, Math.min(100, projected)),
    delta,
    rate,
    avg,
    direction: delta > 1 ? "improving" : delta < -1 ? "declining" : "stable",
    dataPoints: scores,
  };
}

export default function PredictiveAlerting({ runs }) {
  const trend = useMemo(() => predictTrend(runs), [runs]);

  const activeAlerts = useMemo(() => {
    return runs
      .filter((r) => r.final_asm_score !== null && r.final_asm_score !== undefined)
      .map((r) => {
        const level = getAlertLevel(r.final_asm_score);
        if (level === "healthy") return null;
        return { run: r, level };
      })
      .filter(Boolean)
      .slice(0, 8);
  }, [runs]);

  const terminatedCount = runs.filter((r) => r.status === "TERMINATED").length;

  return (
    <div className="space-y-5">
      {/* Trend Forecast */}
      <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4 space-y-3">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
          <TrendingUp className="w-3.5 h-3.5 text-indigo-400" /> ASM Score Forecast
        </h3>

        {!trend ? (
          <p className="text-slate-500 text-sm italic">
            At least 2 terminated runs with scores required for forecasting.
          </p>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-slate-800/60 rounded-lg p-3 text-center">
                <div className="text-[10px] text-slate-500 mb-1">Current Score</div>
                <div className={`text-xl font-black ${getAlertLevel(trend.current) === "healthy" ? "text-emerald-400" : getAlertLevel(trend.current) === "warning" ? "text-yellow-400" : "text-red-400"}`}>
                  {trend.current.toFixed(1)}
                </div>
              </div>
              <div className="bg-slate-800/60 rounded-lg p-3 text-center">
                <div className="text-[10px] text-slate-500 mb-1">Projected (+2 runs)</div>
                <div className={`text-xl font-black ${trend.projected >= 70 ? "text-emerald-400" : trend.projected >= 55 ? "text-yellow-400" : "text-red-400"}`}>
                  {trend.projected.toFixed(1)}
                </div>
              </div>
              <div className="bg-slate-800/60 rounded-lg p-3 text-center">
                <div className="text-[10px] text-slate-500 mb-1">Trend</div>
                <div className={`text-sm font-bold flex items-center justify-center gap-1 ${trend.direction === "improving" ? "text-emerald-400" : trend.direction === "declining" ? "text-red-400" : "text-slate-400"}`}>
                  {trend.direction === "improving" ? <TrendingUp className="w-4 h-4" /> : trend.direction === "declining" ? <TrendingDown className="w-4 h-4" /> : null}
                  {trend.direction}
                </div>
              </div>
            </div>

            {/* Mini sparkline */}
            <div>
              <div className="text-[10px] text-slate-500 mb-2">Recent Score History (oldest → newest)</div>
              <div className="flex items-end gap-1 h-10">
                {trend.dataPoints.map((score, i) => {
                  const height = `${Math.max(10, (score / 100) * 100)}%`;
                  const color =
                    score < THRESHOLDS.critical ? "bg-red-500" :
                    score < THRESHOLDS.warning ? "bg-yellow-500" :
                    score < THRESHOLDS.watch ? "bg-orange-400" :
                    "bg-emerald-500";
                  return (
                    <div key={i} className="flex-1 flex flex-col justify-end">
                      <div className={`${color} rounded-sm opacity-80`} style={{ height }} title={`${score.toFixed(1)}`} />
                    </div>
                  );
                })}
                {/* Projected bar */}
                <div className="flex-1 flex flex-col justify-end opacity-40">
                  <div
                    className="bg-indigo-400 rounded-sm border border-dashed border-indigo-400"
                    style={{ height: `${Math.max(10, (trend.projected / 100) * 100)}%` }}
                    title={`Projected: ${trend.projected.toFixed(1)}`}
                  />
                </div>
              </div>
              <div className="text-[9px] text-slate-600 text-right mt-0.5">projected →</div>
            </div>

            {trend.direction === "declining" && (
              <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-xs text-red-300 flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                Declining trend detected. If current rate continues, projected score may fall below warning threshold within 2 runs.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Active Alerts */}
      <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4 space-y-3">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
          <Bell className="w-3.5 h-3.5 text-yellow-400" /> Active Alerts
          {activeAlerts.length > 0 && (
            <span className="ml-auto bg-yellow-500/20 text-yellow-300 text-[10px] font-bold px-2 py-0.5 rounded-full">
              {activeAlerts.length}
            </span>
          )}
        </h3>

        {activeAlerts.length === 0 ? (
          <div className="flex items-center gap-2 text-emerald-400 text-sm">
            <CheckCircle2 className="w-4 h-4" />
            All completed runs are within healthy thresholds.
          </div>
        ) : (
          <div className="space-y-2">
            {activeAlerts.map(({ run, level }) => {
              const cfg = ALERT_CONFIG[level];
              const Icon = cfg.icon;
              return (
                <div key={run.id} className={`flex items-center gap-3 rounded-lg px-3 py-2 border ${cfg.bg}`}>
                  <Icon className={`w-4 h-4 flex-shrink-0 ${cfg.color}`} />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-slate-200 truncate">{run.target_identifier}</div>
                    <div className="text-[10px] text-slate-500 font-mono">{run.run_identifier}</div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className={`text-sm font-black ${cfg.color}`}>{run.final_asm_score.toFixed(1)}</div>
                    <div className={`text-[10px] font-bold ${cfg.color}`}>{cfg.label}</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Threshold Reference */}
      <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4 space-y-2">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Alert Thresholds</h3>
        <div className="grid grid-cols-2 gap-2 text-xs">
          {[
            { range: "0 – 29", label: "Critical Risk", color: "text-red-400" },
            { range: "30 – 54", label: "Warning", color: "text-yellow-400" },
            { range: "55 – 69", label: "Watch", color: "text-orange-400" },
            { range: "70 – 100", label: "Healthy", color: "text-emerald-400" },
          ].map((t) => (
            <div key={t.label} className="flex items-center justify-between bg-slate-800/60 rounded-lg px-3 py-2">
              <span className="text-slate-400 font-mono">{t.range}</span>
              <span className={`font-bold ${t.color}`}>{t.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}