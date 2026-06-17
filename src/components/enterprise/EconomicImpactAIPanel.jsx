import React, { useEffect, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Loader2, AlertTriangle, ShieldAlert, FileText, CheckCircle2,
} from "lucide-react";

const PROGRESS_STAGES = [
  { at: 0, label: "Preparing analysis context..." },
  { at: 15, label: "Compiling C.A.S. scores and traffic mechanics..." },
  { at: 30, label: "Reasoning through dominant loss vectors..." },
  { at: 55, label: "Modeling score interactions and revenue at risk..." },
  { at: 75, label: "Drafting remediation priorities..." },
  { at: 90, label: "Finalizing report..." },
];

function stageLabel(p) {
  let label = PROGRESS_STAGES[0].label;
  for (const s of PROGRESS_STAGES) {
    if (p >= s.at) label = s.label;
  }
  return label;
}

const CONFIDENCE_COLORS = {
  High: "bg-emerald-900/40 text-emerald-300 border-emerald-700",
  Medium: "bg-amber-900/40 text-amber-300 border-amber-700",
  Low: "bg-red-900/40 text-red-300 border-red-700",
};

function Section({ title, children }) {
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-wide text-indigo-300 mb-1.5">
        {title}
      </p>
      <div className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
        {children}
      </div>
    </div>
  );
}

export default function EconomicImpactAIPanel({
  assessmentId,
  assessment,
  aeaScore,
  aisScore,
  spiScore,
  ccsScore,
  inputs,
  impact,
  canRun,
  disabledReason,
}) {
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);
  const progressTimer = useRef(null);

  // Load previously saved report when assessment changes
  useEffect(() => {
    setReport(null);
    setError(null);
    if (!assessment?.economic_impact_report) return;
    try {
      setReport(JSON.parse(assessment.economic_impact_report));
    } catch {
      /* ignore parse errors */
    }
  }, [assessmentId, assessment?.economic_impact_report]);

  useEffect(() => {
    return () => {
      if (progressTimer.current) clearInterval(progressTimer.current);
    };
  }, []);

  const startProgress = () => {
    setProgress(2);
    if (progressTimer.current) clearInterval(progressTimer.current);
    // Asymptotically approach 90% — completes on response
    progressTimer.current = setInterval(() => {
      setProgress((p) => {
        if (p >= 90) return p;
        const step = p < 30 ? 3 : p < 60 ? 2 : 1;
        return Math.min(90, p + step);
      });
    }, 600);
  };
  const stopProgress = (final = 100) => {
    if (progressTimer.current) clearInterval(progressTimer.current);
    progressTimer.current = null;
    setProgress(final);
    setTimeout(() => setProgress(0), 800);
  };

  const run = async () => {
    if (!canRun || !assessmentId) return;
    setLoading(true);
    setError(null);
    startProgress();
    try {
      const res = await base44.functions.invoke("analyzeEconomicImpact", {
        assessment_id: assessmentId,
        organization_name: assessment?.organization_name,
        system_product_name: assessment?.system_product_name,
        system_type: assessment?.system_type,
        aeaScore,
        aisScore,
        spiScore,
        ccsScore,
        inputs,
        impact,
        persist: true,
      });
      if (res.data?.error) throw new Error(res.data.error);
      setReport(res.data);
      stopProgress(100);
    } catch (e) {
      setError(e.message || "Analysis failed");
      stopProgress(0);
    } finally {
      setLoading(false);
    }
  };

  const blockReason = !assessmentId
    ? "Select an enterprise assessment above to enable AI analysis."
    : disabledReason;
  const buttonDisabled = loading || !canRun || !assessmentId;
  const analysis = report?.analysis;

  return (
    <div className="mt-6 border border-indigo-700/50 rounded-xl bg-gradient-to-br from-indigo-950/40 to-slate-900 p-5">
      <div className="flex items-start justify-between gap-3 flex-wrap mb-4">
        <div>
          <h4 className="text-sm font-bold text-slate-100">
            Economic Impact Analysis
          </h4>
          <p className="text-xs text-slate-400 mt-0.5">
            Runs a precision reasoning model against the assessment's C.A.S. scores
            and traffic inputs. The detailed report is saved to the assessment.
          </p>
          {report?.generated_at && (
            <p className="text-[10px] text-slate-500 mt-1 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
              Last run: {new Date(report.generated_at).toLocaleString()}
            </p>
          )}
        </div>
        <div className="flex flex-col items-end gap-1">
          <Button
            onClick={run}
            disabled={buttonDisabled}
            size="sm"
            className="bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> Analyzing...
              </>
            ) : (
              analysis ? "Re-run Analysis" : "Run Analysis"
            )}
          </Button>
          {blockReason && (
            <span className="text-[10px] text-slate-500">{blockReason}</span>
          )}
        </div>
      </div>

      {loading && (
        <div className="mb-4 p-3 rounded-lg bg-slate-900/60 border border-indigo-800/50">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs text-slate-300 flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 text-indigo-400 animate-spin" />
              {stageLabel(progress)}
            </p>
            <p className="text-xs font-semibold text-indigo-300 tabular-nums">
              {Math.round(progress)}%
            </p>
          </div>
          <Progress value={progress} className="h-2 bg-slate-800" />
          <p className="text-[10px] text-slate-500 mt-2">
            Detailed analyses typically take 30–60 seconds.
          </p>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 p-3 rounded-lg bg-red-900/30 border border-red-800 text-xs text-red-200 mb-4">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {analysis && (
        <div className="space-y-5">
          {/* Confidence */}
          {analysis.confidence_level && (
            <div className="flex items-start gap-2 flex-wrap">
              <span
                className={`text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded-full border ${
                  CONFIDENCE_COLORS[analysis.confidence_level] ||
                  "bg-slate-800 text-slate-300 border-slate-700"
                }`}
              >
                {analysis.confidence_level} Confidence
              </span>
              {analysis.confidence_rationale && (
                <span className="text-xs text-slate-400 flex-1">
                  {analysis.confidence_rationale}
                </span>
              )}
            </div>
          )}

          {analysis.executive_summary && (
            <Section title="Executive Summary">{analysis.executive_summary}</Section>
          )}

          {analysis.primary_driver_analysis && (
            <Section title="Primary Driver Analysis">
              {analysis.primary_driver_analysis}
            </Section>
          )}

          {analysis.score_interaction_diagnosis && (
            <Section title="AEA × AIS × SPI Interaction">
              {analysis.score_interaction_diagnosis}
            </Section>
          )}

          {analysis.traffic_mechanics_explanation && (
            <Section title="Traffic Mechanics">
              {analysis.traffic_mechanics_explanation}
            </Section>
          )}

          {/* Revenue at risk */}
          {analysis.revenue_at_risk_breakdown && (
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wide text-indigo-300 mb-2">
                Revenue at Risk
              </p>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-2 mb-2">
                {["daily", "weekly", "monthly", "quarterly", "annual"].map((k) => (
                  <div
                    key={k}
                    className="p-2 rounded-lg bg-slate-800/60 border border-slate-700"
                  >
                    <p className="text-[10px] uppercase text-slate-500">{k}</p>
                    <p className="text-sm font-bold text-slate-100 tabular-nums">
                      {analysis.revenue_at_risk_breakdown[k]}
                    </p>
                  </div>
                ))}
              </div>
              {analysis.revenue_at_risk_breakdown.narrative && (
                <p className="text-sm text-slate-300 leading-relaxed">
                  {analysis.revenue_at_risk_breakdown.narrative}
                </p>
              )}
            </div>
          )}

          {/* Secondary drivers */}
          {Array.isArray(analysis.secondary_drivers) &&
            analysis.secondary_drivers.length > 0 && (
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-indigo-300 mb-1.5">
                  Secondary Drivers
                </p>
                <ul className="list-disc list-inside text-sm text-slate-200 space-y-1.5">
                  {analysis.secondary_drivers.map((d, i) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              </div>
            )}

          {/* Remediation */}
          {Array.isArray(analysis.remediation_priorities) &&
            analysis.remediation_priorities.length > 0 && (
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-indigo-300 mb-2">
                  Remediation Priorities
                </p>
                <div className="space-y-2">
                  {analysis.remediation_priorities.map((p, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-lg bg-slate-900 border border-slate-700"
                    >
                      <div className="flex items-start gap-3">
                        <span className="flex-shrink-0 w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center">
                          {p.priority}
                        </span>
                        <div className="flex-1 min-w-0 space-y-1">
                          <p className="text-sm font-semibold text-slate-100">
                            {p.action}
                          </p>
                          <p className="text-xs text-slate-400">{p.rationale}</p>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] pt-1">
                            {p.target_score && (
                              <span className="text-slate-500">
                                Target:{" "}
                                <span className="text-slate-300 font-semibold">
                                  {p.target_score}
                                </span>
                              </span>
                            )}
                            {p.expected_score_delta && (
                              <span className="text-slate-500">
                                Δ:{" "}
                                <span className="text-slate-300 font-semibold">
                                  {p.expected_score_delta}
                                </span>
                              </span>
                            )}
                            {p.implementation_horizon && (
                              <span className="text-slate-500">
                                Horizon:{" "}
                                <span className="text-slate-300 font-semibold">
                                  {p.implementation_horizon}
                                </span>
                              </span>
                            )}
                            {p.projected_daily_recovery && (
                              <span className="text-emerald-400 font-semibold">
                                Recovery: {p.projected_daily_recovery}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

          {analysis.regulatory_flag && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-900/20 border border-amber-800">
              <ShieldAlert className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-amber-300 mb-0.5">
                  Regulatory Exposure
                </p>
                <p className="text-xs text-amber-200 leading-relaxed">
                  {analysis.regulatory_flag}
                </p>
              </div>
            </div>
          )}

          {analysis.assumptions_and_limitations && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-slate-800/40 border border-slate-700">
              <FileText className="w-4 h-4 text-slate-400 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-300 mb-0.5">
                  Assumptions &amp; Limitations
                </p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {analysis.assumptions_and_limitations}
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}