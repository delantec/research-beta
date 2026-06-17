import React from "react";
import { Badge } from "@/components/ui/badge";
import { ShieldAlert, FileText, CheckCircle2 } from "lucide-react";

const CONF_COLORS = {
  High: "bg-emerald-900/40 text-emerald-300 border-emerald-700",
  Medium: "bg-amber-900/40 text-amber-300 border-amber-700",
  Low: "bg-red-900/40 text-red-300 border-red-700",
};

function Section({ title, children }) {
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-300 mb-1.5">
        {title}
      </p>
      <div className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
        {children}
      </div>
    </div>
  );
}

/**
 * Read-only renderer for a saved economic_impact_report payload.
 * Used on the assessment detail page so the full report shows up
 * inline without re-running the analysis.
 */
export default function EconomicImpactReportView({ report }) {
  if (!report?.analysis) return null;
  const a = report.analysis;
  const snap = report.impact_snapshot || {};

  return (
    <div className="space-y-5">
      {report.generated_at && (
        <p className="text-[10px] text-slate-500 flex items-center gap-1">
          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
          Generated: {new Date(report.generated_at).toLocaleString()}
        </p>
      )}

      {/* Top numbers */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
        {["daily", "weekly", "monthly", "quarterly", "annual"].map((k) => (
          <div
            key={k}
            className={`p-3 rounded-lg border ${
              k === "annual"
                ? "bg-red-900/20 border-red-800/60"
                : "bg-slate-950 border-slate-800"
            }`}
          >
            <p className="text-[10px] uppercase tracking-wide text-slate-500 mb-1">{k}</p>
            <p
              className={`text-base font-bold tabular-nums ${
                k === "annual" ? "text-red-300" : "text-slate-100"
              }`}
            >
              {snap[k] != null
                ? Number(snap[k]).toLocaleString("en-US", {
                    style: "currency",
                    currency: "USD",
                    maximumFractionDigits: 0,
                  })
                : "—"}
            </p>
          </div>
        ))}
      </div>

      {a.confidence_level && (
        <div className="flex items-start gap-2 flex-wrap">
          <Badge className={`${CONF_COLORS[a.confidence_level] || "bg-slate-800 text-slate-300 border-slate-700"} border text-[10px]`}>
            {a.confidence_level} Confidence
          </Badge>
          {a.confidence_rationale && (
            <span className="text-xs text-slate-400 flex-1">{a.confidence_rationale}</span>
          )}
        </div>
      )}

      {a.executive_summary && <Section title="Executive Summary">{a.executive_summary}</Section>}
      {a.primary_driver_analysis && (
        <Section title="Primary Driver Analysis">{a.primary_driver_analysis}</Section>
      )}
      {a.score_interaction_diagnosis && (
        <Section title="AEA × AIS × SPI Interaction">{a.score_interaction_diagnosis}</Section>
      )}
      {a.traffic_mechanics_explanation && (
        <Section title="Traffic Mechanics">{a.traffic_mechanics_explanation}</Section>
      )}

      {a.revenue_at_risk_breakdown?.narrative && (
        <Section title="Revenue at Risk">{a.revenue_at_risk_breakdown.narrative}</Section>
      )}

      {Array.isArray(a.secondary_drivers) && a.secondary_drivers.length > 0 && (
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-300 mb-1.5">
            Secondary Drivers
          </p>
          <ul className="list-disc list-inside text-sm text-slate-200 space-y-1.5">
            {a.secondary_drivers.map((d, i) => <li key={i}>{d}</li>)}
          </ul>
        </div>
      )}

      {Array.isArray(a.remediation_priorities) && a.remediation_priorities.length > 0 && (
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-300 mb-2">
            Remediation Priorities
          </p>
          <div className="space-y-2">
            {a.remediation_priorities.map((p, i) => (
              <div key={i} className="p-3 rounded-lg bg-slate-900 border border-slate-700">
                <div className="flex items-start gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center">
                    {p.priority}
                  </span>
                  <div className="flex-1 min-w-0 space-y-1">
                    <p className="text-sm font-semibold text-slate-100">{p.action}</p>
                    <p className="text-xs text-slate-400">{p.rationale}</p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] pt-1">
                      {p.target_score && (
                        <span className="text-slate-500">
                          Target: <span className="text-slate-300 font-semibold">{p.target_score}</span>
                        </span>
                      )}
                      {p.expected_score_delta && (
                        <span className="text-slate-500">
                          Δ: <span className="text-slate-300 font-semibold">{p.expected_score_delta}</span>
                        </span>
                      )}
                      {p.implementation_horizon && (
                        <span className="text-slate-500">
                          Horizon: <span className="text-slate-300 font-semibold">{p.implementation_horizon}</span>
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

      {a.regulatory_flag && (
        <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-900/20 border border-amber-800">
          <ShieldAlert className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-amber-300 mb-0.5">
              Regulatory Exposure
            </p>
            <p className="text-xs text-amber-200 leading-relaxed">{a.regulatory_flag}</p>
          </div>
        </div>
      )}

      {a.assumptions_and_limitations && (
        <div className="flex items-start gap-2 p-3 rounded-lg bg-slate-800/40 border border-slate-700">
          <FileText className="w-4 h-4 text-slate-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-300 mb-0.5">
              Assumptions &amp; Limitations
            </p>
            <p className="text-xs text-slate-400 leading-relaxed">
              {a.assumptions_and_limitations}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}