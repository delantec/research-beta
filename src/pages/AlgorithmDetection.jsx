import React, { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
  ShieldAlert, Play, RefreshCw, CheckCircle2, Clock,
  AlertTriangle, XCircle, ChevronRight, Lock, Scale, FileText, Globe
} from "lucide-react";

import { useAuth } from "@/lib/AuthContext";
import NarrativePanel from "@/components/shared/NarrativePanel";
import FlagRiskBadge from "../components/detection/FlagRiskBadge";
import FlagReviewModal from "../components/detection/FlagReviewModal";
import FairnessPanel from "../components/detection/FairnessPanel";
import ScanFairnessPanel from "../components/detection/ScanFairnessPanel";
import WebsiteScanPanel from "../components/detection/WebsiteScanPanel";

const FLAG_TYPE_LABELS = {
  velocity_burst: "Velocity Burst",
  temporal_regularity: "Temporal Regularity",
  repetition_pattern: "Repetition Pattern",
  cross_entity_similarity: "Cross-Entity Similarity",
  input_entropy: "Input Entropy",
  decision_consistency: "Decision Consistency",
  policy_violation: "Policy Violation",
  disallowed_automation: "Disallowed Automation",
};

const STATUS_CONFIG = {
  pending:      { label: "Pending",    icon: Clock,         classes: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300" },
  confirmed:    { label: "Confirmed",  icon: AlertTriangle, classes: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300" },
  dismissed:    { label: "Dismissed",  icon: XCircle,       classes: "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300" },
};

const RULEBOOK = [
  { id: "R01", name: "Velocity Burst", threshold: "≥10 actions in 60 seconds", score: "50–100", confidence: "85%", source: "Internal" },
  { id: "R02", name: "Temporal Regularity", threshold: "Inter-action stddev < 1.5s", score: "70–100", confidence: "78%", source: "Internal" },
  { id: "R03", name: "Repetition Pattern", threshold: "Same action ≥5 times", score: "40–100", confidence: "72%", source: "Internal" },
  { id: "R04", name: "Cross-Entity Similarity", threshold: "≥5 entities in 2-minute window", score: "45–100", confidence: "68%", source: "Internal" },
  { id: "R06", name: "Decision Consistency", threshold: "Identical score totals on ≥3 assessments", score: "65", confidence: "75%", source: "Internal" },
  // SIA-based website scan rules
  { id: "AIO-A1", name: "Developmental Pressure & Social Urgency", threshold: "Urgency language + social visibility on adolescent-facing systems", score: "12–100", confidence: "SIA Model", source: "SIA" },
  { id: "AIO-A2", name: "Executive Function & Time-Autonomy Assumption", threshold: "Strict deadlines, no recovery, no adult mediation", score: "12–100", confidence: "SIA Model", source: "SIA" },
  { id: "AIO-O1", name: "Memory Load & Interface Density", threshold: "Dense UI, multi-step workflows, recall-dependent tasks", score: "12–100", confidence: "SIA Model", source: "SIA" },
  { id: "AIO-O2", name: "Speed Norm & Reaction Time Bias", threshold: "Timeouts, fast confirmations on older-adult-facing systems", score: "12–100", confidence: "SIA Model", source: "SIA" },
  { id: "AIO-Y1", name: "Always-On Availability Norm", threshold: "After-hours alerts, continuous availability expectation", score: "12–100", confidence: "SIA Model", source: "SIA" },
  { id: "DD-1A", name: "Digital-Only Access Requirement", threshold: "Internet required, no offline option", score: "10–100", confidence: "SIA Model", source: "SIA" },
  { id: "DD-1B", name: "High-Bandwidth Dependency", threshold: "Video/real-time systems without low-bandwidth mode", score: "10–100", confidence: "SIA Model", source: "SIA" },
  { id: "DD-1C", name: "Device Exclusivity", threshold: "Requires specific device type, inaccessible on alternatives", score: "10–100", confidence: "SIA Model", source: "SIA" },
  { id: "DD-2A", name: "Digital Literacy Assumption", threshold: "Complex flows without guidance or simplified pathways", score: "10–100", confidence: "SIA Model", source: "SIA" },
  { id: "DD-2B", name: "Language & Comprehension Load", threshold: "Dense technical/bureaucratic language without plain alternatives", score: "10–100", confidence: "SIA Model", source: "SIA" },
  { id: "DD-2C", name: "Navigation & Memory Burden", threshold: "Multi-step non-persistent workflows requiring recall", score: "10–100", confidence: "SIA Model", source: "SIA" },
  { id: "DD-3A", name: "Penalty-Weighted Design", threshold: "Automatic penalties with no recovery mechanism", score: "10–100", confidence: "SIA Model", source: "SIA" },
  { id: "DD-3B", name: "Unequal Outcome Realization", threshold: "Benefits requiring surplus time/money/technical resources", score: "10–100", confidence: "SIA Model", source: "SIA" },
  { id: "DD-3C", name: "Compounding Failure Risk", threshold: "Failure cascades across linked systems", score: "10–100", confidence: "SIA Model", source: "SIA" },
  { id: "RSIO-R1", name: "Bureaucratic Density Risk", threshold: "Multi-agency layered compliance workflows", score: "10–100", confidence: "SIA Model", source: "SIA" },
  { id: "RSIO-R2", name: "Surveillance-Weighted Design", threshold: "Monitoring/audit emphasis over user assistance", score: "10–100", confidence: "SIA Model", source: "SIA" },
  { id: "RSIO-R3", name: "Digital Exclusion Clustering", threshold: "Digital-only compliance with no human intermediaries", score: "10–100", confidence: "SIA Model", source: "SIA" },
  { id: "RSIO-R4", name: "Penalty Concentration Risk", threshold: "Automated penalties with escalation and no discretionary review", score: "10–100", confidence: "SIA Model", source: "SIA" },
  // ASM behavior flags
  { id: "ASM-B1", name: "Selective Exposure", threshold: "Synthetic API ≥ 20", score: "Behavior", confidence: "ASM Model", source: "ASM" },
  { id: "ASM-B2", name: "Muting / Filtering", threshold: "Synthetic API ≥ 40", score: "Behavior", confidence: "ASM Model", source: "ASM" },
  { id: "ASM-B3", name: "Avoidance", threshold: "Synthetic API ≥ 55", score: "Behavior", confidence: "ASM Model", source: "ASM" },
  { id: "ASM-B4", name: "Disengagement", threshold: "Synthetic API ≥ 70", score: "Behavior", confidence: "ASM Model", source: "ASM" },
  { id: "ASM-B5", name: "Withdrawal / Collapse Risk", threshold: "Synthetic API ≥ 85", score: "Behavior", confidence: "ASM Model", source: "ASM" },
];

export default function AlgorithmDetection() {
  const { user, isLoadingAuth } = useAuth();
  const queryClient = useQueryClient();
  const [running, setRunning] = useState(false);
  const [lastRunResult, setLastRunResult] = useState(null);
  const [selectedFlag, setSelectedFlag] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");

  const isAdmin = user?.role === "admin";

  const { data: flags = [], isLoading } = useQuery({
    queryKey: ["algorithm-flags"],
    queryFn: () => base44.entities.AlgorithmFlag.list("-detected_at", 200),
    enabled: isAdmin,
  });

  const { data: scannedAssessments = [] } = useQuery({
    queryKey: ["scanned-assessments"],
    queryFn: () => base44.entities.Assessment.list("-updated_date", 50),
    enabled: isAdmin,
  });

  const fairnessData = useMemo(() => {
    const computeFairnessFromSIA = (siaResults) => {
      const flagScores = siaResults.flag_scores || siaResults.scores || {};
      const groups = [
        { id: "children", label: "Children (≤12)", flagIds: ["AIO-A2"] },
        { id: "adolescents", label: "Adolescents (13–17)", flagIds: ["AIO-A1", "AIO-A2"] },
        { id: "young_adults", label: "Young Adults (18–29)", flagIds: ["AIO-Y1"] },
        { id: "older_adults", label: "Older Adults (65+)", flagIds: ["AIO-O1", "AIO-O2"] },
        { id: "low_digital_literacy", label: "Low Digital Literacy Users", flagIds: ["DD-2A", "DD-2B", "DD-2C"] },
        { id: "low_connectivity", label: "Low-Connectivity Users", flagIds: ["DD-1A", "DD-1B", "DD-1C"] },
        { id: "racialized_communities", label: "Racialized Communities", flagIds: ["RSIO-R1", "RSIO-R2", "RSIO-R3", "RSIO-R4"] },
      ];
      return groups.map((group) => {
        const groupScores = group.flagIds.map(id => flagScores[id] ?? 0);
        const avgScore = groupScores.length > 0 ? Math.round(groupScores.reduce((a, b) => a + b, 0) / groupScores.length) : 0;
        const confirmedCount = group.flagIds.filter(id => flagScores[id] >= 40).length;
        const severity = confirmedCount >= 2 ? "high" : confirmedCount === 1 ? "moderate" : "low";
        return {
          group_id: group.id,
          group_label: group.label,
          avg_sia_score: avgScore,
          confirmed_flags: confirmedCount,
          total_flags: group.flagIds.length,
          severity,
          flag_details: group.flagIds.map(id => ({
            flag_id: id,
            score: flagScores[id] ?? 0,
            confirmed: (flagScores[id] ?? 0) >= 40,
            severity: (flagScores[id] ?? 0) >= 60 ? "high" : (flagScores[id] ?? 0) >= 40 ? "moderate" : "low",
          })),
        };
      });
    };

    return scannedAssessments
      .filter(a => a.algorithm_detection_report)
      .map(a => {
        try {
          const raw = a.algorithm_detection_report;
          const report = typeof raw === "object" ? raw : JSON.parse(raw);
          
          // Use existing fairness_breakdown if available (website scans)
          let fairnessBreakdown = report.fairness_breakdown;
          
          // For TikTok API scans, compute fairness from SIA results if fairness_breakdown is empty
          if ((!fairnessBreakdown || fairnessBreakdown.length === 0) && report.sia_results) {
            fairnessBreakdown = computeFairnessFromSIA(report.sia_results);
          }
          
          if (!fairnessBreakdown?.length) return null;
          
          return {
            assessment_id: a.id,
            organization_name: a.organization_name,
            system_product_name: a.system_product_name,
            analyzed_at: report.analyzed_at ?? report.timestamp,
            synthetic_api_score:
              report.sia_scoring?.synthetic_api_score ??
              report.asm_scoring?.synthetic_api_score ??
              report.asm_analysis?.api ??
              report._tiktok_raw?.asm_analysis?.api ??
              0,
            fairness_breakdown: fairnessBreakdown,
            website_url: report.website_url ?? null,
          };
        } catch { return null; }
      })
      .filter(Boolean);
  }, [scannedAssessments]);

  const handleRunDetection = async () => {
    setRunning(true);
    try {
      const res = await base44.functions.invoke("runAlgorithmDetection", {});
      setLastRunResult(res.data);
      queryClient.invalidateQueries({ queryKey: ["algorithm-flags"] });
    } finally {
      setRunning(false);
    }
  };

  const filtered = statusFilter === "all" ? flags : flags.filter((f) => f.review_status === statusFilter);

  const counts = {
    pending: flags.filter((f) => f.review_status === "pending").length,
    critical: flags.filter((f) => f.risk_tier === "critical").length,
    confirmed: flags.filter((f) => f.review_status === "confirmed").length,
    dismissed: flags.filter((f) => f.review_status === "dismissed").length,
  };

  if (isLoadingAuth) return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
    </div>
  );

  if (!isAdmin) return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 p-8">
      <div className="max-w-md mx-auto mt-20 text-center space-y-4">
        <Lock className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-600" />
        <h2 className="text-xl font-bold text-slate-800 dark:text-slate-200">Restricted Access</h2>
        <p className="text-slate-500 dark:text-slate-400">Only CAS Authority can access the Algorithm Detection system.</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 p-6 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-gradient-to-br from-red-600 to-orange-600 rounded-xl flex items-center justify-center shadow-lg">
              <ShieldAlert className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Algorithm Detection</h1>
              <p className="text-slate-500 dark:text-slate-400 text-sm">Rule v1.0.0 · Human-in-the-loop review required for all flags</p>
            </div>
          </div>
          <Button onClick={handleRunDetection} disabled={running} className="gap-2 bg-indigo-600 hover:bg-indigo-700">
            {running ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            {running ? "Running Detection…" : "Run Detection Now"}
          </Button>
        </div>

        {/* Post-run narrative */}
        {lastRunResult && (
          <NarrativePanel title="Understanding Your Detection Results">
            <p>The detection engine has just scanned all recent assessor activity and website scan results against the CAS rulebook. Here is how to interpret what you are seeing:</p>
            <p><strong>Flags Tab:</strong> Each flag represents a pattern of behaviour that matches a known risk rule. Flags are not findings of wrongdoing — they are signals that require your human review. A flag with high confidence and a "critical" risk tier warrants immediate attention. Use the "Decide" button to confirm or dismiss each flag, always providing a reason when dismissing.</p>
            <p><strong>Fairness Tab:</strong> This panel shows how SIA-identified vulnerabilities distribute across protected population groups (children, older adults, low digital literacy users, etc.). A high severity rating for a group means the scanned system poses disproportionate design risk to that population.</p>
            <p><strong>Website Scan Tab:</strong> Results here come from automated crawls of assessed systems. The synthetic API score reflects overall algorithmic pressure. The SIA flag breakdown maps detected design patterns to harm pathways defined in the CAS framework.</p>
            <p><strong>Rulebook Tab:</strong> Lists every detection rule used, its source (Internal, SIA, or ASM), the threshold that triggers it, and the confidence level. All rules require human sign-off — no automated action is ever taken.</p>
          </NarrativePanel>
        )}

        {/* Last run result */}
        {lastRunResult && (
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 text-sm">
            <p className="font-semibold text-emerald-800 dark:text-emerald-200">
              ✓ Detection run complete — {lastRunResult.flags_created} new flag{lastRunResult.flags_created !== 1 ? "s" : ""} created · {lastRunResult.total_pending} pending review
            </p>
            <p className="text-emerald-700 dark:text-emerald-300 text-xs mt-0.5">Rule version: {lastRunResult.rule_version} · {new Date(lastRunResult.ran_at).toLocaleString()}</p>
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Pending Review", value: counts.pending, color: "text-yellow-600 dark:text-yellow-400" },
            { label: "Critical Flags", value: counts.critical, color: "text-red-600 dark:text-red-400" },
            { label: "Confirmed", value: counts.confirmed, color: "text-orange-600 dark:text-orange-400" },
            { label: "Dismissed", value: counts.dismissed, color: "text-slate-500 dark:text-slate-400" },
          ].map(({ label, value, color }) => (
            <Card key={label} className="border-none shadow-lg">
              <CardContent className="pt-5 pb-4">
                <p className={`text-3xl font-bold ${color}`}>{value}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{label}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Tabs defaultValue="website-scan">
          <TabsList className="bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
            <TabsTrigger value="website-scan" className="rounded-lg font-semibold">
              <Globe className="w-4 h-4 mr-2" /> Website Scan
            </TabsTrigger>
            <TabsTrigger value="flags" className="rounded-lg font-semibold">
              <ShieldAlert className="w-4 h-4 mr-2" /> Flags
            </TabsTrigger>
            <TabsTrigger value="fairness" className="rounded-lg font-semibold">
              <Scale className="w-4 h-4 mr-2" /> Fairness
            </TabsTrigger>
            <TabsTrigger value="rulebook" className="rounded-lg font-semibold">
              <FileText className="w-4 h-4 mr-2" /> Rulebook
            </TabsTrigger>
          </TabsList>

          {/* WEBSITE SCAN TAB */}
          <TabsContent value="website-scan" className="mt-4">
            <WebsiteScanPanel />
          </TabsContent>

          {/* FLAGS TAB */}
          <TabsContent value="flags" className="mt-4 space-y-4">
            {/* Status filter */}
            <div className="flex gap-2 flex-wrap">
              {["all", "pending", "confirmed", "dismissed"].map((s) => (
                <button
                  key={s}
                  onClick={() => setStatusFilter(s)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    statusFilter === s
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400"
                  }`}
                >
                  {s === "all" ? "All" : STATUS_CONFIG[s]?.label || s}
                  {s === "pending" && counts.pending > 0 && (
                    <span className="ml-1.5 bg-yellow-200 text-yellow-800 rounded-full px-1.5 py-0.5 text-xs">{counts.pending}</span>
                  )}
                </button>
              ))}
            </div>

            <Card className="border-none shadow-xl">
              <CardContent className="p-0">
                {isLoading ? (
                  <div className="flex items-center justify-center py-16">
                    <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
                  </div>
                ) : filtered.length === 0 ? (
                  <div className="text-center py-16 text-slate-500 dark:text-slate-400">
                    <CheckCircle2 className="w-10 h-10 mx-auto mb-2 text-emerald-400" />
                    <p className="font-semibold">No flags found</p>
                    <p className="text-xs mt-1">Run detection to analyze recent audit logs.</p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-700">
                    {filtered.map((flag) => {
                      const StatusIcon = STATUS_CONFIG[flag.review_status]?.icon || Clock;
                      const statusCfg = STATUS_CONFIG[flag.review_status] || STATUS_CONFIG.pending;
                      return (
                        <div key={flag.id} className="flex items-start gap-4 px-6 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                          <div className="w-9 h-9 rounded-lg bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center flex-shrink-0 mt-0.5">
                            <ShieldAlert className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-0.5">
                              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                {FLAG_TYPE_LABELS[flag.flag_type] || flag.flag_type}
                              </p>
                              <FlagRiskBadge tier={flag.risk_tier} />
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${statusCfg.classes}`}>
                                <StatusIcon className="w-3 h-3" />
                                {statusCfg.label}
                              </span>
                              {flag.time_trend !== "new" && (
                                <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 capitalize">{flag.time_trend}</span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Actor: {flag.actor_email} · Confidence: {flag.confidence}% · Score: {flag.risk_score}
                            </p>
                            <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                              {new Date(flag.detected_at).toLocaleString()}
                            </p>
                          </div>
                          {flag.review_status === "pending" && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="flex-shrink-0 gap-1 text-xs"
                              onClick={() => setSelectedFlag(flag)}
                            >
                              Decide <ChevronRight className="w-3 h-3" />
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* FAIRNESS TAB */}
          <TabsContent value="fairness" className="mt-4 space-y-4">
            {fairnessData.length === 0 ? (
              <div className="text-center py-16 text-slate-500 dark:text-slate-400">
                <Scale className="w-12 h-12 mx-auto mb-3 text-slate-300 dark:text-slate-600" />
                <p className="font-semibold">No SIA fairness data yet</p>
                <p className="text-sm mt-1">Run a Website Algorithm Scan on an assessment to generate fairness scores.</p>
              </div>
            ) : (
              <>
                {/* Summary score card */}
                {(() => {
                  const avgScore = Math.round(fairnessData.reduce((sum, d) => sum + d.synthetic_api_score, 0) / fairnessData.length);
                  const color = avgScore >= 55 ? "text-red-600 dark:text-red-400" : avgScore >= 35 ? "text-yellow-600 dark:text-yellow-400" : "text-emerald-600 dark:text-emerald-400";
                  return (
                    <Card className="border-none shadow-xl">
                      <CardContent className="pt-8 pb-8 flex flex-col items-center text-center gap-2">
                        <p className={`text-7xl font-bold ${color}`}>{avgScore}</p>
                        <p className="text-slate-500 dark:text-slate-400 text-sm font-semibold">Average API Score / 100</p>
                        <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Across {fairnessData.length} scanned assessment{fairnessData.length !== 1 ? "s" : ""}</p>
                      </CardContent>
                    </Card>
                  );
                })()}

                {/* Per-assessment SIA fairness breakdowns */}
                {fairnessData.map(d => (
                  <div key={d.assessment_id} className="space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        {d.organization_name} — {d.system_product_name}
                        {d.website_url && (
                          <span className="ml-2 normal-case font-normal text-slate-400 dark:text-slate-500">({d.website_url})</span>
                        )}
                      </p>
                      <button
                        onClick={async () => {
                          await base44.entities.Assessment.update(d.assessment_id, { algorithm_detection_report: null });
                          queryClient.invalidateQueries({ queryKey: ["scanned-assessments"] });
                        }}
                        className="text-xs text-red-500 dark:text-red-400 hover:underline"
                      >
                        Clear Report
                      </button>
                    </div>
                    <ScanFairnessPanel fairnessBreakdown={d.fairness_breakdown} />
                  </div>
                ))}

                {/* Role-level bias panel (from AlgorithmFlag entity) */}
                <FairnessPanel flags={flags} />
              </>
            )}
          </TabsContent>

          {/* RULEBOOK TAB */}
          <TabsContent value="rulebook" className="mt-4">
            <Card className="border-none shadow-xl">
              <CardHeader className="border-b border-slate-100 dark:border-slate-700">
                <CardTitle className="text-slate-800 dark:text-slate-100">Detection Rulebook — v1.0.0</CardTitle>
              </CardHeader>
              <CardContent className="pt-5 space-y-4">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  All rules are configurable, versioned, auditable, and explainable. No automated irreversible action is taken without human review.
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-100 dark:border-slate-700 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                        <th className="text-left py-2 pr-3">Rule ID</th>
                        <th className="text-left py-2 pr-3">Source</th>
                        <th className="text-left py-2 pr-3">Name</th>
                        <th className="text-left py-2 pr-3">Threshold</th>
                        <th className="text-left py-2 pr-3">Risk Score</th>
                        <th className="text-left py-2">Confidence</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                      {RULEBOOK.map((rule) => (
                        <tr key={rule.id} className="text-slate-700 dark:text-slate-300">
                          <td className="py-2.5 pr-3 font-mono text-xs text-indigo-600 dark:text-indigo-400 font-bold whitespace-nowrap">{rule.id}</td>
                          <td className="py-2.5 pr-3">
                            <span className={`px-1.5 py-0.5 rounded text-xs font-semibold ${
                              rule.source === "SIA" ? "bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300"
                              : rule.source === "ASM" ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300"
                              : "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-400"
                            }`}>
                              {rule.source}
                            </span>
                          </td>
                          <td className="py-2.5 pr-3 font-semibold text-xs">{rule.name}</td>
                          <td className="py-2.5 pr-3 text-xs text-slate-500 dark:text-slate-400">{rule.threshold}</td>
                          <td className="py-2.5 pr-3 text-xs">{rule.score}</td>
                          <td className="py-2.5 text-xs">{rule.confidence}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-6 p-4 rounded-xl bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800">
                  <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 mb-2">Governance Principles</p>
                  <ul className="text-xs text-indigo-600 dark:text-indigo-400 space-y-1">
                    <li>• Detection ≠ punishment — all flags require human review before any action</li>
                    <li>• No automated irreversible actions without reviewer approval</li>
                    <li>• Every flag includes: what happened, why flagged, contributing signals, confidence, rule version</li>
                    <li>• Dismissals require an explicit override reason (logged in AuditLog)</li>
                    <li>• Detection module has read-only access to core system entities</li>
                    <li>• Flag rates monitored per role to detect and prevent detection bias</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {selectedFlag && (
        <FlagReviewModal
          flag={selectedFlag}
          onClose={() => setSelectedFlag(null)}
          onUpdated={() => queryClient.invalidateQueries({ queryKey: ["algorithm-flags"] })}
        />
      )}
    </div>
  );
}