import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Globe, Play, Save, CheckCircle2, AlertTriangle, ShieldAlert,
  RefreshCw, ChevronDown, ChevronUp, ExternalLink
} from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import SIAFlagsPanel from "./SIAFlagsPanel";
import ScanFairnessPanel from "./ScanFairnessPanel";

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

export default function WebsiteScanPanel() {
  const { toast } = useToast();
  const [selectedAssessmentId, setSelectedAssessmentId] = useState("");
  const [scanning, setScanning] = useState(false);
  const [report, setReport] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const { data: assessments = [] } = useQuery({
    queryKey: ["assessments-for-scan"],
    queryFn: () => base44.entities.Assessment.list("-created_date", 100),
  });

  const selectedAssessment = assessments.find(a => a.id === selectedAssessmentId);

  // Load existing report if assessment already has one
  const handleAssessmentChange = (id) => {
    setSelectedAssessmentId(id);
    setReport(null);
    setSaved(false);
    const a = assessments.find(x => x.id === id);
    if (a?.algorithm_detection_report) {
      try {
        setReport(JSON.parse(a.algorithm_detection_report));
        setSaved(true);
      } catch { /* ignore */ }
    }
  };

  const handleScan = async () => {
    if (!selectedAssessmentId) return;
    setScanning(true);
    setReport(null);
    setSaved(false);
    try {
      const res = await base44.functions.invoke("analyzeWebsiteAlgorithm", { assessmentId: selectedAssessmentId });
      if (res.data?.error) throw new Error(res.data.error);
      setReport(res.data.report);
      toast({ title: "Scan complete", description: "Algorithm detection report is ready to review and save." });
    } catch (err) {
      toast({ title: "Scan failed", description: err.message, variant: "destructive" });
    } finally {
      setScanning(false);
    }
  };

  const handleSave = async () => {
    if (!report || !selectedAssessmentId) return;
    setSaving(true);
    try {
      await base44.entities.Assessment.update(selectedAssessmentId, {
        algorithm_detection_report: JSON.stringify(report),
      });
      setSaved(true);
      toast({ title: "Report saved", description: "Algorithm detection report has been attached to the assessment." });
    } catch (err) {
      toast({ title: "Save failed", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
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
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              Select Assessment
            </label>
            <Select value={selectedAssessmentId} onValueChange={handleAssessmentChange}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Choose an assessment to scan…" />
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
                <p className="text-sm font-semibold text-indigo-800 dark:text-indigo-200 truncate">
                  {selectedAssessment.organization_name}
                </p>
                <a
                  href={selectedAssessment.primary_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-indigo-600 dark:text-indigo-400 flex items-center gap-1 hover:underline"
                >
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

          <div className="flex gap-3">
            <Button
              onClick={handleScan}
              disabled={!selectedAssessmentId || scanning}
              className="gap-2 bg-indigo-600 hover:bg-indigo-700 flex-1"
            >
              {scanning
                ? <><RefreshCw className="w-4 h-4 animate-spin" /> Scanning & Analyzing…</>
                : <><Play className="w-4 h-4" /> Run Algorithm Scan</>
              }
            </Button>
            {report && !saved && (
              <Button
                onClick={handleSave}
                disabled={saving}
                variant="outline"
                className="gap-2 border-emerald-500 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20"
              >
                {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save to Assessment
              </Button>
            )}
          </div>

          {scanning && (
            <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800">
              <p className="text-sm font-semibold text-blue-800 dark:text-blue-200">
                Crawling website and running AI analysis…
              </p>
              <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                This may take 30–90 seconds depending on site size.
              </p>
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

          {/* Save button at bottom too */}
          {!saved && (
            <Button
              onClick={handleSave}
              disabled={saving}
              className="w-full gap-2 bg-emerald-600 hover:bg-emerald-700"
            >
              {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save Report to Assessment
            </Button>
          )}
          {saved && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                Report saved — will be included in all exports for this assessment.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}