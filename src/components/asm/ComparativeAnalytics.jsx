import React, { useMemo, useState } from "react";
import { BarChart2, TrendingUp, Award, Target, Clock } from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, RadarChart, PolarGrid,
  PolarAngleAxis, Radar, Legend,
} from "recharts";

const SCORE_COLOR = (score) => {
  if (score >= 70) return "#34d399";
  if (score >= 55) return "#fb923c";
  if (score >= 30) return "#fbbf24";
  return "#f87171";
};

const CATEGORY_LABELS = { A: "Social Media", B: "Websites", C: "Organizations", D: "Internal", E: "Hybrid" };

export default function ComparativeAnalytics({ runs }) {
  const [view, setView] = useState("scores"); // "scores" | "category" | "resolution"

  const terminatedRuns = useMemo(
    () => runs.filter((r) => r.status === "TERMINATED" && r.final_asm_score !== null && r.final_asm_score !== undefined),
    [runs]
  );

  // Bar chart: all runs by score
  const scoreData = useMemo(
    () =>
      terminatedRuns.map((r) => ({
        name: r.run_identifier,
        label: r.target_identifier,
        score: parseFloat(r.final_asm_score.toFixed(1)),
        determination: r.asm_determination,
      })).slice(0, 12),
    [terminatedRuns]
  );

  // Avg score by category
  const categoryData = useMemo(() => {
    const map = {};
    terminatedRuns.forEach((r) => {
      const cat = r.target_category || "Unknown";
      if (!map[cat]) map[cat] = { total: 0, count: 0 };
      map[cat].total += r.final_asm_score;
      map[cat].count += 1;
    });
    return Object.entries(map).map(([cat, { total, count }]) => ({
      name: CATEGORY_LABELS[cat] || cat,
      avg: parseFloat((total / count).toFixed(1)),
      count,
    }));
  }, [terminatedRuns]);

  // Resolution distribution
  const resolutionData = useMemo(() => {
    const map = {};
    terminatedRuns.forEach((r) => {
      const res = r.signal_resolution || "unknown";
      if (!map[res]) map[res] = { total: 0, count: 0 };
      map[res].total += r.final_asm_score;
      map[res].count += 1;
    });
    return Object.entries(map).map(([res, { total, count }]) => ({
      name: res.charAt(0).toUpperCase() + res.slice(1),
      avg: parseFloat((total / count).toFixed(1)),
      count,
    }));
  }, [terminatedRuns]);

  // Top/bottom performers
  const top3 = useMemo(
    () => [...terminatedRuns].sort((a, b) => b.final_asm_score - a.final_asm_score).slice(0, 3),
    [terminatedRuns]
  );
  const bottom3 = useMemo(
    () => [...terminatedRuns].sort((a, b) => a.final_asm_score - b.final_asm_score).slice(0, 3),
    [terminatedRuns]
  );

  const overall = useMemo(() => {
    if (!terminatedRuns.length) return null;
    const avg = terminatedRuns.reduce((s, r) => s + r.final_asm_score, 0) / terminatedRuns.length;
    const meets = terminatedRuns.filter((r) => r.asm_determination === "Meets ASM Standards").length;
    const partial = terminatedRuns.filter((r) => r.asm_determination === "Partially Meets ASM Standards").length;
    return { avg, meets, partial, total: terminatedRuns.length };
  }, [terminatedRuns]);

  if (terminatedRuns.length === 0) {
    return (
      <div className="text-center text-slate-500 text-sm py-12 italic">
        No terminated runs with scores yet. Complete at least one observation run.
      </div>
    );
  }

  const CustomTooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null;
    const d = payload[0].payload;
    return (
      <div className="bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-xs shadow-xl">
        <div className="font-bold text-slate-100 mb-1">{d.label || d.name}</div>
        <div className="text-indigo-300">Score: <span className="font-bold">{payload[0].value}</span></div>
        {d.count && <div className="text-slate-400">Runs: {d.count}</div>}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Summary Stats */}
      {overall && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: "Avg ASM Score", value: overall.avg.toFixed(1), color: "text-indigo-400", icon: BarChart2 },
            { label: "Total Evaluated", value: overall.total, color: "text-slate-300", icon: Target },
            { label: "Meets Standards", value: overall.meets, color: "text-emerald-400", icon: Award },
            { label: "Partial Standards", value: overall.partial, color: "text-yellow-400", icon: Clock },
          ].map(({ label, value, color, icon: Icon }) => (
            <div key={label} className="bg-slate-800/60 border border-slate-700/50 rounded-xl p-3 text-center">
              <Icon className={`w-4 h-4 mx-auto mb-1 ${color}`} />
              <div className={`text-xl font-black ${color}`}>{value}</div>
              <div className="text-[10px] text-slate-500 mt-0.5">{label}</div>
            </div>
          ))}
        </div>
      )}

      {/* View Selector */}
      <div className="flex gap-2">
        {[
          { key: "scores", label: "Run Scores" },
          { key: "category", label: "By Category" },
          { key: "resolution", label: "By Resolution" },
        ].map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setView(key)}
            className={`text-xs px-3 py-1.5 rounded-lg font-semibold transition-colors ${
              view === key
                ? "bg-indigo-600 text-white"
                : "bg-slate-800/60 text-slate-400 hover:text-slate-200"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Charts */}
      <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4">
        {view === "scores" && scoreData.length > 0 && (
          <>
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">ASM Score per Run</h3>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={scoreData} margin={{ top: 4, right: 4, left: -10, bottom: 0 }}>
                <XAxis dataKey="name" tick={{ fontSize: 9, fill: "#64748b" }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 9, fill: "#64748b" }} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="score" radius={[4, 4, 0, 0]}>
                  {scoreData.map((entry, i) => (
                    <Cell key={i} fill={SCORE_COLOR(entry.score)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </>
        )}

        {view === "category" && categoryData.length > 0 && (
          <>
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Avg Score by Target Category</h3>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={categoryData} margin={{ top: 4, right: 4, left: -10, bottom: 0 }}>
                <XAxis dataKey="name" tick={{ fontSize: 9, fill: "#64748b" }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 9, fill: "#64748b" }} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="avg" radius={[4, 4, 0, 0]}>
                  {categoryData.map((entry, i) => (
                    <Cell key={i} fill={SCORE_COLOR(entry.avg)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </>
        )}

        {view === "resolution" && resolutionData.length > 0 && (
          <>
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Avg Score by Signal Resolution</h3>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={resolutionData} margin={{ top: 4, right: 4, left: -10, bottom: 0 }}>
                <XAxis dataKey="name" tick={{ fontSize: 9, fill: "#64748b" }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 9, fill: "#64748b" }} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="avg" radius={[4, 4, 0, 0]}>
                  {resolutionData.map((entry, i) => (
                    <Cell key={i} fill={SCORE_COLOR(entry.avg)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </>
        )}
      </div>

      {/* Top / Bottom Performers */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-slate-800/40 border border-emerald-500/20 rounded-xl p-4 space-y-2">
          <h3 className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-2">
            <TrendingUp className="w-3.5 h-3.5" /> Top Performers
          </h3>
          {top3.map((r) => (
            <div key={r.id} className="flex items-center justify-between bg-slate-800/60 rounded-lg px-3 py-2">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-200 truncate">{r.target_identifier}</div>
                <div className="text-[10px] text-slate-500 font-mono">{r.run_identifier}</div>
              </div>
              <div className="text-emerald-400 font-black text-sm flex-shrink-0 ml-2">{r.final_asm_score.toFixed(1)}</div>
            </div>
          ))}
        </div>

        <div className="bg-slate-800/40 border border-red-500/20 rounded-xl p-4 space-y-2">
          <h3 className="text-xs font-bold text-red-400 uppercase tracking-wider flex items-center gap-2">
            <Award className="w-3.5 h-3.5" /> Needs Attention
          </h3>
          {bottom3.map((r) => (
            <div key={r.id} className="flex items-center justify-between bg-slate-800/60 rounded-lg px-3 py-2">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-200 truncate">{r.target_identifier}</div>
                <div className="text-[10px] text-slate-500 font-mono">{r.run_identifier}</div>
              </div>
              <div className="text-red-400 font-black text-sm flex-shrink-0 ml-2">{r.final_asm_score.toFixed(1)}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}