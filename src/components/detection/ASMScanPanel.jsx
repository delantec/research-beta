/**
 * ASMScanPanel — displays ASM scoring model results for a website scan.
 * Mirrors SIAFlagsPanel structure. Shows only confirmed/high-score flags.
 */
import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Activity, AlertTriangle, CheckCircle2 } from "lucide-react";

// ASM behaviors derived from API threshold — matches casASM.js logic
const ASM_BEHAVIOR_FLAGS = [
  { id: "ASM-B1", label: "Selective Exposure", api_threshold: 20, description: "User begins filtering content to reduce overwhelm. Indicates early pressure signal.", problem: "Platform content velocity or algorithmic amplification is causing avoidance behaviors." },
  { id: "ASM-B2", label: "Muting / Filtering", api_threshold: 40, description: "Active silencing of content streams to cope with overload.", problem: "Attention burden is high enough that users must actively defend against platform output." },
  { id: "ASM-B3", label: "Avoidance", api_threshold: 55, description: "User avoids engagement with the system entirely at intervals.", problem: "Sustained high API is triggering disengagement — system is not meeting ASM standards." },
  { id: "ASM-B4", label: "Disengagement", api_threshold: 70, description: "Significant drop in user interaction — system pressure exceeds attentional capacity.", problem: "Critical ASM failure risk. Algorithmic pressure is causing systemic disengagement." },
  { id: "ASM-B5", label: "Withdrawal / Collapse Risk", api_threshold: 85, description: "Full attentional withdrawal. Recovery is unlikely without structural redesign.", problem: "Attention collapse risk. Immediate intervention required — system does not meet CAS standards." },
];

const SEVERITY_COLORS = {
  critical: "border-red-200 bg-red-50 dark:bg-red-900/20 dark:border-red-800 text-red-800 dark:text-red-300",
  high:     "border-orange-200 bg-orange-50 dark:bg-orange-900/20 dark:border-orange-800 text-orange-800 dark:text-orange-300",
  moderate: "border-yellow-200 bg-yellow-50 dark:bg-yellow-900/20 dark:border-yellow-800 text-yellow-800 dark:text-yellow-300",
  low:      "border-slate-200 bg-slate-50 dark:bg-slate-800/20 dark:border-slate-700 text-slate-700 dark:text-slate-300",
};

function getASMSeverity(apiScore) {
  if (apiScore >= 85) return "critical";
  if (apiScore >= 70) return "high";
  if (apiScore >= 55) return "moderate";
  if (apiScore >= 40) return "low";
  return null; // below threshold — not triggered
}

function getASMStandard(apiScore, asmScore) {
  if (asmScore >= 75 && apiScore < 40) return { label: "Platinum — Exemplary Regulation", color: "text-cyan-600 dark:text-cyan-400" };
  if (asmScore >= 55 && apiScore < 65) return { label: "Gold — Strong Regulation", color: "text-yellow-600 dark:text-yellow-400" };
  if (asmScore >= 35) return { label: "Silver — Meets Minimum Standard", color: "text-slate-500 dark:text-slate-400" };
  return { label: "Does Not Meet Standard", color: "text-red-600 dark:text-red-400" };
}

export default function ASMScanPanel() {
  const [selectedId, setSelectedId] = useState("");

  const { data: assessments = [] } = useQuery({
    queryKey: ["assessments-for-asm"],
    queryFn: () => base44.entities.Assessment.list("-created_date", 100),
  });

  const selected = assessments.find(a => a.id === selectedId);

  // Load report from URL or raw JSON
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleSelect = async (id) => {
    setSelectedId(id);
    setReport(null);
    const a = assessments.find(x => x.id === id);
    if (!a?.algorithm_detection_report) return;
    setLoading(true);
    try {
      const val = a.algorithm_detection_report;
      let data;
      if (val.startsWith("http")) {
        const res = await fetch(val);
        data = await res.json();
      } else {
        data = JSON.parse(val);
      }
      setReport(data);
    } catch { /* ignore */ } finally {
      setLoading(false);
    }
  };

  // Derive ASM metrics from report
  const asmData = report?.asm_scoring;
  const apiScore = asmData?.synthetic_api_score ?? report?.sia_scoring?.synthetic_api_score ?? 0;
  const asmScore = asmData?.asm_score ?? 0;
  const behaviors = asmData?.triggered_behaviors ?? [];

  // Only show flags that are triggered (api crosses threshold)
  const triggeredFlags = ASM_BEHAVIOR_FLAGS.filter(f => apiScore >= f.api_threshold);
  const standard = getASMStandard(apiScore, asmScore);

  return (
    <div className="space-y-5">
      {/* Assessment selector */}
      <Card className="border-none shadow-xl">
        <CardHeader className="border-b border-slate-100 dark:border-slate-700">
          <CardTitle className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
            <Activity className="w-5 h-5 text-indigo-500" />
            ASM Scoring — Attentional Self-Management Analysis
          </CardTitle>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Select an assessment that has been scanned to view its ASM behavior flags and attentional regulation score.
          </p>
        </CardHeader>
        <CardContent className="pt-5">
          <Select value={selectedId} onValueChange={handleSelect}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Choose a scanned assessment…" />
            </SelectTrigger>
            <SelectContent>
              {assessments.filter(a => a.algorithm_detection_report).map(a => (
                <SelectItem key={a.id} value={a.id}>
                  <span className="font-medium">{a.organization_name}</span>
                  <span className="text-slate-400 ml-2 text-xs">{a.primary_url}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {selected && !selected.algorithm_detection_report && (
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-2">This assessment has not been scanned yet. Run a Website Scan first.</p>
          )}
          {loading && <p className="text-xs text-indigo-500 mt-2">Loading report…</p>}
        </CardContent>
      </Card>

      {/* ASM Results */}
      {report && !loading && (
        <>
          {/* Score summary */}
          <Card className="border-none shadow-xl">
            <CardHeader className="border-b border-slate-100 dark:border-slate-700">
              <CardTitle className="text-slate-800 dark:text-slate-100">ASM Score Summary</CardTitle>
            </CardHeader>
            <CardContent className="pt-5 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800 text-center">
                  <p className="text-2xl font-bold text-indigo-700 dark:text-indigo-300">{apiScore}</p>
                  <p className="text-xs text-indigo-600 dark:text-indigo-400 mt-1">Synthetic API Score</p>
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

              {/* API pressure bar */}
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
            </CardContent>
          </Card>

          {/* Triggered behavior flags — only show if triggered */}
          {triggeredFlags.length > 0 ? (
            <Card className="border-none shadow-xl">
              <CardHeader className="border-b border-slate-100 dark:border-slate-700">
                <CardTitle className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
                  <AlertTriangle className="w-5 h-5 text-orange-500" />
                  ASM Behavior Flags ({triggeredFlags.length} triggered)
                </CardTitle>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  These behaviors are triggered based on the website's synthetic API score of {apiScore}/100. Higher API = more severe regulation failure.
                </p>
              </CardHeader>
              <CardContent className="pt-4 space-y-3">
                {triggeredFlags.map(flag => {
                  const severity = getASMSeverity(apiScore >= flag.api_threshold ? apiScore : 0);
                  return (
                    <div key={flag.id} className={`p-4 rounded-xl border ${SEVERITY_COLORS[severity]}`}>
                      <div className="flex items-center justify-between mb-1 flex-wrap gap-2">
                        <div className="flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                          <span className="font-semibold text-sm">{flag.label}</span>
                          <span className="font-mono text-xs opacity-60">{flag.id}</span>
                        </div>
                        <span className="text-xs font-semibold uppercase tracking-wide opacity-80">
                          {severity} · API ≥ {flag.api_threshold}
                        </span>
                      </div>
                      <p className="text-xs mb-1 opacity-80">{flag.description}</p>
                      <p className="text-xs font-semibold">⚠ Problem: {flag.problem}</p>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          ) : (
            <Card className="border-none shadow-xl">
              <CardContent className="pt-8 pb-8 text-center">
                <CheckCircle2 className="w-10 h-10 mx-auto mb-2 text-emerald-400" />
                <p className="font-semibold text-slate-700 dark:text-slate-300">No ASM behavior flags triggered</p>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">API score of {apiScore} is below all behavior thresholds — system demonstrates adequate attentional regulation.</p>
              </CardContent>
            </Card>
          )}

          {/* Behaviors from report if available */}
          {behaviors.length > 0 && (
            <Card className="border-none shadow-xl">
              <CardHeader className="border-b border-slate-100 dark:border-slate-700">
                <CardTitle className="text-sm text-slate-800 dark:text-slate-100">Detected Adaptive Behaviors</CardTitle>
              </CardHeader>
              <CardContent className="pt-4 flex flex-wrap gap-2">
                {behaviors.map(b => (
                  <span key={b} className="px-3 py-1 rounded-full text-xs font-semibold bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300 capitalize">
                    {b.replace(/_/g, " ")}
                  </span>
                ))}
              </CardContent>
            </Card>
          )}
        </>
      )}

      {selectedId && !report && !loading && (
        <div className="p-6 text-center text-slate-400 dark:text-slate-500 text-sm">
          No scan report found for this assessment. Run a Website Scan first.
        </div>
      )}
    </div>
  );
}