import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { appParams } from "@/lib/app-params";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { runDSARiskEngine, PLATFORM_DEFAULTS, RISK_COLOR } from "@/lib/dsaRiskEngine";
import DSACategoryBar from "@/components/dsa/DSACategoryBar";
import DSAHeatmap from "@/components/dsa/DSAHeatmap";
import DSAFlagsPanel from "@/components/dsa/DSAFlagsPanel";
import DSAVariableEditor from "@/components/dsa/DSAVariableEditor";
import DSASnapshotTimeline from "@/components/dsa/DSASnapshotTimeline";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { Download, RefreshCw, Shield, TrendingUp, TrendingDown, Minus, FileJson } from "lucide-react";
import moment from "moment";

const PLATFORMS = ["TikTok", "Meta"];

export default function DSARiskDashboard() {
  const [platform, setPlatform] = useState("TikTok");
  const [variables, setVariables] = useState(PLATFORM_DEFAULTS["TikTok"]);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [selectedSnapshot, setSelectedSnapshot] = useState(null);
  const [snapshotLabel, setSnapshotLabel] = useState("");
  const queryClient = useQueryClient();

  // Reset variables when platform changes
  useEffect(() => {
    setVariables({ ...PLATFORM_DEFAULTS[platform] });
    setResult(null);
    setSelectedSnapshot(null);
  }, [platform]);

  // Load snapshots
  const { data: snapshots = [] } = useQuery({
    queryKey: ["dsa-snapshots", platform],
    queryFn: () => base44.entities.DSARiskSnapshot.filter({ platform }, "-timestamp", 50),
    refetchInterval: 30000
  });

  // Live preview (runs locally without saving)
  const liveResult = runDSARiskEngine({ ...variables, platform });

  // Display: selected snapshot, or last run result, or live preview
  const display = selectedSnapshot
    ? {
        platform: selectedSnapshot.platform,
        timestamp: selectedSnapshot.timestamp,
        systemic_risk_profile: {
          information_risk: selectedSnapshot.information_risk,
          manipulation_risk: selectedSnapshot.manipulation_risk,
          autonomy_risk: selectedSnapshot.autonomy_risk,
          societal_impact: selectedSnapshot.societal_impact,
          addictiveness: selectedSnapshot.addictiveness_score
        },
        total_risk_score: selectedSnapshot.total_risk_score,
        risk_classification: selectedSnapshot.risk_classification,
        compliance_flags: JSON.parse(selectedSnapshot.compliance_flags || "[]"),
        audit_ready: true
      }
    : (result || liveResult);

  const riskColor = RISK_COLOR(display.total_risk_score);

  // Trend indicator vs previous snapshot
  const prevSnap = snapshots.length >= 2 ? snapshots[snapshots.length - 2] : null;
  const trend = prevSnap && result
    ? result.total_risk_score - prevSnap.total_risk_score
    : null;

  const runAssessment = async () => {
    setLoading(true);
    setSelectedSnapshot(null);
    try {
      const res = await base44.functions.invoke("runDSARiskAssessment", {
        platform,
        raw_data: {},
        variable_overrides: variables,
        snapshot_label: snapshotLabel || `${platform} — ${moment().format("MMM D, HH:mm")}`
      });
      setResult(res.data.output);
      queryClient.invalidateQueries(["dsa-snapshots", platform]);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  const triggerDownload = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const exportJSON = () => {
    const blob = new Blob([JSON.stringify(display, null, 2)], { type: "application/json" });
    triggerDownload(blob, `DSA_Risk_${platform}_${moment().format("YYYYMMDD_HHmm")}.json`);
  };

  const exportPDF = async () => {
    setLoading(true);
    try {
      // exportDSARiskPDF returns raw binary PDF — must fetch directly
      const { serverUrl, appId, token } = appParams;
      const url = `${serverUrl}/api/apps/${appId}/functions/exportDSARiskPDF`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ report: display })
      });
      if (res.ok) {
        const blob = await res.blob();
        triggerDownload(blob, `DSA_Risk_${platform}_${moment().format("YYYYMMDD_HHmm")}.pdf`);
      } else {
        exportJSON();
      }
    } catch (e) {
      console.error("PDF export failed:", e);
      exportJSON();
    }
    setLoading(false);
  };

  const barData = display.systemic_risk_profile
    ? [
        { name: "IRS",  score: display.systemic_risk_profile.information_risk },
        { name: "MRS",  score: display.systemic_risk_profile.manipulation_risk },
        { name: "UARS", score: display.systemic_risk_profile.autonomy_risk },
        { name: "SIRS", score: display.systemic_risk_profile.societal_impact },
        { name: "AS",   score: display.systemic_risk_profile.addictiveness }
      ]
    : [];

  const barColor = (score) =>
    score >= 81 ? "#ef4444" : score >= 61 ? "#f97316" : score >= 31 ? "#eab308" : "#10b981";

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">DSA Systemic Risk Detection</h1>
          <p className="text-sm text-slate-400 mt-1">EU Digital Services Act — Algorithmic Risk Assessment Module</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={exportJSON}
            className="flex items-center gap-2 text-xs px-3 py-2 rounded-lg border border-slate-600 text-slate-300 hover:bg-slate-800 transition-colors">
            <FileJson className="w-3.5 h-3.5" /> Export JSON
          </button>
          <button onClick={exportPDF}
            className="flex items-center gap-2 text-xs px-3 py-2 rounded-lg border border-slate-600 text-slate-300 hover:bg-slate-800 transition-colors">
            <Download className="w-3.5 h-3.5" /> Export PDF
          </button>
        </div>
      </div>

      {/* Platform selector + Run controls */}
      <div className="bg-slate-900/60 border border-slate-700 rounded-xl p-4 flex flex-col sm:flex-row gap-4 items-end">
        <div className="flex-1">
          <label className="text-xs text-slate-400 mb-1 block font-semibold uppercase tracking-wide">Platform</label>
          <div className="flex gap-2">
            {PLATFORMS.map(p => (
              <button key={p} onClick={() => setPlatform(p)}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors border ${
                  platform === p
                    ? "bg-indigo-700 border-indigo-500 text-white"
                    : "bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700"
                }`}>
                {p === "TikTok" ? "🎵 TikTok" : "🌐 Meta"}
              </button>
            ))}
          </div>
        </div>
        <div className="flex-1">
          <label className="text-xs text-slate-400 mb-1 block font-semibold uppercase tracking-wide">Snapshot Label (optional)</label>
          <input
            value={snapshotLabel}
            onChange={e => setSnapshotLabel(e.target.value)}
            placeholder={`${platform} assessment — ${moment().format("MMM D")}`}
            className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>
        <button
          onClick={runAssessment}
          disabled={loading}
          className="flex items-center gap-2 px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          {loading ? "Running…" : "Run Assessment"}
        </button>
      </div>

      {/* Variable Editor */}
      <DSAVariableEditor values={variables} onChange={setVariables} />

      {/* Main grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT: Total Score */}
        <div className={`rounded-xl border p-6 flex flex-col items-center justify-center gap-4 ${riskColor.bg} ${riskColor.border}`}>
          <Shield className={`w-8 h-8 ${riskColor.text}`} />
          <div className="text-center">
            <div className={`text-6xl font-black ${riskColor.text}`}>{display.total_risk_score}</div>
            <div className="text-sm text-slate-400 mt-1">Total Systemic Risk</div>
            <div className={`text-sm font-bold mt-2 px-3 py-1 rounded-full border ${riskColor.bg} ${riskColor.text} ${riskColor.border}`}>
              {display.risk_classification}
            </div>
          </div>
          {trend !== null && (
            <div className={`flex items-center gap-1 text-xs font-semibold ${trend > 0 ? "text-red-400" : trend < 0 ? "text-emerald-400" : "text-slate-400"}`}>
              {trend > 0 ? <TrendingUp className="w-4 h-4" /> : trend < 0 ? <TrendingDown className="w-4 h-4" /> : <Minus className="w-4 h-4" />}
              {trend > 0 ? `+${trend.toFixed(1)} vs previous` : trend < 0 ? `${trend.toFixed(1)} vs previous` : "No change"}
            </div>
          )}
          <div className="text-xs text-slate-500">
            {display.timestamp ? moment(display.timestamp).format("MMM D YYYY, HH:mm") : "Live preview"}
          </div>
          <div className="flex items-center gap-1 text-xs text-emerald-400">
            <span>✓</span> Audit Ready
          </div>
        </div>

        {/* CENTER: Category bars */}
        <div className="rounded-xl border border-slate-700 bg-slate-900/40 p-5 space-y-4">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Category Breakdown</p>
          <DSACategoryBar profile={display.systemic_risk_profile} />
        </div>

        {/* RIGHT: Flags */}
        <div className="rounded-xl border border-slate-700 bg-slate-900/40 p-5 space-y-3">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">
            Compliance Flags ({display.compliance_flags?.length || 0})
          </p>
          <DSAFlagsPanel flags={display.compliance_flags || []} />
        </div>
      </div>

      {/* Bar chart + Heatmap */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-700 bg-slate-900/40 p-5">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-4">Risk Score Bar Chart</p>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={barData} margin={{ top: 0, right: 10, left: -20, bottom: 0 }}>
              <XAxis dataKey="name" tick={{ fill: "#94a3b8", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 100]} tick={{ fill: "#64748b", fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: 8 }}
                labelStyle={{ color: "#cbd5e1", fontSize: 12 }}
                itemStyle={{ color: "#e2e8f0", fontSize: 12 }}
              />
              <Bar dataKey="score" radius={[4, 4, 0, 0]}>
                {barData.map((entry, i) => (
                  <Cell key={i} fill={barColor(entry.score)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-xl border border-slate-700 bg-slate-900/40 p-5">
          <DSAHeatmap profile={display.systemic_risk_profile} />
        </div>
      </div>

      {/* Snapshot Timeline */}
      <div className="rounded-xl border border-slate-700 bg-slate-900/40 p-5">
        <div className="flex items-center justify-between mb-4">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Audit Snapshot History — {platform}</p>
          {selectedSnapshot && (
            <button onClick={() => setSelectedSnapshot(null)}
              className="text-xs text-indigo-400 hover:text-indigo-300">
              ← Back to live view
            </button>
          )}
        </div>
        <DSASnapshotTimeline snapshots={snapshots} onSelect={setSelectedSnapshot} />
      </div>
    </div>
  );
}