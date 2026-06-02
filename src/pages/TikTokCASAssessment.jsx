import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Play, RefreshCw, AlertCircle, CheckCircle2, ChevronDown, ChevronUp, Eye as EyeIcon, Download, FileText, ChevronDown as SelectIcon
} from "lucide-react";
import FieldSelector from "@/components/tiktok/FieldSelector";
import CASScoreDisplay from "@/components/tiktok/CASScoreDisplay";
import NarrativePanel from "@/components/shared/NarrativePanel";

const API_PLATFORMS = [
  {
    id: "TikTok",
    label: "TikTok",
    emoji: "📱",
    available: true,
    description: "TikTok Research API — live engagement & content metrics"
  },
  {
    id: "Instagram",
    label: "Instagram",
    emoji: "📸",
    available: false,
    description: "Instagram Graph API — coming soon"
  },
  {
    id: "YouTube",
    label: "YouTube",
    emoji: "▶️",
    available: false,
    description: "YouTube Data API v3 — coming soon"
  },
  {
    id: "Reddit",
    label: "Reddit",
    emoji: "🤖",
    available: false,
    description: "Reddit API — coming soon"
  },
  {
    id: "X",
    label: "X (Twitter)",
    emoji: "𝕏",
    available: false,
    description: "X API v2 — coming soon"
  },
  {
    id: "Facebook",
    label: "Facebook",
    emoji: "📘",
    available: false,
    description: "Meta Graph API — coming soon"
  },
];

export default function TikTokCASAssessment() {
  const [user, setUser] = useState(null);
  const [selectedPlatform, setSelectedPlatform] = useState(API_PLATFORMS[0]);
  const [platformDropdownOpen, setPlatformDropdownOpen] = useState(false);
  const [selectedFields, setSelectedFields] = useState([
    "like_count", "comment_count", "share_count", "view_count",
    "total_session_duration", "items_served_per_minute",
    "notification_frequency_per_day", "engagement_rate_per_item"
  ]);
  const [running, setRunning] = useState(false);
  const [lastResult, setLastResult] = useState(null);
  const [error, setError] = useState(null);
  const [expandedStep, setExpandedStep] = useState(1);
  const [reviewQueueExpanded, setReviewQueueExpanded] = useState(false);
  const [exporting, setExporting] = useState(false);
  // currentStep: 1=setup, 2=running, 3=results, 4=exported
  const currentStep = lastResult ? 3 : running ? 2 : 1;

  const { data: reports = [], refetch: refetchReports } = useQuery({
    queryKey: ["cas_reports"],
    queryFn: () => base44.entities.CASReport.list("-created_date", 20)
  });

  const handleRunAssessment = async () => {
    if (!selectedPlatform.available) return;
    setRunning(true);
    setError(null);
    setLastResult(null);
    try {
      const res = await base44.functions.invoke("runCAS_API_Assessment", {
        selectedFields,
        platform: selectedPlatform.id
      });
      setLastResult(res.data);
      setExpandedStep(3);
      refetchReports();
    } catch (err) {
      setError(err?.response?.data?.error || err.message || "Assessment failed");
    } finally {
      setRunning(false);
    }
  };

  const handleExportPDF = async () => {
    if (!lastResult) return;
    setExporting(true);
    try {
      const res = await base44.functions.invoke("exportTikTokPDF", {
        report: {
          ...lastResult.cas_scores,
          report_id: lastResult.report_id,
          raw_data_id: lastResult.raw_data_id,
          timestamp: lastResult.timestamp,
        },
        asmAnalysis: lastResult.asm_analysis,
        siaResults: lastResult.sia_results,
        narrative: lastResult.narrative
      });
      // res.data is arraybuffer via axios — create blob and download
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${selectedPlatform.id}_C.A.S._Assessment_${Date.now()}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export failed:', err);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      {/* Left Sidebar */}
      <div className="w-64 border-r border-slate-800 bg-slate-900/70 p-6 flex flex-col overflow-y-auto">
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-4">Navigation</p>
        <nav className="space-y-1 flex-1 text-sm">
          {[
            { icon: "📊", label: "Dashboard", url: "/cas-dashboard" },
            { icon: "➕", label: "New Assessment", url: "/new-assessment" },
            { icon: "📋", label: "Assessments", url: "/assessments" },
            { icon: "👥", label: "User Management", url: "/user-management" },
            { icon: "📜", label: "Audit Log", url: "/audit-log" },
            { icon: "🌐", label: "Social Pressure", url: "/social-pressure" },
            { icon: "🛡️", label: "Scorer Control", url: "/scorer-control" },
            { icon: "📥", label: "Export Center", url: "/export" },
            { icon: "🔍", label: "Algorithm Detection", url: "/algorithm-detection" },
            { icon: "📊", label: "SIA Dashboard", url: "/sia-dashboard" },
            { icon: "✅", label: "Approval Queue", url: "/approval-queue" },
            { icon: "🔄", label: "My Assessor Queue", url: "/assessor-queue" },
            { icon: "🇪🇺", label: "DSA Risk Module", url: "/dsa-risk" },
            { icon: "⚖️", label: "Comparison Dashboard", url: "/comparison" },
          ].map((item) => (
            <Link key={item.url} to={item.url} className="text-xs text-slate-400 py-2 px-3 rounded hover:bg-slate-800/50 transition-colors flex items-center gap-2">
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          ))}
          <div className="text-xs text-indigo-300 py-2 px-3 rounded bg-indigo-900/40 font-semibold border border-indigo-600/40 flex items-center gap-2 mt-2">
            <span>🌐</span>
            <span>C.A.S. API</span>
          </div>
        </nav>

        <div className="border-t border-slate-800 pt-4 space-y-3">
          <button
            onClick={() => {
              const isDark = document.documentElement.classList.toggle("dark");
              localStorage.setItem("cas-theme", isDark ? "dark" : "light");
            }}
            className="w-full text-xs text-slate-400 py-2 px-3 rounded hover:bg-slate-800/50 transition-colors text-left flex items-center gap-2">
            <span>💡</span>
            <span>Toggle Dark Mode</span>
          </button>
          <div className="flex items-center gap-3 p-3 bg-slate-800/30 rounded-lg border border-slate-700">
            <div className="w-7 h-7 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex-shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-100 truncate">{user?.full_name || user?.email || "User"}</p>
              <p className="text-xs text-slate-500 truncate">{user?.email}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Progress Indicator */}
        <div className="border-b border-slate-800 px-8 py-6 bg-slate-900/30">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-4">Progress Indicator</p>
          <div className="flex items-center justify-between gap-4">
            {[
              { num: 1, emoji: "🎨", label: "Assessment Setup" },
              { num: 2, emoji: "⚙️", label: "Pipeline Execution" },
              { num: 3, emoji: "✓", label: "Review Results" },
              { num: 4, emoji: "📄", label: "Export Report" }
            ].map((step, idx) => {
              const isActive = currentStep === step.num;
              const isDone = currentStep > step.num;
              return (
                <div key={step.num} className="flex items-center flex-1">
                  <div className="flex flex-col items-center gap-2 relative z-10">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-base border-2 transition-all duration-300
                      ${isDone ? "bg-emerald-600 border-emerald-600 text-white"
                        : isActive ? "bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-500/40"
                        : "bg-slate-800 border-slate-700 text-slate-500"}`}>
                      {isDone ? "✓" : step.emoji}
                    </div>
                    <div className="text-center whitespace-nowrap">
                      <p className={`text-xs font-semibold ${isActive ? "text-indigo-300" : isDone ? "text-emerald-400" : "text-slate-500"}`}>{step.label}</p>
                      {isActive && <p className="text-xs text-slate-500">{running ? "In progress..." : "Current step"}</p>}
                    </div>
                  </div>
                  {idx < 3 && (
                    <div className={`h-0.5 flex-1 mx-3 transition-all duration-500 ${isDone ? "bg-emerald-600" : isActive ? "bg-indigo-600" : "bg-slate-800"}`} />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Header + Controls */}
        <div className="border-b border-slate-800 px-8 py-5 flex items-center justify-between bg-slate-900/50 gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <div className="w-8 h-8 bg-indigo-600 text-white rounded-lg flex items-center justify-center font-black text-xs">API</div>
              <h1 className="text-xl font-bold">C.A.S. API Assessment</h1>
            </div>
            <p className="text-sm text-slate-400 ml-11">Data-driven C.A.S. scoring powered by live platform API inputs</p>
          </div>

          {/* Platform Selector */}
          <div className="relative">
            <button
              onClick={() => setPlatformDropdownOpen(!platformDropdownOpen)}
              className="flex items-center gap-2 px-4 py-2 bg-slate-800 border border-slate-600 rounded-lg text-sm font-medium text-slate-100 hover:bg-slate-700 transition-colors min-w-[180px]"
            >
              <span className="text-base">{selectedPlatform.emoji}</span>
              <span className="flex-1 text-left">{selectedPlatform.label}</span>
              {selectedPlatform.available
                ? <span className="text-xs text-emerald-400 font-semibold">LIVE</span>
                : <span className="text-xs text-slate-500">SOON</span>}
              <ChevronDown className="w-4 h-4 text-slate-400 flex-shrink-0" />
            </button>
            {platformDropdownOpen && (
              <div className="absolute right-0 top-full mt-1 w-72 bg-slate-800 border border-slate-600 rounded-xl shadow-xl z-50 overflow-hidden">
                {API_PLATFORMS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      setSelectedPlatform(p);
                      setPlatformDropdownOpen(false);
                      setLastResult(null);
                      setError(null);
                    }}
                    className={`w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-slate-700 transition-colors border-b border-slate-700 last:border-0 ${!p.available ? "opacity-50 cursor-not-allowed" : ""}`}
                    disabled={false}
                  >
                    <span className="text-xl flex-shrink-0">{p.emoji}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-100">{p.label}</span>
                        {p.available
                          ? <span className="text-xs bg-emerald-900/60 text-emerald-400 px-1.5 py-0.5 rounded font-semibold">LIVE</span>
                          : <span className="text-xs bg-slate-700 text-slate-400 px-1.5 py-0.5 rounded">Coming Soon</span>}
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">{p.description}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {lastResult && (
              <Button
                onClick={handleExportPDF}
                disabled={exporting}
                variant="outline"
                className="border-slate-600 text-slate-200 hover:bg-slate-800 gap-2"
              >
                {exporting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                {exporting ? "Exporting..." : "Export PDF"}
              </Button>
            )}
            <Button
              onClick={handleRunAssessment}
              disabled={running || selectedFields.length === 0 || !selectedPlatform.available}
              className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2 disabled:opacity-50"
              title={!selectedPlatform.available ? `${selectedPlatform.label} API integration coming soon` : undefined}
            >
              {running ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              {running ? "Running..." : !selectedPlatform.available ? `${selectedPlatform.label} — Coming Soon` : "Run C.A.S. Assessment"}
            </Button>
          </div>
        </div>

        {/* Accordion Steps */}
        <div className="flex-1 overflow-y-auto px-8 py-6 space-y-4">

          {/* Step 1: Select Fields */}
          <div className="border border-slate-700 rounded-lg overflow-hidden bg-slate-900/40">
            <button
              onClick={() => setExpandedStep(expandedStep === 1 ? 0 : 1)}
              className="w-full flex items-center justify-between px-6 py-4 bg-slate-800/40 hover:bg-slate-800/60 transition-colors border-b border-slate-700"
            >
              <div className="flex items-center gap-3 text-left flex-1">
                <span className="text-xl font-bold text-indigo-500">1</span>
                <h2 className="text-base font-semibold">Select Fields</h2>
              </div>
              {expandedStep === 1 ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
            </button>
            {expandedStep === 1 && (
              <div className="px-6 py-6 space-y-4 max-h-96 overflow-y-auto">
                <FieldSelector selectedFields={selectedFields} onChange={setSelectedFields} />
              </div>
            )}
          </div>

          {/* Step 2: View Pipeline */}
          <div className="border border-slate-700 rounded-lg overflow-hidden bg-slate-900/40">
            <button
              onClick={() => setExpandedStep(expandedStep === 2 ? 0 : 2)}
              className="w-full flex items-center justify-between px-6 py-4 bg-slate-800/40 hover:bg-slate-800/60 transition-colors border-b border-slate-700"
            >
              <div className="flex items-center gap-3 text-left flex-1">
                <span className="text-xl font-bold text-slate-500">2</span>
                <h2 className="text-base font-semibold">View Pipeline</h2>
              </div>
              {expandedStep === 2 ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
            </button>
            {expandedStep === 2 && (
              <div className="px-6 py-6 space-y-4">
                <p className="text-xs text-slate-400 font-semibold uppercase tracking-wide mb-4">Pipeline Architecture</p>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { num: 1, icon: "🔑", label: "API Key Retrieval", desc: `Reads ${selectedPlatform.id.toUpperCase()}_CLIENT credentials from secrets` },
                    { num: 2, icon: "☁️", label: "API Data Fetch", desc: `Authenticates and queries ${selectedPlatform.label}` },
                    { num: 3, icon: "💾", label: "Raw Data Storage", desc: "Stores unmodified JSON" },
                    { num: 4, icon: "⚙️", label: "ASM Processing", desc: "Transforms to 6 ASM variables" },
                    { num: 5, icon: "📊", label: "CAS Scoring", desc: "Normalizes 0-10, equal 16.7% weighting" },
                    { num: 6, icon: "📁", label: "Report Generation", desc: "Stores scores + classification" }
                  ].map(s => (
                    <div key={s.num} className="flex items-start gap-3 p-3 bg-slate-800/30 rounded border border-slate-700">
                      <div className="w-8 h-8 rounded-full bg-indigo-500/20 flex items-center justify-center text-base flex-shrink-0">{s.icon}</div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-100">{s.label}</p>
                        <p className="text-xs text-slate-400 mt-0.5">{s.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Step 3: Run & Review Results */}
          <div className="border border-slate-700 rounded-lg overflow-hidden bg-slate-900/40">
            <button
              onClick={() => setExpandedStep(expandedStep === 3 ? 0 : 3)}
              className="w-full flex items-center justify-between px-6 py-4 bg-slate-800/40 hover:bg-slate-800/60 transition-colors border-b border-slate-700"
            >
              <div className="flex items-center gap-3 text-left flex-1">
                <span className="text-xl font-bold text-slate-500">3</span>
                <h2 className="text-base font-semibold">Run & Review Results</h2>
              </div>
              {expandedStep === 3 ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
            </button>
            {expandedStep === 3 && (
              <div className="px-6 py-6 space-y-6">
                {error ? (
                  <div className="border border-red-700/50 bg-red-900/20 rounded-lg p-4 flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-red-300">{error}</p>
                  </div>
                ) : !lastResult ? (
                  <div className="border border-indigo-700/50 bg-indigo-900/20 rounded-lg p-6 text-center">
                    <p className="text-slate-200 font-medium mb-4">Configuration looks good. Select an action:</p>
                    <div className="flex gap-3 justify-center">
                      <Button variant="outline" className="gap-2 border-slate-600 text-slate-200 hover:bg-slate-800">
                        <EyeIcon className="w-4 h-4" />
                        Preview Run
                      </Button>
                      <Button onClick={handleRunAssessment} className="bg-indigo-600 hover:bg-indigo-700 gap-2">
                        <Play className="w-4 h-4" />
                        Initiate Full Run
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <NarrativePanel title="Understanding Your C.A.S. API Assessment Results" defaultOpen={true}>
                      <p>The assessment pipeline has fetched live data from the platform API, processed it through the ASM (Attention Safeguard Model), and produced a C.A.S. score. Here is what the results mean:</p>
                      <p><strong>Final C.A.S. Score (0–10):</strong> This is the platform's overall attention-extraction intensity. A score of 0–3 indicates Low Attention Extraction. 4–6 is Moderate. 7–10 is High — indicating the platform's design is aggressively optimised to capture and hold user attention.</p>
                      <p><strong>Individual dimension scores:</strong> Each of the six dimensions (Content Delivery, Session Behavior, Engagement Loops, Recommendation Speed, Notification Pressure, Interaction Friction) is scored 0–10 and weighted equally at 16.7%. A high score on any single dimension points to a specific design mechanism driving risk.</p>
                      <p><strong>ASM Analysis:</strong> The Attention Pressure Index (API) reflects the overall load the platform places on user attention at the time of sampling. Scores above 55 indicate the platform is driving attentional saturation. The activated ASM behaviours (e.g. Selective Exposure, Disengagement, Withdrawal Risk) tell you how a typical user's attention system would be expected to respond.</p>
                      <p><strong>SIA Flags:</strong> These are structural design risk indicators derived from the live data. Flags such as Youth Targeting Risk, Deceptive Pattern Indicators, and Opt-Out Friction each map to specific DSA and C.A.S. compliance obligations.</p>
                      <p><strong>Assessment Narrative:</strong> The AI-generated narrative below the scores contextualises the findings. Treat it as a starting point for your assessor commentary — review it critically and override or supplement it with your professional judgment.</p>
                    </NarrativePanel>
                    <div className="flex items-center justify-between p-4 bg-emerald-900/20 border border-emerald-700/50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <CheckCircle2 className="w-5 h-5 text-emerald-500 flex-shrink-0" />
                        <p className="text-sm text-emerald-300">Assessment completed successfully</p>
                      </div>
                      <Button
                        onClick={handleExportPDF}
                        disabled={exporting}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2"
                      >
                        {exporting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                        {exporting ? "Exporting..." : "Export PDF"}
                      </Button>
                    </div>
                    <CASScoreDisplay
                      report={{
                        ...lastResult.cas_scores,
                        report_id: lastResult.report_id,
                        raw_data_id: lastResult.raw_data_id,
                        timestamp: lastResult.timestamp,
                        classification: lastResult.cas_scores.classification,
                        final_cas_score: lastResult.cas_scores.final_cas_score
                      }}
                      asmAnalysis={lastResult.asm_analysis}
                      siaResults={lastResult.sia_results}
                    />
                    {lastResult.narrative && (
                      <div className="rounded-xl border border-slate-700 bg-slate-900/40 p-5 space-y-3">
                        <div className="flex items-center gap-2">
                          <FileText className="w-4 h-4 text-amber-400" />
                          <p className="text-sm font-semibold text-slate-100">Assessment Narrative</p>
                        </div>
                        <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">{lastResult.narrative}</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Review Queue */}
                <div className="border border-slate-700 rounded-lg overflow-hidden">
                  <button
                    onClick={() => setReviewQueueExpanded(!reviewQueueExpanded)}
                    className="w-full flex items-center justify-between px-4 py-3 bg-slate-800/40 hover:bg-slate-800/60 transition-colors"
                  >
                    <p className="text-sm font-semibold flex items-center gap-2">
                      <span>📋 Review Queue</span>
                      <span className="text-xs bg-slate-700 px-2 py-1 rounded text-slate-300">Show CASSIE</span>
                    </p>
                    {reviewQueueExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                  {reviewQueueExpanded && (
                    <div className="p-4 bg-slate-900/20 border-t border-slate-700">
                      <div className="grid grid-cols-3 gap-4 text-xs font-semibold text-slate-400 mb-2 pb-2 border-b border-slate-700">
                        <span>Field Group</span>
                        <span>Selected Fields</span>
                        <span>Notes</span>
                      </div>
                      <div className="text-xs text-slate-500">No data yet. Run assessment to populate.</div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

    </div>
  );
}