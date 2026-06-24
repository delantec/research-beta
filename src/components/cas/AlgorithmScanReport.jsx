import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { Activity, ChevronDown, ChevronUp, ShieldAlert, Globe, Play, RefreshCw, ExternalLink } from "lucide-react";
import ScanFairnessPanel from "@/components/detection/ScanFairnessPanel";
import SIAFlagsPanel from "@/components/detection/SIAFlagsPanel";

const RISK_COLORS = {
  low:      "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300",
  medium:   "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
  high:     "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300",
  critical: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
};

const CATEGORY_LABELS = {
  dark_pattern: "Dark Pattern",
  attention_burden: "Attention Burden",
  algorithmic_manipulation: "Algorithmic Manipulation",
  behavioral_coercion: "Behavioral Coercion",
  intermittent_reinforcement: "Intermittent Reinforcement",
  social_pressure: "Social Pressure",
  data_dark_pattern: "Data Dark Pattern",
  other: "Other",
};

function PatternCard({ pattern }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors text-left"
      >
        <div className="flex items-center gap-3 flex-wrap">
          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${RISK_COLORS[pattern.severity]}`}>
            {pattern.severity?.toUpperCase()}
          </span>
          <span className="font-semibold text-slate-800 dark:text-slate-100 text-sm">{pattern.pattern_name}</span>
          <span className="text-xs text-slate-400 dark:text-slate-500 hidden sm:inline">
            {CATEGORY_LABELS[pattern.category] || pattern.category}
          </span>
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-slate-400 flex-shrink-0" /> : <ChevronDown className="w-4 h-4 text-slate-400 flex-shrink-0" />}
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

export default function AlgorithmScanReport({ assessment, onRefresh }) {
  const { toast } = useToast();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);

  const handleScan = async () => {
    setScanning(true);
    try {
      const res = await base44.functions.invoke("analyzeWebsiteAlgorithm", { assessmentId: assessment.id });
      if (res.data?.error) throw new Error(res.data.error);
      setReport(res.data.report);
      toast({ title: "Scan complete", description: "Report generated and saved to this assessment." });
      onRefresh?.();
    } catch (err) {
      toast({ title: "Scan failed", description: err.message, variant: "destructive" });
    } finally {
      setScanning(false);
    }
  };

  useEffect(() => {
    if (!assessment?.algorithm_detection_report) {
      setLoading(false);
      return;
    }
    try {
      const val = assessment.algorithm_detection_report;
      if (typeof val === "object") {
        setReport(val);
        setLoading(false);
      } else if (val.startsWith("http")) {
        fetch(val).then(r => r.json()).then(setReport).catch(() => setReport(null)).finally(() => setLoading(false));
        return;
      } else {
        setReport(JSON.parse(val));
        setLoading(false);
      }
    } catch {
      setReport(null);
      setLoading(false);
    }
  }, [assessment?.algorithm_detection_report]);

  if (loading) return (
    <div className="flex items-center justify-center py-16">
      <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
    </div>
  );

  const ScanLauncher = () => (
    <Card className="border-none shadow-lg">
      <CardHeader className="border-b border-slate-100 dark:border-slate-700">
        <CardTitle className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
          <Globe className="w-5 h-5 text-indigo-500" /> Website Algorithm Scan
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-5 space-y-4">
        <div className="flex items-center gap-3 p-3 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800">
          <Globe className="w-4 h-4 text-indigo-500 flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-indigo-800 dark:text-indigo-200 truncate">{assessment.system_product_name}</p>
            {assessment.primary_url ? (
              <a href={assessment.primary_url} target="_blank" rel="noreferrer"
                className="text-xs text-indigo-600 dark:text-indigo-400 flex items-center gap-1 hover:underline truncate">
                {assessment.primary_url} <ExternalLink className="w-3 h-3 flex-shrink-0" />
              </a>
            ) : (
              <p className="text-xs text-red-500">No primary URL on this assessment</p>
            )}
          </div>
        </div>

        <Button
          onClick={handleScan}
          disabled={!assessment.primary_url || scanning}
          className="gap-2 bg-indigo-600 hover:bg-indigo-700 w-full"
        >
          {scanning
            ? <><RefreshCw className="w-4 h-4 animate-spin" /> Scanning & Analyzing…</>
            : <><Play className="w-4 h-4" /> Run Website Algorithm Scan</>}
        </Button>

        {scanning && (
          <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800">
            <p className="text-sm font-semibold text-blue-800 dark:text-blue-200">Crawling website and running C.A.S. Algorithm analysis…</p>
            <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">This may take 30–90 seconds.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );

  if (!report) return <ScanLauncher />;

  return (
    <div className="space-y-5">
      {/* Re-run scan launcher */}
      <ScanLauncher />
      {/* Summary */}
      <Card className="border-none shadow-lg">
        <CardHeader className="border-b border-slate-100 dark:border-slate-700">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <CardTitle className="text-slate-800 dark:text-slate-100">Detection Report</CardTitle>
            <div className="flex items-center gap-3 flex-wrap">
              <span className={`px-3 py-1 rounded-full text-sm font-bold ${RISK_COLORS[report.risk_tier]}`}>
                {report.risk_tier?.toUpperCase()} RISK
              </span>
              {report.pages_crawled && (
                <span className="text-xs text-slate-400 dark:text-slate-500">{report.pages_crawled} pages crawled</span>
              )}
              {report.analyzed_at && (
                <span className="text-xs text-slate-400 dark:text-slate-500">
                  Scanned {new Date(report.analyzed_at).toLocaleDateString()}
                </span>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-5 space-y-4">
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-slate-500 dark:text-slate-400">Overall Risk Score</span>
              <span className="text-slate-800 dark:text-slate-100">{report.overall_risk_score ?? 0}/100</span>
            </div>
            <div className="h-2.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${(report.overall_risk_score ?? 0) >= 75 ? "bg-red-500" : (report.overall_risk_score ?? 0) >= 50 ? "bg-orange-500" : (report.overall_risk_score ?? 0) >= 25 ? "bg-yellow-500" : "bg-emerald-500"}`}
                style={{ width: `${report.overall_risk_score ?? 0}%` }}
              />
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Executive Summary</p>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{report.executive_summary}</p>
          </div>

          {report.attention_burden_assessment && (
            <div className="p-4 rounded-xl bg-orange-50 dark:bg-orange-900/20 border border-orange-100 dark:border-orange-800">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-orange-700 dark:text-orange-300 uppercase tracking-wider">Attention Burden Score</p>
                <span className="text-lg font-bold text-orange-700 dark:text-orange-300">{report.attention_burden_assessment.score}/100</span>
              </div>
              <p className="text-sm text-orange-700 dark:text-orange-400">{report.attention_burden_assessment.narrative}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Fairness grade */}
      {report.fairness_breakdown?.length > 0 && (
        <ScanFairnessPanel fairnessBreakdown={report.fairness_breakdown} fairnessGrade={report.fairness_grade} />
      )}

      {/* ASM Scoring */}
      {report.asm_scoring && (
        <Card className="border-none shadow-lg">
          <CardHeader className="border-b border-slate-100 dark:border-slate-700">
            <CardTitle className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
              <Activity className="w-5 h-5 text-indigo-500" />
              ASM Scoring
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-5">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800 text-center">
                <p className="text-2xl font-bold text-indigo-700 dark:text-indigo-300">{report.asm_scoring.synthetic_api_score ?? 0}</p>
                <p className="text-xs text-indigo-600 dark:text-indigo-400 mt-1">API Score</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 text-center">
                <p className="text-2xl font-bold text-slate-700 dark:text-slate-200">{report.asm_scoring.asm_score ?? "N/A"}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">ASM Score</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 text-center col-span-2 sm:col-span-1">
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">SIA Confirmed Flags</p>
                <p className="text-xl font-bold text-orange-600 dark:text-orange-400">{report.sia_scoring?.confirmed_flag_count ?? 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Detected patterns */}
      {report.detected_patterns?.length > 0 && (
        <Card className="border-none shadow-lg">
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
        <Card className="border-none shadow-lg">
          <CardHeader className="border-b border-slate-100 dark:border-slate-700">
            <CardTitle className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
              <ShieldAlert className="w-5 h-5 text-orange-500" />
              SIA Sociological Impact Flags
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <SIAFlagsPanel flags={report.sia_scoring.flags} syntheticApiScore={report.sia_scoring.synthetic_api_score} />
          </CardContent>
        </Card>
      )}

      {/* Recommendations */}
      {report.recommendations?.length > 0 && (
        <Card className="border-none shadow-lg">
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
                  <p className="text-xs font-bold uppercase tracking-wider mb-2 text-slate-700 dark:text-slate-300">{labels[priority]}</p>
                  <ul className="space-y-1.5">
                    {items.map((rec, idx) => (
                      <li key={idx} className="text-sm text-slate-700 dark:text-slate-300 flex gap-2">
                        <span className="text-slate-400 flex-shrink-0">•</span>
                        {rec.recommendation}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
    </div>
  );
}