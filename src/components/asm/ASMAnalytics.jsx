import React, { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { ASM_REGULATION_LEVEL, API_RISK_LEVEL } from "@/lib/casASM";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend,
  LineChart, Line, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  Cell,
} from "recharts";
import { BarChart2, TrendingUp, AlertTriangle, ShieldCheck } from "lucide-react";

const PLATFORM_COLORS = {
  X: "#1d9bf0", Instagram: "#e1306c", TikTok: "#69c9d0",
  Reddit: "#ff4500", YouTube: "#ff0000", Facebook: "#1877f2",
  Threads: "#000000", Bluesky: "#0085ff", Twitch: "#9146ff", Website: "#6366f1",
};

function StatCard({ icon: Icon, label, value, sub, color }) {
  return (
    <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4 flex items-center gap-3">
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${color}`}>
        <Icon className="w-5 h-5 text-white" />
      </div>
      <div>
        <p className="text-xs text-slate-400">{label}</p>
        <p className="text-xl font-bold text-slate-100">{value}</p>
        {sub && <p className="text-xs text-slate-500">{sub}</p>}
      </div>
    </div>
  );
}

export default function ASMAnalytics({ scores }) {
  // All hooks must be called before any early return
  const byPlatform = useMemo(() => {
    if (!scores || scores.length === 0) return [];

    const map = {};
    scores.forEach((s) => {
      if (!map[s.platform]) map[s.platform] = { total: 0, count: 0, api_total: 0, scores: [] };
      map[s.platform].total += s.asm_score;
      map[s.platform].api_total += s.attention_pressure_index || 0;
      map[s.platform].count += 1;
      map[s.platform].scores.push(s.asm_score);
    });
    return Object.entries(map).map(([platform, d]) => ({
      platform,
      avg_asm: Math.round((d.total / d.count) * 10) / 10,
      avg_api: Math.round((d.api_total / d.count) * 10) / 10,
      count: d.count,
      min_asm: Math.min(...d.scores),
      max_asm: Math.max(...d.scores),
    })).sort((a, b) => a.avg_asm - b.avg_asm);
  }, [scores]);

  const trendData = useMemo(() => {
    if (!scores || scores.length === 0) return [];
    return scores.slice(0, 20).reverse().map((s, i) => ({
      idx: i + 1,
      platform: s.platform,
      asm: s.asm_score,
      api: s.attention_pressure_index || 0,
      label: `${s.platform} #${i + 1}`,
    }));
  }, [scores]);

  const distribution = useMemo(() => {
    if (!scores || scores.length === 0) return [];
    const levels = { "Meets Standards": 0, "Partially Meets": 0, "Does Not Meet": 0 };
    scores.forEach((s) => {
      if (s.asm_score >= 70) levels["Meets Standards"]++;
      else if (s.asm_score >= 40) levels["Partially Meets"]++;
      else levels["Does Not Meet"]++;
    });
    return Object.entries(levels).map(([name, value]) => ({ name, value }));
  }, [scores]);

  const overall = useMemo(() => {
    if (!scores || scores.length === 0) return { avg: 0, avgApi: 0, failing: 0, passing: 0 };
    const avg = scores.reduce((s, r) => s + r.asm_score, 0) / scores.length;
    const avgApi = scores.reduce((s, r) => s + (r.attention_pressure_index || 0), 0) / scores.length;
    const failing = scores.filter((s) => s.asm_score < 40).length;
    const passing = scores.filter((s) => s.asm_score >= 70).length;
    return { avg: Math.round(avg * 10) / 10, avgApi: Math.round(avgApi * 10) / 10, failing, passing };
  }, [scores]);

  const radarData = useMemo(() => byPlatform.slice(0, 8).map((d) => ({
    platform: d.platform,
    "ASM Score": d.avg_asm,
    "API Pressure": d.avg_api,
  })), [byPlatform]);

  const DIST_COLORS = ["#10b981", "#f59e0b", "#ef4444"];

  if (!scores || scores.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center text-slate-400 dark:text-slate-500">
        <BarChart2 className="w-12 h-12 mb-3 opacity-30" />
        <p className="text-sm font-medium">No ASM Score data yet.</p>
        <p className="text-xs mt-1">Run ASM Models on platform cards to generate analytics.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={ShieldCheck} label="Avg ASM Score" value={overall.avg} sub={`${scores.length} total runs`} color="bg-indigo-500" />
        <StatCard icon={TrendingUp} label="Avg API Pressure" value={overall.avgApi} sub="across all platforms" color="bg-orange-500" />
        <StatCard icon={ShieldCheck} label="Passing Platforms" value={overall.passing} sub="≥70 ASM (Safe)" color="bg-emerald-500" />
        <StatCard icon={AlertTriangle} label="Failing Platforms" value={overall.failing} sub="<40 ASM (Harmful)" color="bg-red-500" />
      </div>

      {/* Charts row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Avg ASM Score by Platform */}
        <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4">
          <h3 className="text-sm font-bold text-slate-300 mb-3 uppercase tracking-wider">Avg ASM Score by Platform</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={byPlatform} layout="vertical" margin={{ left: 10, right: 20 }}>
              <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10, fill: "#94a3b8" }} />
              <YAxis type="category" dataKey="platform" tick={{ fontSize: 10, fill: "#94a3b8" }} width={70} />
              <Tooltip
                contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8, fontSize: 12 }}
                formatter={(v, n) => [v, n]}
              />
              <Bar dataKey="avg_asm" name="Avg ASM" radius={[0, 4, 4, 0]}>
                {byPlatform.map((entry) => (
                  <Cell key={entry.platform} fill={PLATFORM_COLORS[entry.platform] || "#6366f1"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Regulation Level Distribution */}
        <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4">
          <h3 className="text-sm font-bold text-slate-300 mb-3 uppercase tracking-wider">Regulation Level Distribution</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={distribution}>
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#94a3b8" }} />
              <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} />
              <Tooltip
                contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8, fontSize: 12 }}
              />
              <Bar dataKey="value" name="Count" radius={[4, 4, 0, 0]}>
                {distribution.map((entry, i) => (
                  <Cell key={entry.name} fill={DIST_COLORS[i]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Charts row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* ASM & API Trend */}
        <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4">
          <h3 className="text-sm font-bold text-slate-300 mb-3 uppercase tracking-wider">Recent Scoring Trend (Last 20 Runs)</h3>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={trendData}>
              <XAxis dataKey="idx" tick={{ fontSize: 10, fill: "#94a3b8" }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: "#94a3b8" }} />
              <Tooltip
                contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8, fontSize: 12 }}
                formatter={(v, n) => [v, n]}
                labelFormatter={(l, payload) => payload?.[0]?.payload?.label || `Run ${l}`}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="asm" name="ASM Score" stroke="#6366f1" strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="api" name="API Pressure" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} strokeDasharray="4 2" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* ASM vs API scatter-like chart */}
        <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4">
          <h3 className="text-sm font-bold text-slate-300 mb-3 uppercase tracking-wider">ASM vs API by Platform (Radar)</h3>
          <ResponsiveContainer width="100%" height={220}>
            <RadarChart data={radarData}>
              <PolarGrid stroke="#334155" />
              <PolarAngleAxis dataKey="platform" tick={{ fontSize: 10, fill: "#94a3b8" }} />
              <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 9, fill: "#64748b" }} />
              <Radar name="ASM Score" dataKey="ASM Score" stroke="#6366f1" fill="#6366f1" fillOpacity={0.3} />
              <Radar name="API Pressure" dataKey="API Pressure" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.2} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Tooltip contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8, fontSize: 12 }} />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Platform summary table */}
      <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-700/50">
          <h3 className="text-sm font-bold text-slate-300 uppercase tracking-wider">Platform Score Summary</h3>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-slate-800/60">
            <tr>
              <th className="text-left px-4 py-2.5 text-xs font-semibold text-slate-400">Platform</th>
              <th className="text-center px-4 py-2.5 text-xs font-semibold text-slate-400">Runs</th>
              <th className="text-center px-4 py-2.5 text-xs font-semibold text-slate-400">Avg ASM</th>
              <th className="text-center px-4 py-2.5 text-xs font-semibold text-slate-400">Min ASM</th>
              <th className="text-center px-4 py-2.5 text-xs font-semibold text-slate-400">Max ASM</th>
              <th className="text-center px-4 py-2.5 text-xs font-semibold text-slate-400">Avg API</th>
              <th className="text-center px-4 py-2.5 text-xs font-semibold text-slate-400">Regulation</th>
            </tr>
          </thead>
          <tbody>
            {byPlatform.map((row, i) => {
              const level = ASM_REGULATION_LEVEL(row.avg_asm);
              return (
                <tr key={row.platform} className={i % 2 === 0 ? "" : "bg-slate-800/20"}>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full" style={{ background: PLATFORM_COLORS[row.platform] || "#6366f1" }} />
                      <span className="font-semibold text-slate-200">{row.platform}</span>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-center text-slate-400">{row.count}</td>
                  <td className={`px-4 py-2.5 text-center font-bold ${level.color}`}>{row.avg_asm}</td>
                  <td className="px-4 py-2.5 text-center text-slate-400">{row.min_asm}</td>
                  <td className="px-4 py-2.5 text-center text-slate-400">{row.max_asm}</td>
                  <td className="px-4 py-2.5 text-center text-slate-400">{row.avg_api}</td>
                  <td className="px-4 py-2.5 text-center">
                    <Badge className={`text-xs ${level.color} bg-transparent border-current`}>{level.label}</Badge>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}