import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Globe, Play, CheckCircle2, AlertTriangle, ShieldAlert,
  RefreshCw, ChevronDown, ChevronUp, ExternalLink, Activity
} from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import SIAFlagsPanel from "./SIAFlagsPanel";
import ScanFairnessPanel from "./ScanFairnessPanel";
import { getEligibleTier } from "@/lib/casRules";
import FieldSelector from "@/components/tiktok/FieldSelector";

// Platforms with native API support
const API_PLATFORMS = [
  { id: "tiktok", label: "🎵 TikTok", description: "Live TikTok Research API" }
];

// ASM behavior flags (mirrored from ASMScanPanel)
const ASM_BEHAVIOR_FLAGS = [
  { id: "ASM-B1", label: "Selective Exposure", api_threshold: 20, description: "User begins filtering content to reduce overwhelm.", problem: "Platform content velocity is causing avoidance behaviors." },
  { id: "ASM-B2", label: "Muting / Filtering", api_threshold: 40, description: "Active silencing of content streams to cope with overload.", problem: "Attention burden is high enough that users must actively defend against platform output." },
  { id: "ASM-B3", label: "Avoidance", api_threshold: 55, description: "User avoids engagement with the system entirely at intervals.", problem: "Sustained high API is triggering disengagement — system is not meeting ASM standards." },
  { id: "ASM-B4", label: "Disengagement", api_threshold: 70, description: "Significant drop in user interaction — system pressure exceeds attentional capacity.", problem: "Critical ASM failure risk. Algorithmic pressure is causing systemic disengagement." },
  { id: "ASM-B5", label: "Withdrawal / Collapse Risk", api_threshold: 85, description: "Full attentional withdrawal. Recovery is unlikely without structural redesign.", problem: "Attention collapse risk. Immediate intervention required — system does not meet CAS standards." },
];

const ASM_SEVERITY_COLORS = {
  critical: "border-red-200 bg-red-50 dark:bg-red-900/20 dark:border-red-800 text-red-800 dark:text-red-300",
  high:     "border-orange-200 bg-orange-50 dark:bg-orange-900/20 dark:border-orange-800 text-orange-800 dark:text-orange-300",
  moderate: "border-yellow-200 bg-yellow-50 dark:bg-yellow-900/20 dark:border-yellow-800 text-yellow-800 dark:text-yellow-300",
  low:      "border-slate-200 bg-slate-50 dark:bg-slate-800/20 dark:border-slate-700 text-slate-700 dark:text-slate-300",
};

function getASMSeverity(apiScore) {
  if (apiScore >= 85) return "critical";
  if (apiScore >= 70) return "high";
  if (apiScore >= 55) return "moderate";
  return "low";
}

const TIER_COLORS = {
  Platinum: "text-cyan-600 dark:text-cyan-400",
  Gold:     "text-yellow-600 dark:text-yellow-400",
  Silver:   "text-slate-500 dark:text-slate-400",
  Bronze:   "text-amber-700 dark:text-amber-500",
};

function getASMStandardFromTier(tier) {
  if (!tier) return null;
  const labels = {
    Platinum: "Platinum — Exemplary Regulation",
    Gold:     "Gold — Strong Regulation",
    Silver:   "Silver — Meets Minimum Standard",
    Bronze:   "Bronze — Partial Compliance",
  };
  return { label: labels[tier] || tier, color: TIER_COLORS[tier] || "text-slate-500 dark:text-slate-400" };
}

function getASMStandard(apiScore, asmScore) {
  if (asmScore >= 75 && apiScore < 40) return { label: "Platinum — Exemplary Regulation", color: TIER_COLORS.Platinum };
  if (asmScore >= 55 && apiScore < 65) return { label: "Gold — Strong Regulation", color: TIER_COLORS.Gold };
  if (asmScore >= 35) return { label: "Silver — Meets Minimum Standard", color: TIER_COLORS.Silver };
  return { label: "Does Not Meet Standard", color: "text-red-600 dark:text-red-400" };
}

function ASMResultsSection({ asmScoring, certificationTier }) {
  if (!asmScoring) return null;
  const apiScore = asmScoring.synthetic_api_score ?? 0;
  const asmScore = asmScoring.asm_score ?? 0;
  const behaviors = asmScoring.triggered_behaviors ?? [];
  const triggeredFlags = ASM_BEHAVIOR_FLAGS.filter(f => apiScore >= f.api_threshold);
  // Use the assessment's actual certification tier if available, else fall back to computed
  const standard = certificationTier
    ? getASMStandardFromTier(certificationTier)
    : getASMStandard(apiScore, asmScore);

  return (
    <Card className="border-none shadow-xl">
      <CardHeader className="border-b border-slate-100 dark:border-slate-700">
        <CardTitle className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
          <Activity className="w-5 h-5 text-indigo-500" />
          ASM Scoring — Attention Safeguard Models
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-5 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800 text-center">
            <p className="text-2xl font-bold text-indigo-700 dark:text-indigo-300">{apiScore}</p>
            <p className="text-xs text-indigo-600 dark:text-indigo-400 mt-1">API Score</p>
            <p className="text-xs text-slate-400 dark:text-slate-500">(Attention Pressure Index)</p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 text-center">
            <p className="text-2xl font-bold text-slate-700 dark:text-slate-200">{asmScore || "N/A"}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">ASM Regulation Score</p>
            <p className="text-xs text-slate-400 dark:text-slate-500">(higher = better)</p>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 text-center col-span-2 sm:col-span-1">
            <p className={`text-sm font-bold mt-1 ${standard.color}`}>{standard.label}</p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">CAS Standard</p>
          </div>
        </div>

        <div>
          <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
            <span>Attention Pressure (API)</span>
            <span>{apiScore}/100</span>
          </div>
          <div className="h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${apiScore >= 85 ? "bg-red-500" : apiScore >= 70 ? "bg-orange-500" : apiScore >= 55 ? "bg-yellow-500" : apiScore >= 40 ? "bg-blue-400" : "bg-emerald-500"}`}
              style={{ width: `${apiScore}%` }}
            />
          </div>
        </div>

        {triggeredFlags.length > 0 ? (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
              ASM Behavior Flags — {triggeredFlags.length} Triggered
            </p>
            {triggeredFlags.map(flag => {
              const severity = getASMSeverity(apiScore);
              return (
                <div key={flag.id} className={`p-3 rounded-xl border ${ASM_SEVERITY_COLORS[severity]}`}>
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                    <span className="font-semibold text-sm">{flag.label}</span>
                    <span className="font-mono text-xs opacity-60">{flag.id}</span>
                    <span className="text-xs opacity-70 ml-auto">API ≥ {flag.api_threshold}</span>
                  </div>
                  <p className="text-xs opacity-80">{flag.description}</p>
                  <p className="text-xs font-semibold mt-1">⚠ {flag.problem}</p>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
            <p className="text-sm text-emerald-700 dark:text-emerald-300">No ASM behavior flags triggered — API score of {apiScore} is below all thresholds.</p>
          </div>
        )}

        {behaviors.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {behaviors.map(b => (
              <span key={b} className="px-3 py-1 rounded-full text-xs font-semibold bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300 capitalize">
                {b.replace(/_/g, " ")}
              </span>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

const RISK_COLORS = {
  low:      "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300",
  medium:   "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
  high:     "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300",
  critical: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
};

const CATEGORY_LABELS = {
  dark_pattern:              "Dark Pattern",
  attention_burden:          "Attention Burden",
  algorithmic_manipulation:  "Algorithmic Manipulation",
  behavioral_coercion:       "Behavioral Coercion",
  intermittent_reinforcement:"Intermittent Reinforcement",
  social_pressure:           "Social Pressure",
  data_dark_pattern:         "Data Dark Pattern",
  other:                     "Other",
};

function PatternCard({ pattern }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors text-left"
      >
        <div className="flex items-center gap-3">
          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${RISK_COLORS[pattern.severity]}`}>
            {pattern.severity.toUpperCase()}
          </span>
          <span className="font-semibold text-slate-800 dark:text-slate-100 text-sm">{pattern.pattern_name}</span>
          <span className="text-xs text-slate-400 dark:text-slate-500 hidden sm:inline">
            {CATEGORY_LABELS[pattern.category] || pattern.category}
          </span>
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
      </button>
      {open && (
        <div className="px-4 pb-4 pt-1 space-y-2 bg-slate-50/50 dark:bg-slate-800/20 border-t border-slate-200 dark:border-slate-700">
          <p className="text-sm text-slate-700 dark:text-slate-300">{pattern.description}</p>
          {pattern.evidence && (
            <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg">
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-300 mb-1">Evidence</p>
              <p className="text-xs text-amber-700 dark:text-amber-400">{pattern.evidence}</p>
            </div>
          )}
          {pattern.affected_pages != null && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Affected pages: <span className="font-semibold">{pattern.affected_pages}</span>
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function RiskMeter({ score }) {
  const color = score >= 75 ? "bg-red-500" : score >= 50 ? "bg-orange-500" : score >= 25 ? "bg-yellow-500" : "bg-emerald-500";
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs font-semibold">
        <span className="text-slate-500 dark:text-slate-400">Risk Score</span>
        <span className="text-slate-800 dark:text-slate-100">{score}/100</span>
      </div>
      <div className="h-2.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${score}%` }} />
      </div>
    </div>
  );
}

const LS_KEY = "cas_scan_report";

export default function WebsiteScanPanel() {
  const { toast } = useToast();
  const [selectedAssessmentId, setSelectedAssessmentId] = useState(() => localStorage.getItem(`${LS_KEY}_id`) || "");
  const [scanning, setScanning] = useState(false);
  const [saved, setSaved] = useState(false);
  const [scanType, setScanType] = useState("website"); // "website" | "tiktok"
  const [selectedFields, setSelectedFields] = useState([
    "like_count", "comment_count", "share_count", "view_count",
    "total_session_duration", "items_served_per_minute",
    "notification_frequency_per_day", "engagement_rate_per_item"
  ]);

  // Restore report from localStorage on mount
  const [report, setReport] = useState(() => {
    try {
      const stored = localStorage.getItem(LS_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch { return null; }
  });

  const persistReport = (r, id) => {
    setReport(r);
    if (r) {
      try { localStorage.setItem(LS_KEY, JSON.stringify(r)); localStorage.setItem(`${LS_KEY}_id`, id); } catch {}
    } else {
      localStorage.removeItem(LS_KEY); localStorage.removeItem(`${LS_KEY}_id`);
    }
  };

  const { data: assessments = [] } = useQuery({
    queryKey: ["assessments-for-scan"],
    queryFn: () => base44.entities.Assessment.list("-created_date", 100),
  });

  const selectedAssessment = assessments.find(a => a.id === selectedAssessmentId);

  // Fetch scores for the selected assessment to determine its certification tier
  const { data: assessmentScores = [] } = useQuery({
    queryKey: ["scores-for-scan", selectedAssessmentId],
    queryFn: () => base44.entities.Score.filter({ assessment_id: selectedAssessmentId }),
    enabled: !!selectedAssessmentId,
  });

  const certificationTier = (() => {
    if (!assessmentScores.length) return null;
    const aeaScore = assessmentScores.find(s => s.form_type === "AEA");
    const aisScore = assessmentScores.find(s => s.form_type === "AIS");
    const spiScore = assessmentScores.find(s => s.form_type === "SPI");
    const aeaTotal = aeaScore?.total ?? null;
    const aisTotal = aisScore?.total ?? null;
    const spiTotal = spiScore?.total ?? null;
    return getEligibleTier(aeaTotal, aisTotal, spiTotal);
  })();

  // Load existing report if assessment already has one
  const handleClearReport = () => {
    persistReport(null, selectedAssessmentId);
    setSaved(false);
  };

  const handleAssessmentChange = async (id) => {
    setSelectedAssessmentId(id);
    persistReport(null, id);
    setSaved(false);
    const a = assessments.find(x => x.id === id);
    if (!a?.algorithm_detection_report) return;
    try {
      const val = a.algorithm_detection_report;
      let data;
      if (val.startsWith('http')) {
        const res = await fetch(val);
        data = await res.json();
      } else {
        data = JSON.parse(val);
      }
      persistReport(data, id);
      setSaved(true);
    } catch { /* ignore */ }
  };

  const handleScan = async () => {
    if (!selectedAssessmentId) return;
    setScanning(true);
    setReport(null);
    setSaved(false);
    try {
      if (scanType === "tiktok") {
        const res = await base44.functions.invoke("runCAS_API_Assessment", { selectedFields, assessmentId: selectedAssessmentId });
        if (res.data?.error) throw new Error(res.data.error);
        // Normalise TikTok result into same report shape the panel expects
        const tikResult = res.data;
        const casScore = tikResult.cas_scores?.final_cas_score ?? 0;
        const apiScore = tikResult.asm_analysis?.api ?? 0;
        // overall_risk_score uses the ASM API score (already 0-100), not CAS×10
        const overallRisk = apiScore > 0 ? Math.round(apiScore) : Math.round((casScore / 10) * 100);
        const syntheticReport = {
          executive_summary: tikResult.narrative || "TikTok API assessment complete.",
          overall_risk_score: overallRisk,
          risk_tier: overallRisk >= 75 ? "critical" : overallRisk >= 50 ? "high" : overallRisk >= 25 ? "medium" : "low",
          detected_patterns: tikResult.sia_results?.flag_scores
            ? Object.entries(tikResult.sia_results.flag_scores).map(([id, score]) => ({
                pattern_name: id,
                severity: score >= 70 ? "critical" : score >= 50 ? "high" : score >= 40 ? "medium" : "low",
                category: "algorithmic_manipulation",
                description: `SIA flag ${id} — score ${score}/100`,
                evidence: `Derived from TikTok API data. Confirmed threshold ≥ 40.`,
              }))
            : [],
          asm_scoring: tikResult.asm_analysis ? {
            synthetic_api_score: tikResult.asm_analysis.api ?? 0,
            asm_score: tikResult.asm_analysis.asm_score ?? 0,
            triggered_behaviors: tikResult.asm_analysis.behaviors ?? [],
          } : null,
          sia_scoring: tikResult.sia_results ? {
            flags: Object.entries(tikResult.sia_results.flag_scores || {}).map(([id, score]) => ({
              flag_id: id,
              score,
              confirmed: score >= 40,
              label: id,
            })),
            synthetic_api_score: tikResult.asm_analysis?.api ?? 0,
            algorithm_flags_created: tikResult.sia_results.confirmed_count ?? 0,
          } : null,
          fairness_breakdown: [],
          recommendations: [],
          _tiktok_raw: tikResult,
        };
        persistReport(syntheticReport, selectedAssessmentId);
        setSaved(tikResult.saved_to_assessment ?? false);
        toast({ title: "TikTok scan complete", description: "Results scored and saved to the assessment." });
      } else {
        const res = await base44.functions.invoke("analyzeWebsiteAlgorithm", { assessmentId: selectedAssessmentId });
        if (res.data?.error) throw new Error(res.data.error);
        persistReport(res.data.report, selectedAssessmentId);
        setSaved(true);
        toast({ title: "Scan complete", description: "Report generated and saved to the assessment." });
      }
    } catch (err) {
      toast({ title: "Scan failed", description: err.message, variant: "destructive" });
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Assessment Selector + Scan */}
      <Card className="border-none shadow-xl">
        <CardHeader className="border-b border-slate-100 dark:border-slate-700">
          <CardTitle className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
            <Globe className="w-5 h-5 text-indigo-500" />
            Website Algorithm Scan
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-5 space-y-4">
          {/* Scan Type Selector */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Scan Type</label>
            <div className="flex gap-2">
              <button
                onClick={() => setScanType("website")}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-colors ${
                  scanType === "website"
                    ? "bg-indigo-600 border-indigo-500 text-white"
                    : "bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-indigo-300"
                }`}
              >
                <Globe className="w-4 h-4" /> Website Crawl
              </button>
              <button
                onClick={() => setScanType("tiktok")}
                className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-colors ${
                  scanType === "tiktok"
                    ? "bg-indigo-600 border-indigo-500 text-white"
                    : "bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-indigo-300"
                }`}
              >
                TikTok API
              </button>
            </div>
          </div>

          {/* Assessment picker — shown for both scan types */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Select Assessment</label>
            <Select value={selectedAssessmentId} onValueChange={handleAssessmentChange}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Choose an assessment…" />
              </SelectTrigger>
              <SelectContent>
                {assessments.map(a => (
                  <SelectItem key={a.id} value={a.id}>
                    <span className="font-medium">{a.organization_name}</span>
                    <span className="text-slate-400 ml-2 text-xs">{a.primary_url}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedAssessment && (
            <div className="flex items-center gap-3 p-3 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800">
              <Globe className="w-4 h-4 text-indigo-500 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-indigo-800 dark:text-indigo-200 truncate">{selectedAssessment.organization_name}</p>
                <a href={selectedAssessment.primary_url} target="_blank" rel="noreferrer"
                  className="text-xs text-indigo-600 dark:text-indigo-400 flex items-center gap-1 hover:underline">
                  {selectedAssessment.primary_url}
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              {saved && (
                <span className="flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Saved
                </span>
              )}
            </div>
          )}

          {/* TikTok API field selector — only shown when TikTok scan type is active */}
          {scanType === "tiktok" && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-cyan-50 dark:bg-cyan-900/20 border border-cyan-200 dark:border-cyan-800">
                <p className="text-xs font-semibold text-cyan-700 dark:text-cyan-300">TikTok Research API — Field Selection</p>
                <p className="text-xs text-cyan-600 dark:text-cyan-400 mt-0.5">
                  Select which data fields to pull from the live TikTok API for CAS scoring. Results are scored using the same AEA/AIS/SPI framework and saved to the selected assessment.
                </p>
              </div>
              <div className="max-h-96 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-xl p-4">
                <FieldSelector selectedFields={selectedFields} onChange={setSelectedFields} />
              </div>
            </div>
          )}

          <Button
            onClick={handleScan}
            disabled={!selectedAssessmentId || (scanType === "tiktok" && selectedFields.length === 0) || scanning}
            className="gap-2 bg-indigo-600 hover:bg-indigo-700 w-full"
          >
            {scanning
              ? <><RefreshCw className="w-4 h-4 animate-spin" /> {scanType === "tiktok" ? "Fetching TikTok Data…" : "Scanning & Analyzing…"}</>
              : <><Play className="w-4 h-4" /> {scanType === "tiktok" ? "Run TikTok API Assessment" : "Run Algorithm Scan"}</>
            }
          </Button>

          {scanning && (
            <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800">
              <p className="text-sm font-semibold text-blue-800 dark:text-blue-200">
                {scanType === "tiktok" ? "Fetching live TikTok API data and running CAS scoring…" : "Crawling website and running AI analysis…"}
              </p>
              <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">This may take 30–90 seconds.</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Report Results */}
      {report && (
        <div className="space-y-5">
          {/* Summary card */}
          <Card className="border-none shadow-xl">
            <CardHeader className="border-b border-slate-100 dark:border-slate-700">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <CardTitle className="text-slate-800 dark:text-slate-100">Detection Report</CardTitle>
                <div className="flex items-center gap-3">
                  <span className={`px-3 py-1 rounded-full text-sm font-bold ${RISK_COLORS[report.risk_tier]}`}>
                    {report.risk_tier?.toUpperCase()} RISK
                  </span>
                  {report.pages_crawled && (
                    <span className="text-xs text-slate-400 dark:text-slate-500">
                      {report.pages_crawled} pages crawled
                    </span>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-5 space-y-5">
              <RiskMeter score={report.overall_risk_score ?? 0} />

              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Executive Summary</p>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{report.executive_summary}</p>
              </div>

              {report.attention_burden_assessment && (
                <div className="p-4 rounded-xl bg-orange-50 dark:bg-orange-900/20 border border-orange-100 dark:border-orange-800">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-semibold text-orange-700 dark:text-orange-300 uppercase tracking-wider">
                      Attention Burden Score
                    </p>
                    <span className="text-lg font-bold text-orange-700 dark:text-orange-300">
                      {report.attention_burden_assessment.score}/100
                    </span>
                  </div>
                  <p className="text-sm text-orange-700 dark:text-orange-400">
                    {report.attention_burden_assessment.narrative}
                  </p>
                  {report.attention_burden_assessment.primary_contributors?.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-3">
                      {report.attention_burden_assessment.primary_contributors.map((c, i) => (
                        <span key={i} className="px-2 py-0.5 text-xs bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300 rounded-full">
                          {c}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Detected patterns */}
          {report.detected_patterns?.length > 0 && (
            <Card className="border-none shadow-xl">
              <CardHeader className="border-b border-slate-100 dark:border-slate-700">
                <CardTitle className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
                  <ShieldAlert className="w-5 h-5 text-red-500" />
                  Detected Patterns ({report.detected_patterns.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4 space-y-3">
                {report.detected_patterns.map((pattern, i) => (
                  <PatternCard key={i} pattern={pattern} />
                ))}
              </CardContent>
            </Card>
          )}

          {/* SIA Flags */}
          {report.sia_scoring?.flags?.length > 0 && (
            <Card className="border-none shadow-xl">
              <CardHeader className="border-b border-slate-100 dark:border-slate-700">
                <CardTitle className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
                  <ShieldAlert className="w-5 h-5 text-orange-500" />
                  SIA Sociological Impact Flags
                </CardTitle>
                {report.sia_scoring.algorithm_flags_created > 0 && (
                  <p className="text-xs text-orange-600 dark:text-orange-400 font-semibold mt-1">
                    {report.sia_scoring.algorithm_flags_created} confirmed flag{report.sia_scoring.algorithm_flags_created !== 1 ? "s" : ""} added to Algorithm Detection queue for review
                  </p>
                )}
              </CardHeader>
              <CardContent className="pt-4">
                <SIAFlagsPanel
                  flags={report.sia_scoring.flags}
                  syntheticApiScore={report.sia_scoring.synthetic_api_score}
                />
              </CardContent>
            </Card>
          )}

          {/* ASM Scoring — shown together with SIA */}
          <ASMResultsSection asmScoring={report.asm_scoring} certificationTier={certificationTier} />

          {/* Fairness breakdown */}
          {report.fairness_breakdown?.length > 0 && (
            <ScanFairnessPanel fairnessBreakdown={report.fairness_breakdown} />
          )}

          {/* Structural signals */}
          {report.structural_signals && (
            <Card className="border-none shadow-xl">
              <CardHeader className="border-b border-slate-100 dark:border-slate-700">
                <CardTitle className="text-slate-800 dark:text-slate-100 text-base">
                  Automated Structural Signals
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {Object.entries(report.structural_signals).map(([key, val]) => (
                    <div
                      key={key}
                      className={`flex items-center justify-between p-3 rounded-lg border ${
                        val.detected
                          ? "border-red-200 bg-red-50 dark:bg-red-900/20 dark:border-red-800"
                          : "border-slate-200 bg-slate-50 dark:bg-slate-800/20 dark:border-slate-700"
                      }`}
                    >
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-300 capitalize">
                        {key.replace(/has_/g, "").replace(/_/g, " ")}
                      </span>
                      <div className="flex items-center gap-2">
                        {val.detected ? (
                          <AlertTriangle className="w-3.5 h-3.5 text-red-500" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                        )}
                        {val.detected && (
                          <span className="text-xs text-red-600 dark:text-red-400 font-semibold">
                            {val.pages_affected} pages
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Recommendations */}
          {report.recommendations?.length > 0 && (
            <Card className="border-none shadow-xl">
              <CardHeader className="border-b border-slate-100 dark:border-slate-700">
                <CardTitle className="text-slate-800 dark:text-slate-100 text-base">Recommendations</CardTitle>
              </CardHeader>
              <CardContent className="pt-4 space-y-3">
                {["immediate", "short_term", "long_term"].map(priority => {
                  const items = report.recommendations.filter(r => r.priority === priority);
                  if (!items.length) return null;
                  const colors = {
                    immediate: "bg-red-50 border-red-200 dark:bg-red-900/20 dark:border-red-800",
                    short_term: "bg-yellow-50 border-yellow-200 dark:bg-yellow-900/20 dark:border-yellow-800",
                    long_term: "bg-blue-50 border-blue-200 dark:bg-blue-900/20 dark:border-blue-800",
                  };
                  const labels = { immediate: "Immediate", short_term: "Short-Term", long_term: "Long-Term" };
                  return (
                    <div key={priority} className={`p-4 rounded-xl border ${colors[priority]}`}>
                      <p className="text-xs font-bold uppercase tracking-wider mb-2 text-slate-700 dark:text-slate-300">
                        {labels[priority]}
                      </p>
                      <ul className="space-y-1.5">
                        {items.map((r, i) => (
                          <li key={i} className="text-sm text-slate-700 dark:text-slate-300 flex gap-2">
                            <span className="text-slate-400 flex-shrink-0">•</span>
                            {r.recommendation}
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}

          {saved && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                  Report saved — will be included in all exports for this assessment.
                </p>
              </div>
              <button
                onClick={handleClearReport}
                className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
              >
                Clear
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}