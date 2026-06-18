import React from "react";
import { TrendingDown, AlertTriangle } from "lucide-react";

function formatUSD(n) {
  if (!Number.isFinite(n)) return "$0";
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
}

function TimeframeTile({ label, value, low, high, accent = false }) {
  const hasRange = Number.isFinite(low) && Number.isFinite(high) && (low !== value || high !== value);
  return (
    <div
      className={`p-3 rounded-lg border ${
        accent
          ? "bg-red-900/20 border-red-800/60"
          : "bg-slate-950 border-slate-800"
      }`}
    >
      <p className="text-[10px] uppercase tracking-wide text-slate-500 mb-1">{label}</p>
      <p
        className={`text-base font-bold tabular-nums ${
          accent ? "text-red-300" : "text-slate-100"
        }`}
      >
        {formatUSD(value)}
      </p>
      {hasRange && (
        <p className="text-[9px] text-slate-500 tabular-nums mt-0.5">
          {formatUSD(low)}–{formatUSD(high)}
        </p>
      )}
    </div>
  );
}

function VectorRow({ vector, isDominant }) {
  return (
    <div
      className={`p-3 rounded-lg border ${
        isDominant
          ? "bg-red-900/15 border-red-800/50"
          : "bg-slate-950 border-slate-800"
      }`}
    >
      <div className="flex items-start justify-between gap-3 mb-1">
        <div className="flex items-center gap-2 min-w-0">
          {isDominant && (
            <AlertTriangle className="w-3.5 h-3.5 text-red-400 flex-shrink-0" />
          )}
          <p className="text-sm font-semibold text-slate-100 truncate">
            {vector.label}
          </p>
        </div>
        <div className="text-right flex-shrink-0">
          <p className="text-sm font-bold text-slate-100 tabular-nums">
            {formatUSD(vector.dailyValue)}
            <span className="text-[10px] text-slate-500 font-normal">/day</span>
          </p>
          {Number.isFinite(vector.dailyLow) && Number.isFinite(vector.dailyHigh) &&
            (vector.dailyLow !== vector.dailyValue || vector.dailyHigh !== vector.dailyValue) && (
              <p className="text-[10px] text-slate-500 tabular-nums">
                {formatUSD(vector.dailyLow)}–{formatUSD(vector.dailyHigh)}
              </p>
            )}
        </div>
      </div>
      <p className="text-xs text-slate-400 leading-relaxed">{vector.explanation}</p>
      {vector.coefficient && (
        <p className="text-[10px] text-slate-500 mt-1">
          Coefficient: <span className="font-mono">{vector.coefficient}</span>
        </p>
      )}
      <p className="text-xs text-slate-500 leading-relaxed mt-1 italic">
        {vector.trafficNote}
      </p>
    </div>
  );
}

export default function EconomicImpactResults({ impact }) {
  if (!impact) {
    return (
      <div className="bg-slate-900/30 border border-dashed border-slate-800 rounded-lg p-8 text-center">
        <TrendingDown className="w-6 h-6 text-slate-600 mx-auto mb-2" />
        <p className="text-sm text-slate-500">
          Enter your traffic, behavior, and C.A.S. score data to see the projected
          economic impact.
        </p>
      </div>
    );
  }

  const vectors = Object.entries(impact.summary).map(([key, v]) => ({ key, ...v }));
  vectors.sort((a, b) => b.dailyValue - a.dailyValue);

  return (
    <div className="space-y-4">
      {impact.summaryLine && (
        <div
          className={`p-3 rounded-lg border text-xs leading-relaxed ${
            impact.confidence === "estimate"
              ? "bg-amber-900/15 border-amber-800/50 text-amber-200"
              : "bg-emerald-900/15 border-emerald-800/50 text-emerald-200"
          }`}
        >
          {impact.summaryLine}
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
        <TimeframeTile label="Daily" value={impact.daily} low={impact.dailyLow} high={impact.dailyHigh} accent />
        <TimeframeTile label="Weekly" value={impact.weekly} low={impact.weeklyLow} high={impact.weeklyHigh} />
        <TimeframeTile label="Monthly" value={impact.monthly} low={impact.monthlyLow} high={impact.monthlyHigh} />
        <TimeframeTile label="Quarterly" value={impact.quarterly} low={impact.quarterlyLow} high={impact.quarterlyHigh} />
        <TimeframeTile label="Annual" value={impact.annual} low={impact.annualLow} high={impact.annualHigh} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3 bg-slate-950 border border-slate-800 rounded-lg">
        <div>
          <p className="text-[10px] uppercase text-slate-500 mb-1">
            Effective Bounce Rate
          </p>
          <p className="text-sm font-bold text-slate-100 tabular-nums">
            {impact.effectiveBounceRate.toFixed(1)}%
          </p>
          <p className="text-[10px] text-slate-500">
            Baseline amplified by AIS pressure
          </p>
        </div>
        <div>
          <p className="text-[10px] uppercase text-slate-500 mb-1">
            Daily Suppressed Conversions
          </p>
          <p className="text-sm font-bold text-slate-100 tabular-nums">
            {impact.dailySuppressedConversions.toFixed(1)}
          </p>
          <p className="text-[10px] text-slate-500">
            Conversions lost to SPI suppression
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-semibold text-slate-200">Loss Vector Breakdown</p>
        {vectors.map((v) => (
          <VectorRow
            key={v.key}
            vector={v}
            isDominant={v.key === impact.dominant_loss}
          />
        ))}
      </div>
    </div>
  );
}