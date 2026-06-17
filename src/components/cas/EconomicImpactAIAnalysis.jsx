import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Sparkles, Loader2, AlertTriangle, ShieldAlert } from "lucide-react";

const CONFIDENCE_COLORS = {
  High: "bg-emerald-100 text-emerald-800 border-emerald-300",
  Medium: "bg-amber-100 text-amber-800 border-amber-300",
  Low: "bg-red-100 text-red-800 border-red-300",
};

export default function EconomicImpactAIAnalysis({
  assessment,
  aeaScore,
  aisScore,
  spiScore,
  ccsScore,
  inputs,
  impact,
  hasAllScores = true,
  hasAllInputs = true,
}) {
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [error, setError] = useState(null);

  const canRun = hasAllScores && hasAllInputs && impact;
  const disabledReason = !hasAllScores
    ? "Complete AEA, AIS, and SPI scoring first."
    : !hasAllInputs
    ? "Enter all six traffic and revenue inputs above."
    : null;

  const run = async () => {
    if (!canRun) return;
    setLoading(true);
    setError(null);
    setAnalysis(null);
    try {
      const res = await base44.functions.invoke("analyzeEconomicImpact", {
        organization_name: assessment?.organization_name,
        system_product_name: assessment?.system_product_name,
        system_type: assessment?.system_type,
        aeaScore,
        aisScore,
        spiScore,
        ccsScore,
        inputs,
        impact,
      });
      if (res.data?.error) throw new Error(res.data.error);
      setAnalysis(res.data?.analysis);
    } catch (e) {
      setError(e.message || "Analysis failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mt-6 border border-indigo-200 dark:border-indigo-800 rounded-xl bg-gradient-to-br from-indigo-50 to-white dark:from-indigo-950/40 dark:to-slate-900 p-5">
      <div className="flex items-start justify-between gap-3 flex-wrap mb-3">
        <div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-indigo-500" /> AI Economic Impact Analysis
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Runs a precision economic reasoning model against your C.A.S. scores and
            traffic inputs to produce evidence-based remediation priorities.
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Button
            onClick={run}
            disabled={loading || !canRun}
            size="sm"
            className="bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> Analyzing...
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                {analysis ? "Re-run AI Analysis" : "Run AI Analysis"}
              </>
            )}
          </Button>
          {disabledReason && (
            <span className="text-[10px] text-slate-500 dark:text-slate-400">
              {disabledReason}
            </span>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-xs text-red-800 dark:text-red-200">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {analysis && (
        <div className="space-y-4 mt-2">
          {/* Confidence badge */}
          {analysis.confidence_level && (
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded-full border ${
                  CONFIDENCE_COLORS[analysis.confidence_level] ||
                  "bg-slate-100 text-slate-700 border-slate-300"
                }`}
              >
                {analysis.confidence_level} Confidence
              </span>
              {analysis.confidence_rationale && (
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {analysis.confidence_rationale}
                </span>
              )}
            </div>
          )}

          {/* Executive summary */}
          {analysis.executive_summary && (
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1">
                Executive Summary
              </p>
              <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                {analysis.executive_summary}
              </p>
            </div>
          )}

          {/* Primary driver */}
          {analysis.primary_driver_analysis && (
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1">
                Primary Driver Analysis
              </p>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {analysis.primary_driver_analysis}
              </p>
            </div>
          )}

          {/* Score interaction */}
          {analysis.score_interaction_diagnosis && (
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1">
                AEA × AIS × SPI Interaction
              </p>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {analysis.score_interaction_diagnosis}
              </p>
            </div>
          )}

          {/* Secondary drivers */}
          {Array.isArray(analysis.secondary_drivers) &&
            analysis.secondary_drivers.length > 0 && (
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1">
                  Secondary Drivers
                </p>
                <ul className="list-disc list-inside text-sm text-slate-700 dark:text-slate-300 space-y-1">
                  {analysis.secondary_drivers.map((d, i) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              </div>
            )}

          {/* Remediation priorities */}
          {Array.isArray(analysis.remediation_priorities) &&
            analysis.remediation_priorities.length > 0 && (
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-2">
                  Remediation Priorities
                </p>
                <div className="space-y-2">
                  {analysis.remediation_priorities.map((p, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                    >
                      <div className="flex items-start gap-3">
                        <span className="flex-shrink-0 w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center">
                          {p.priority}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {p.action}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                            {p.rationale}
                          </p>
                          {p.projected_daily_recovery && (
                            <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-1">
                              Projected daily recovery: {p.projected_daily_recovery}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

          {/* Regulatory flag */}
          {analysis.regulatory_flag && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800">
              <ShieldAlert className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300 mb-0.5">
                  Regulatory Exposure
                </p>
                <p className="text-xs text-amber-800 dark:text-amber-200">
                  {analysis.regulatory_flag}
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}