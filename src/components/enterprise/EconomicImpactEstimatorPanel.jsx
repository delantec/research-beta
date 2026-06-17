import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Info, AlertCircle } from "lucide-react";
import { estimateEconomicImpact, COEFFICIENTS } from "@/lib/economicImpactEstimator";

function formatUSD(n) {
  if (!Number.isFinite(n)) return "$0";
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
}

const COMPONENT_LABELS = {
  sessionDepth: "Session Depth Loss",
  bounceLoss: "Bounce Amplification Loss",
  conversionLoss: "Conversion Suppression Loss",
  reengagementLoss: "Re-engagement Loss",
  productivityLoss: "Productivity Drain Loss",
  regulatoryExposure: "Regulatory Exposure",
};

function Row({ label, range }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2 px-3 rounded bg-slate-950 border border-slate-800">
      <span className="text-xs text-slate-300">{label}</span>
      <span className="text-xs tabular-nums text-slate-100">
        {formatUSD(range.base)}
        <span className="text-[10px] text-slate-500 ml-1">
          ({formatUSD(range.low)}–{formatUSD(range.high)})
        </span>
      </span>
    </div>
  );
}

/**
 * Documented-initial-parameter view of the economic impact estimate.
 * Renders alongside the existing computeEconomicImpact panel without replacing it.
 *
 * Props:
 *  - inputs: { monthlyTraffic, avgSessionDuration, bounceRate, conversionRate,
 *              avgRevenuePerConversion, avgHourlyWage, aisScore }
 */
export default function EconomicImpactEstimatorPanel({ inputs }) {
  const [showAssumptions, setShowAssumptions] = useState(false);

  const result = useMemo(() => {
    const visitors = Number(inputs.monthlyTraffic) || 0;
    const avgSession = Number(inputs.avgSessionDuration) || 0; // seconds
    const baselineBounce = (Number(inputs.bounceRate) || 0) / 100;
    const convRate = (Number(inputs.conversionRate) || 0) / 100;
    const conversionValue = Number(inputs.avgRevenuePerConversion) || 0;
    const hourlyWage = Number(inputs.avgHourlyWage) || 22;
    const aisScore = Number(inputs.aisScore) || 0;

    if (!visitors || !conversionValue) return null;

    // Map UI inputs → estimator's structural inputs.
    // attentionDeficitMin = visitor-minutes lost to attention interference,
    // scaled by AIS pressure (0–1).
    const sessionMin = avgSession / 60;
    const attentionDeficitMin = visitors * sessionMin * (aisScore / 100);
    const baselineConversions = visitors * convRate;
    const minuteValue = hourlyWage / 60;

    return estimateEconomicImpact({
      visitors,
      attentionDeficitMin,
      baselineBounce,
      baselineConversions,
      conversionValue,
      minuteValue,
      seasonality: 1.0,
    });
  }, [inputs]);

  if (!result) {
    return (
      <div className="bg-slate-900/40 border border-dashed border-slate-800 rounded-lg p-5 text-center">
        <Info className="w-5 h-5 text-slate-600 mx-auto mb-2" />
        <p className="text-xs text-slate-500">
          Enter monthly traffic and revenue per conversion to see the documented
          initial-parameter estimate with uncertainty range.
        </p>
      </div>
    );
  }

  const { total, components, confidence, sensitivity, summary } = result;
  const isEstimate = confidence === "estimate";

  return (
    <div className="bg-slate-900/50 border border-slate-800 rounded-lg p-4 space-y-4">
      <div className="flex items-start gap-2">
        <AlertCircle
          className={`w-4 h-4 mt-0.5 flex-shrink-0 ${
            isEstimate ? "text-amber-400" : "text-emerald-400"
          }`}
        />
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-100">
            Documented Initial-Parameter Estimate
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">{summary}</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="p-3 rounded bg-slate-950 border border-slate-800">
          <p className="text-[10px] uppercase text-slate-500 mb-1">Low</p>
          <p className="text-sm font-bold tabular-nums text-slate-300">
            {formatUSD(total.low)}
          </p>
        </div>
        <div className="p-3 rounded bg-red-900/20 border border-red-800/60">
          <p className="text-[10px] uppercase text-red-300/80 mb-1">Base</p>
          <p className="text-sm font-bold tabular-nums text-red-200">
            {formatUSD(total.base)}
          </p>
        </div>
        <div className="p-3 rounded bg-slate-950 border border-slate-800">
          <p className="text-[10px] uppercase text-slate-500 mb-1">High</p>
          <p className="text-sm font-bold tabular-nums text-slate-300">
            {formatUSD(total.high)}
          </p>
        </div>
      </div>

      <div>
        <p className="text-[10px] uppercase tracking-wide text-slate-500 mb-2">
          Component Breakdown (base / range)
        </p>
        <div className="space-y-1.5">
          {Object.entries(components).map(([key, range]) => (
            <Row key={key} label={COMPONENT_LABELS[key] || key} range={range} />
          ))}
        </div>
      </div>

      {sensitivity?.length > 0 && (
        <div>
          <p className="text-[10px] uppercase tracking-wide text-slate-500 mb-2">
            Sensitivity (largest swing first)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {sensitivity.slice(0, 3).map((s, i) => (
              <span
                key={s.name}
                className={`text-[10px] px-2 py-1 rounded border ${
                  i === 0
                    ? "bg-amber-900/30 border-amber-700 text-amber-200"
                    : "bg-slate-950 border-slate-800 text-slate-400"
                }`}
              >
                {COMPONENT_LABELS[s.name] || s.name} · {formatUSD(s.swing)}
              </span>
            ))}
          </div>
        </div>
      )}

      <div>
        <button
          type="button"
          onClick={() => setShowAssumptions((v) => !v)}
          className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200"
        >
          {showAssumptions ? (
            <ChevronDown className="w-3 h-3" />
          ) : (
            <ChevronRight className="w-3 h-3" />
          )}
          Documented coefficients &amp; rationales
        </button>
        {showAssumptions && (
          <div className="mt-2 space-y-2 max-h-72 overflow-y-auto pr-1">
            {Object.entries(COEFFICIENTS).map(([key, c]) => (
              <div
                key={key}
                className="p-2 rounded bg-slate-950 border border-slate-800"
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[11px] font-semibold text-slate-200">
                    {key}
                  </span>
                  <span className="text-[10px] tabular-nums text-slate-300">
                    {c.value}
                  </span>
                </div>
                <div className="flex items-center gap-1 mb-1">
                  <span
                    className={`text-[9px] uppercase px-1.5 py-0.5 rounded border ${
                      c.validated
                        ? "bg-emerald-900/30 border-emerald-700 text-emerald-200"
                        : "bg-amber-900/30 border-amber-700 text-amber-200"
                    }`}
                  >
                    {c.status}
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 leading-relaxed">
                  {c.rationale}
                </p>
                {c.source && (
                  <p className="text-[10px] text-slate-500 mt-1 italic">
                    Source: {c.source}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <p className="text-[10px] text-slate-500 italic leading-relaxed">
        Author: Delante Clark. Values are documented initial parameters with stated
        rationales pending empirical validation. Treat the low–high range, not the
        midpoint, as the result. Not financial advice.
      </p>
    </div>
  );
}