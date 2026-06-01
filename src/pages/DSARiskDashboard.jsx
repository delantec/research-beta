import React, { useState, useEffect, useRef, useMemo } from "react";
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
import { Download, RefreshCw, Shield, TrendingUp, TrendingDown, Minus, FileJson, ChevronDown, Globe, Cpu, Trash2 } from "lucide-react";
import moment from "moment";
import jsPDF from "jspdf";

const PLATFORM_ICONS = {
  TikTok: "📱",
  Meta: "🌐",
  Instagram: "📸",
  YouTube: "▶️",
  Reddit: "🤖",
  X: "𝕏",
  Facebook: "📘",
};

const BUILTIN_PLATFORMS = ["TikTok", "Meta"];

export default function DSARiskDashboard() {
  const [platform, setPlatform] = useState("");
  const [variables, setVariables] = useState({});
  const [loading, setLoading] = useState(false);
  const [selectedSnapshot, setSelectedSnapshot] = useState(null);
  // activeDisplay is the single source of truth for what's shown
  const [activeDisplay, setActiveDisplay] = useState(null);
  // lastRunResult tracks the most recent run result (separate from snapshot selection)
  const [lastRunResult, setLastRunResult] = useState(null);
  const [snapshotLabel, setSnapshotLabel] = useState("");
  const [apiMetadata, setApiMetadata] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [inputMode, setInputMode] = useState("manual"); // "manual" | "api" | "crawl"
  const [crawlUrl, setCrawlUrl] = useState("");
  const [runError, setRunError] = useState(null);
  const dropdownRef = useRef(null);
  const queryClient = useQueryClient();

  // Fetch assessments to list unique platforms that have been assessed
  const { data: assessments = [] } = useQuery({
    queryKey: ["assessments-for-dsa"],
    queryFn: () => base44.entities.Assessment.list("-created_date", 100),
  });

  // Build platform list: built-ins + unique platforms from assessments (by api_platform field + org names)
  const assessmentPlatforms = useMemo(() => {
    const seen = new Set(BUILTIN_PLATFORMS);
    const extras = [];
    assessments.forEach(a => {
      if (a.api_platform && a.api_platform !== "None" && !seen.has(a.api_platform)) {
        seen.add(a.api_platform);
        extras.push({ id: a.api_platform, label: a.api_platform, fromAssessment: true });
      }
    });
    return extras;
  }, [assessments]);

  const allPlatforms = [
    ...BUILTIN_PLATFORMS.map(p => ({ id: p, label: p, fromAssessment: false })),
    ...assessmentPlatforms
  ];

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Reset variables, snapshot label, and run state when platform changes
  useEffect(() => {
    if (!platform) {
      setVariables({});
      setSnapshotLabel("");
    } else {
      const defaults = PLATFORM_DEFAULTS[platform] || PLATFORM_DEFAULTS["Meta"];
      setVariables({ ...defaults });
    }
    setLastRunResult(null);
    setSelectedSnapshot(null);
    setActiveDisplay(null);
    setCrawlUrl("");
  }, [platform]);

  // Platform snapshots (manual/api mode)
  const { data: snapshots = [] } = useQuery({
    queryKey: ["dsa-snapshots", platform],
    queryFn: () => base44.entities.DSARiskSnapshot.filter({ platform }, "-timestamp", 50),
    refetchInterval: 30000,
    staleTime: 0,
    enabled: inputMode !== "crawl"
  });

  // Crawl snapshots (web crawl mode — identified by crawl_url field being present)
  const { data: crawlSnapshots = [] } = useQuery({
    queryKey: ["dsa-snapshots-crawl"],
    queryFn: () => base44.entities.DSARiskSnapshot.list("-timestamp", 100).then(all => all.filter(s => s.crawl_url)),
    refetchInterval: 30000,
    staleTime: 0,
    enabled: inputMode === "crawl"
  });

  // Live preview (runs locally without saving) — only meaningful in manual mode
  const liveResult = inputMode === "manual"
    ? runDSARiskEngine({ ...variables, platform })
    : null;

  // Display: activeDisplay (set atomically after run) > live preview (manual only) > empty state
  const display = activeDisplay || liveResult || {
    platform: inputMode === "crawl" ? (crawlUrl || "Website") : platform,
    timestamp: null,
    systemic_risk_profile: { information_risk: 0, manipulation_risk: 0, autonomy_risk: 0, societal_impact: 0, addictiveness: 0 },
    total_risk_score: 0,
    risk_classification: "—",
    compliance_flags: [],
    audit_ready: false
  };

  const riskColor = RISK_COLOR(display.total_risk_score);

  // Trend indicator vs previous snapshot
  const prevSnap = snapshots.length >= 2 ? snapshots[snapshots.length - 2] : null;
  const trend = prevSnap && lastRunResult
    ? lastRunResult.total_risk_score - prevSnap.total_risk_score
    : null;

  const runAssessment = async () => {
    setLoading(true);
    setLastRunResult(null);
    setSelectedSnapshot(null);
    setActiveDisplay(null);
    setRunError(null);
    try {
      const effectivePlatform = inputMode === "crawl" ? (platform || "Website") : platform;
      const payload = {
        platform: effectivePlatform,
        raw_data: {},
        variable_overrides: variables,
        snapshot_label: inputMode === "crawl" ? (snapshotLabel || "") : (snapshotLabel || `${platform} — ${moment().format("MMM D, HH:mm")}`),
        input_mode: inputMode,
      };
      if (inputMode === "crawl" && crawlUrl) {
        payload.crawl_url = crawlUrl;
      }
      const res = await base44.functions.invoke("runDSARiskAssessment", payload);
      const body = res?.data;
      const output = body?.output;
      if (!output || typeof output.total_risk_score !== "number") {
        setRunError(`Response error: ${JSON.stringify(body)?.slice(0, 200)}`);
        setLoading(false);
        return;
      }
      setSelectedSnapshot(null);
      setLastRunResult({ ...output });
      setActiveDisplay({ ...output });
      setApiMetadata(body?.api_metadata || null);
      queryClient.invalidateQueries({ queryKey: inputMode === "crawl" ? ["dsa-snapshots-crawl"] : ["dsa-snapshots", platform] });
    } catch (e) {
      console.error("[DSA] error:", e?.message, e?.response?.data);
      setRunError(e?.response?.data?.error || e?.message || "Assessment failed.");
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

  const exportHTML = () => {
    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>DSA Risk Assessment</title>
  <style>
    body { font-family: Arial, sans-serif; background: #f5f5f5; margin: 0; padding: 20px; }
    .container { background: white; max-width: 1000px; margin: 0 auto; padding: 30px; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
    h1 { color: #333; text-align: center; margin-bottom: 10px; }
    .subtitle { text-align: center; color: #666; margin-bottom: 30px; }
    .score-box { text-align: center; padding: 20px; background: #f9f9f9; border-radius: 8px; margin: 20px 0; border-left: 4px solid #3b82f6; }
    .score-value { font-size: 48px; font-weight: bold; color: #3b82f6; }
    .score-label { color: #666; margin-top: 10px; }
    .classification { display: inline-block; padding: 8px 12px; border-radius: 4px; background: #e3f2fd; color: #1976d2; margin-top: 10px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 20px; margin: 20px 0; }
    .card { border: 1px solid #ddd; padding: 15px; border-radius: 6px; }
    .card-label { font-size: 12px; color: #999; text-transform: uppercase; margin-bottom: 8px; }
    .card-value { font-size: 24px; font-weight: bold; color: #333; }
    .flags { margin: 20px 0; }
    .flag-item { padding: 10px; background: #fef3cd; border-left: 4px solid #ffc107; margin: 8px 0; border-radius: 4px; }
    .timestamp { text-align: center; color: #999; font-size: 12px; margin-top: 30px; }
  </style>
</head>
<body>
  <div class="container">
    <h1>DSA Systemic Risk Assessment</h1>
    <p class="subtitle">EU Digital Services Act — Algorithmic Risk Detection</p>
    
    <div class="score-box">
      <div class="score-value">${display.total_risk_score}</div>
      <div class="score-label">Total Systemic Risk</div>
      ${display.risk_classification !== "—" ? `<div class="classification">${display.risk_classification}</div>` : ""}
    </div>
    
    <h2 style="margin-top: 30px; color: #333;">Category Breakdown</h2>
    <div class="grid">
      <div class="card">
        <div class="card-label">Information Risk (IRS)</div>
        <div class="card-value">${display.systemic_risk_profile?.information_risk || 0}</div>
      </div>
      <div class="card">
        <div class="card-label">Manipulation Risk (MRS)</div>
        <div class="card-value">${display.systemic_risk_profile?.manipulation_risk || 0}</div>
      </div>
      <div class="card">
        <div class="card-label">Autonomy Risk (UARS)</div>
        <div class="card-value">${display.systemic_risk_profile?.autonomy_risk || 0}</div>
      </div>
      <div class="card">
        <div class="card-label">Societal Impact (SIRS)</div>
        <div class="card-value">${display.systemic_risk_profile?.societal_impact || 0}</div>
      </div>
      <div class="card">
        <div class="card-label">Addictiveness (AS)</div>
        <div class="card-value">${display.systemic_risk_profile?.addictiveness || 0}</div>
      </div>
    </div>
    
    ${display.compliance_flags && display.compliance_flags.length > 0 ? `
    <h2 style="margin-top: 30px; color: #333;">Compliance Flags (${display.compliance_flags.length})</h2>
    <div class="flags">
      ${display.compliance_flags.map(flag => `<div class="flag-item">• ${flag}</div>`).join("")}
    </div>
    ` : ""}
    
    <p class="timestamp">Generated ${moment().format("MMMM D, YYYY — HH:mm")} | Platform: ${display.platform}</p>
  </div>
</body>
</html>
    `;
    const blob = new Blob([html], { type: "text/html" });
    triggerDownload(blob, `CAS_DSA_Risk_${platform}_${moment().format("YYYYMMDD_HHmm")}.html`);
  };

  const exportPDF = async () => {
    setLoading(true);
    try {
      const reportPayload = {
        ...display,
        snapshot_label: display.snapshot_label || snapshotLabel || null,
        raw_variables: inputMode === "manual" ? variables : (display.raw_variables || variables),
      };
      const res = await base44.functions.invoke("exportDSARiskPDF", { report: reportPayload });
      if (res?.data?.error) throw new Error(res.data.error);
      // If backend returns a file URL (uploaded PDF), download it
      if (res?.data?.fileUrl) {
        const link = document.createElement("a");
        link.href = res.data.fileUrl;
        link.download = `CAS_DSA_Risk_${platform}_${moment().format("YYYYMMDD_HHmm")}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    } catch (e) {
      console.error("PDF export error:", e);
      setRunError(e?.message || "PDF export failed.");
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

  const selectedPlatformObj = allPlatforms.find(p => p.id === platform) || { id: platform, label: platform };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">DSA Systemic Risk Detection</h1>
          <p className="text-sm text-slate-400 mt-1">EU Digital Services Act — Algorithmic Risk Assessment Module</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
           <button onClick={exportHTML}
             className="flex items-center gap-2 text-xs px-3 py-2 rounded-lg border border-slate-600 text-slate-300 hover:bg-slate-800 transition-colors">
             <Download className="w-3.5 h-3.5" /> Export HTML
           </button>
           <button onClick={exportPDF}
             className="flex items-center gap-2 text-xs px-3 py-2 rounded-lg border border-slate-600 text-slate-300 hover:bg-slate-800 transition-colors">
             <Download className="w-3.5 h-3.5" /> Export PDF
           </button>
         </div>
      </div>

      {/* Platform selector + Run controls */}
      <div className="bg-slate-900/60 border border-slate-700 rounded-xl p-4 space-y-4">
        <div className="flex flex-col sm:flex-row gap-4 items-end">
          {/* Platform Dropdown */}
          <div className="flex-1" ref={dropdownRef}>
            <label className="text-xs text-slate-400 mb-1 block font-semibold uppercase tracking-wide">Platform</label>
            <div className="relative">
              <button
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="w-full flex items-center justify-between gap-2 px-4 py-2.5 bg-slate-800 border border-slate-600 rounded-lg text-sm font-medium text-slate-100 hover:bg-slate-700 transition-colors"
              >
                {platform ? (
                  <span className="flex items-center gap-2">
                    <span className="text-base">{PLATFORM_ICONS[platform] || "🌐"}</span>
                    <span>{selectedPlatformObj.label}</span>
                    {selectedPlatformObj.fromAssessment && (
                      <span className="text-xs bg-indigo-900/60 text-indigo-300 px-1.5 py-0.5 rounded">From Assessment</span>
                    )}
                  </span>
                ) : (
                  <span className="text-slate-400">Select a platform…</span>
                )}
                <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${dropdownOpen ? "rotate-180" : ""}`} />
              </button>

              {dropdownOpen && (
                <div className="absolute left-0 top-full mt-1 w-full bg-slate-800 border border-slate-600 rounded-xl shadow-2xl z-50 overflow-hidden">
                  {/* Built-in platforms */}
                  <div className="px-3 py-2 text-xs text-slate-500 font-semibold uppercase tracking-wide border-b border-slate-700">
                    Built-in Platforms
                  </div>
                  {BUILTIN_PLATFORMS.map(p => (
                    <button
                      key={p}
                      onClick={() => { setPlatform(p); setDropdownOpen(false); }}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-slate-700 transition-colors ${platform === p ? "bg-indigo-900/40 text-indigo-300" : "text-slate-200"}`}
                    >
                      <span className="text-base">{PLATFORM_ICONS[p] || "🌐"}</span>
                      <span className="font-medium">{p}</span>
                      {platform === p && <span className="ml-auto text-indigo-400 text-xs">✓ Selected</span>}
                    </button>
                  ))}

                  {/* Assessment-linked platforms */}
                  {assessmentPlatforms.length > 0 && (
                    <>
                      <div className="px-3 py-2 text-xs text-slate-500 font-semibold uppercase tracking-wide border-t border-slate-700">
                        From Assessments
                      </div>
                      {assessmentPlatforms.map(p => (
                        <button
                          key={p.id}
                          onClick={() => { setPlatform(p.id); setDropdownOpen(false); }}
                          className={`w-full flex items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-slate-700 transition-colors ${platform === p.id ? "bg-indigo-900/40 text-indigo-300" : "text-slate-200"}`}
                        >
                          <span className="text-base">{PLATFORM_ICONS[p.id] || "🌐"}</span>
                          <span className="font-medium">{p.label}</span>
                          <span className="text-xs text-slate-500 ml-1">— via assessment</span>
                          {platform === p.id && <span className="ml-auto text-indigo-400 text-xs">✓ Selected</span>}
                        </button>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Snapshot Label */}
          <div className="flex-1">
            <label className="text-xs text-slate-400 mb-1 block font-semibold uppercase tracking-wide">Snapshot Label (optional)</label>
            <input
              value={snapshotLabel}
              onChange={e => setSnapshotLabel(e.target.value)}
              placeholder={`${platform} assessment — ${moment().format("MMM D")}`}
              className="w-full bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Run Button */}
          <button
            onClick={runAssessment}
            disabled={loading || (inputMode === "crawl" ? !crawlUrl : !platform)}
            className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            {loading 
              ? "Running…" 
              : inputMode === "crawl" 
              ? "Crawl Website" 
              : inputMode === "api" 
              ? "Run API Assessment" 
              : "Run Assessment"}
          </button>
        </div>

        {/* Input Mode Selector */}
        <div>
          <label className="text-xs text-slate-400 mb-2 block font-semibold uppercase tracking-wide">Input Mode</label>
          <div className="flex gap-2 flex-wrap">
            {[
              { id: "manual", label: "Manual Variables", icon: <Cpu className="w-4 h-4" /> },
              { id: "api",    label: "Platform API",     icon: <Cpu className="w-4 h-4" /> },
              { id: "crawl",  label: "Web Crawl",        icon: <Globe className="w-4 h-4" /> },
            ].map(m => (
              <button
                key={m.id}
                onClick={() => { if (m.id !== inputMode) { setLastRunResult(null); setSelectedSnapshot(null); setActiveDisplay(null); setRunError(null); } setInputMode(m.id); }}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold border transition-colors ${
                  inputMode === m.id
                    ? "bg-indigo-700 border-indigo-500 text-white"
                    : "bg-slate-800 border-slate-600 text-slate-300 hover:bg-slate-700"
                }`}
              >
                {m.icon} {m.label}
              </button>
            ))}
          </div>

          {/* Mode description + crawl URL input */}
          <div className="mt-2">
            {inputMode === "manual" && (
              <p className="text-xs text-slate-500">Manually adjust the risk variables below to model platform behavior.</p>
            )}
            {inputMode === "api" && (
              <div className="space-y-1">
                <p className="text-xs text-slate-500">
                  Uses the {platform} platform API to retrieve live data and derive risk variables from real engagement signals.
                  {platform !== "TikTok" && <span className="ml-1 text-amber-400">⚠ API integration for {platform} coming soon — falling back to manual variables.</span>}
                </p>
                {apiMetadata && inputMode === "api" && (
                  <p className="text-xs text-emerald-400">
                    ✓ Last run: {apiMetadata.videos_sampled} videos sampled — avg views {Math.round(apiMetadata.avgViews).toLocaleString()}, avg shares {Math.round(apiMetadata.avgShares).toLocaleString()}, share ratio {(apiMetadata.shareRatio * 100).toFixed(2)}%
                  </p>
                )}
              </div>
            )}
            {inputMode === "crawl" && (
              <div className="space-y-2">
                <div className="mt-2 flex gap-2 items-center">
                  <Globe className="w-4 h-4 text-slate-400 flex-shrink-0" />
                  <input
                    value={crawlUrl}
                    onChange={e => setCrawlUrl(e.target.value)}
                    placeholder="https://example.com"
                    className="flex-1 bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                  <p className="text-xs text-slate-500 whitespace-nowrap">URL to crawl</p>
                </div>
                {lastRunResult && inputMode === "crawl" && !runError && (
                  <p className="text-xs text-emerald-400">
                    ✓ Crawl complete — risk variables derived from structural signals at {crawlUrl}
                  </p>
                )}
                {runError && (
                  <p className="text-xs text-red-400">⚠ {runError}</p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Error banner — always visible */}
      {runError && (
        <div className="rounded-lg border border-red-600 bg-red-900/30 px-4 py-3 text-sm text-red-300">
          ⚠ {runError}
        </div>
      )}

      {/* Variable Editor — only show in manual mode */}
      {inputMode === "manual" && (
        <DSAVariableEditor values={variables} onChange={setVariables} />
      )}

      {/* Main grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT: Total Score */}
        <div className={`rounded-xl border p-6 flex flex-col items-center justify-center gap-4 ${riskColor.bg} ${riskColor.border}`}>
          <Shield className={`w-8 h-8 ${riskColor.text}`} />
          <div className="text-center">
            <div className={`text-6xl font-black ${display.total_risk_score === 0 && !lastRunResult && !selectedSnapshot ? "text-slate-600" : riskColor.text}`}>
              {display.total_risk_score === 0 && !lastRunResult && !selectedSnapshot ? "—" : display.total_risk_score}
            </div>
            <div className="text-sm text-slate-400 mt-1">Total Systemic Risk</div>
            {display.risk_classification !== "—" && (
              <div className={`text-sm font-bold mt-2 px-3 py-1 rounded-full border ${riskColor.bg} ${riskColor.text} ${riskColor.border}`}>
                {display.risk_classification}
              </div>
            )}
            {!lastRunResult && !selectedSnapshot && inputMode !== "manual" && (
              <div className="text-xs text-slate-500 mt-2 italic">
                {inputMode === "crawl" ? "Enter a URL and run a crawl" : "Run an API assessment to see results"}
              </div>
            )}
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
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">
            {inputMode === "crawl" ? "Web Crawl Snapshot History" : `Audit Snapshot History — ${platform}`}
          </p>
          <div className="flex items-center gap-3">
            {selectedSnapshot && (
              <button onClick={() => { setSelectedSnapshot(null); setActiveDisplay(lastRunResult || liveResult || null); }}
                className="text-xs text-indigo-400 hover:text-indigo-300">
                ← Back to live view
              </button>
            )}
            <button
              onClick={async () => {
                if (!window.confirm("Delete ALL DSA snapshots? This cannot be undone.")) return;
                const all = inputMode === "crawl" ? crawlSnapshots : snapshots;
                await Promise.all(all.map(s => base44.entities.DSARiskSnapshot.delete(s.id).catch(() => {})));
                setSelectedSnapshot(null);
                setActiveDisplay(null);
                setLastRunResult(null);
                queryClient.invalidateQueries({ queryKey: inputMode === "crawl" ? ["dsa-snapshots-crawl"] : ["dsa-snapshots", platform] });
              }}
              className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border border-red-700/50 text-red-400 hover:bg-red-900/30 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete All
            </button>
          </div>
        </div>
        <DSASnapshotTimeline
          snapshots={inputMode === "crawl" ? crawlSnapshots : snapshots}
          onSelect={(snap) => {
            setSelectedSnapshot(snap);
            setActiveDisplay({
              platform: snap.platform,
              timestamp: snap.timestamp,
              systemic_risk_profile: {
                information_risk: snap.information_risk,
                manipulation_risk: snap.manipulation_risk,
                autonomy_risk: snap.autonomy_risk,
                societal_impact: snap.societal_impact,
                addictiveness: snap.addictiveness_score
              },
              total_risk_score: snap.total_risk_score,
              risk_classification: snap.risk_classification,
              compliance_flags: JSON.parse(snap.compliance_flags || "[]"),
              audit_ready: true
            });
          }}
        />
      </div>
    </div>
  );
}