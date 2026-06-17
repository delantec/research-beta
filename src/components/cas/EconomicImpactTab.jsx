import React, { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { DollarSign, AlertCircle } from "lucide-react";
import { computeEconomicImpact } from "@/lib/economicImpact";
import EconomicImpactAIAnalysis from "./EconomicImpactAIAnalysis";

const PERIODS = [
  { key: "daily", label: "Daily" },
  { key: "weekly", label: "Weekly" },
  { key: "monthly", label: "Monthly" },
  { key: "quarterly", label: "Quarterly" },
  { key: "annual", label: "Annual" },
];

const DEFAULTS = {
  monthlyTraffic: "",
  avgSessionDuration: "",
  bounceRate: "",
  conversionRate: "",
  avgRevenuePerConversion: "",
  avgHourlyWage: "",
};

function formatUSD(n) {
  if (!Number.isFinite(n)) return "$0.00";
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function toNum(v) {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
}

function shareColor(pct) {
  if (pct > 35) return "bg-red-500";
  if (pct > 15) return "bg-amber-500";
  return "bg-emerald-500";
}

function InputField({ label, value, onChange, placeholder }) {
  return (
    <div>
      <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
        {label}
      </Label>
      <Input
        type="number"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="mt-1"
      />
    </div>
  );
}

function VectorCard({ vector, dailyTotal, isDominant }) {
  const share = dailyTotal > 0 ? (vector.dailyValue / dailyTotal) * 100 : 0;
  return (
    <div
      className={`p-4 rounded-lg border bg-white dark:bg-slate-900 relative ${
        isDominant
          ? "border-amber-400 dark:border-amber-500 ring-1 ring-amber-300/40"
          : "border-slate-200 dark:border-slate-700"
      }`}
    >
      {isDominant && (
        <span className="absolute top-2 right-2 text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
          Primary Driver
        </span>
      )}
      <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100 pr-24">
        {vector.label}
      </h4>
      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
        {vector.explanation}
      </p>
      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed italic">
        {vector.trafficNote}
      </p>
      <p className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-3 tabular-nums">
        {formatUSD(vector.dailyValue)}
        <span className="text-xs text-slate-500 font-normal ml-1">/day</span>
      </p>
      <div className="mt-2 h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
        <div
          className={`h-full ${shareColor(share)} transition-all`}
          style={{ width: `${Math.min(100, share)}%` }}
        />
      </div>
      <p className="text-[10px] text-slate-500 mt-1">{share.toFixed(1)}% of total</p>
    </div>
  );
}

export default function EconomicImpactTab({ assessment, aeaScore, aisScore, spiScore }) {
  const [inputs, setInputs] = useState(DEFAULTS);
  const [period, setPeriod] = useState("annual");

  const update = (patch) => setInputs((p) => ({ ...p, ...patch }));

  const hasAllScores =
    aeaScore?.total != null && aisScore?.total != null && spiScore?.total != null;

  const hasAllInputs = useMemo(
    () => Object.values(inputs).every((v) => v !== "" && v !== null),
    [inputs]
  );

  const derivedCCS = hasAllScores
    ? (aeaScore.total + (100 - aisScore.total) + (100 - spiScore.total)) / 3
    : null;

  const impact = useMemo(() => {
    if (!hasAllScores || !hasAllInputs) return null;
    const aea = aeaScore.total;
    const ais = aisScore.total;
    const spi = spiScore.total;
    const ccs = (aea + (100 - ais) + (100 - spi)) / 3;
    return computeEconomicImpact({
      aeaScore: aea,
      aisScore: ais,
      spiScore: spi,
      ccsScore: ccs,
      monthlyTraffic: toNum(inputs.monthlyTraffic),
      avgSessionDuration: toNum(inputs.avgSessionDuration),
      bounceRate: toNum(inputs.bounceRate),
      conversionRate: toNum(inputs.conversionRate),
      avgRevenuePerConversion: toNum(inputs.avgRevenuePerConversion),
      avgHourlyWage: toNum(inputs.avgHourlyWage),
    });
  }, [hasAllScores, hasAllInputs, aeaScore, aisScore, spiScore, inputs]);

  const vectors = impact
    ? Object.entries(impact.summary)
        .map(([key, v]) => ({ key, ...v }))
        .sort((a, b) => b.dailyValue - a.dailyValue)
    : [];

  return (
    <Card className="border-none shadow-xl">
      <CardHeader className="border-b border-slate-100 dark:border-slate-700">
        <CardTitle className="text-slate-800 dark:text-slate-100 flex items-center gap-2">
          <DollarSign className="w-5 h-5 text-emerald-500" /> Economic Impact
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-5 space-y-6">
        {/* INPUTS SECTION */}
        <div>
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 mb-3">
            Traffic and Revenue Inputs
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <InputField
              label="Monthly Visits"
              value={inputs.monthlyTraffic}
              onChange={(v) => update({ monthlyTraffic: v })}
              placeholder="50000"
            />
            <InputField
              label="Avg. Session Duration (seconds)"
              value={inputs.avgSessionDuration}
              onChange={(v) => update({ avgSessionDuration: v })}
              placeholder="90"
            />
            <InputField
              label="Bounce Rate (%)"
              value={inputs.bounceRate}
              onChange={(v) => update({ bounceRate: v })}
              placeholder="55"
            />
            <InputField
              label="Conversion Rate (%)"
              value={inputs.conversionRate}
              onChange={(v) => update({ conversionRate: v })}
              placeholder="3"
            />
            <InputField
              label="Avg. Revenue Per Conversion ($)"
              value={inputs.avgRevenuePerConversion}
              onChange={(v) => update({ avgRevenuePerConversion: v })}
              placeholder="40"
            />
            <InputField
              label="Avg. User Hourly Wage ($)"
              value={inputs.avgHourlyWage}
              onChange={(v) => update({ avgHourlyWage: v })}
              placeholder="22"
            />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-3">
            Traffic figures are used to compute attention-based harm loss in dollar
            terms. These values are not stored and do not affect CAS certification
            scores.
          </p>
        </div>

        {/* AI ANALYSIS — always visible so the Run button is reachable */}
        <EconomicImpactAIAnalysis
          assessment={assessment}
          aeaScore={hasAllScores ? aeaScore.total : null}
          aisScore={hasAllScores ? aisScore.total : null}
          spiScore={hasAllScores ? spiScore.total : null}
          ccsScore={derivedCCS}
          inputs={inputs}
          impact={impact}
          hasAllScores={hasAllScores}
          hasAllInputs={hasAllInputs}
        />

        {/* RESULTS SECTION */}
        <div>
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 mb-3">
            Results
          </h3>

          {!hasAllScores ? (
            <div className="flex items-start gap-3 p-4 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800">
              <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-amber-800 dark:text-amber-200">
                AEA, AIS, and SPI scoring must be completed before Economic Impact
                can be calculated.
              </p>
            </div>
          ) : !impact ? (
            <div className="p-8 text-center bg-slate-50 dark:bg-slate-900/40 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg">
              <p className="text-sm text-slate-500">
                Enter all six traffic and revenue values above to calculate
                projected economic impact.
              </p>
            </div>
          ) : (
            <>
              {/* Period toggles */}
              <div className="flex flex-wrap gap-2 mb-4">
                {PERIODS.map((p) => (
                  <Button
                    key={p.key}
                    size="sm"
                    variant={period === p.key ? "default" : "outline"}
                    onClick={() => setPeriod(p.key)}
                    className="text-xs"
                  >
                    {p.label}
                  </Button>
                ))}
              </div>

              {/* Hero total */}
              <div className="rounded-xl p-8 bg-slate-900 text-center shadow-lg">
                <p className="text-4xl md:text-5xl font-bold text-white tabular-nums">
                  {formatUSD(impact[period])}
                </p>
                <p className="text-sm text-slate-300 mt-2">
                  Estimated Economic Loss from Attention-Based Harm
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-x-6 gap-y-1 text-xs text-slate-400">
                  <span>
                    Effective Bounce Rate:{" "}
                    <span className="font-semibold text-slate-200">
                      {impact.effectiveBounceRate.toFixed(1)}%
                    </span>
                  </span>
                  <span>
                    Daily Suppressed Conversions:{" "}
                    <span className="font-semibold text-slate-200">
                      {impact.dailySuppressedConversions.toFixed(1)}
                    </span>
                  </span>
                </div>
              </div>

              {/* Vector breakdown */}
              <div className="mt-6">
                <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100 mb-3">
                  Loss Breakdown by Vector
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {vectors.map((v) => (
                    <VectorCard
                      key={v.key}
                      vector={v}
                      dailyTotal={impact.daily}
                      isDominant={v.key === impact.dominant_loss}
                    />
                  ))}
                </div>
              </div>

              {/* Disclaimer */}
              <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-6 leading-relaxed">
                Economic impact estimates are derived from C.A.S. ASM scoring outputs
                and site traffic inputs provided by the assessor. These projections
                represent estimated loss ranges attributable to attention-based harm
                as measured by the Attention Safeguard Models. They do not constitute
                financial advice. Organizations should conduct a full remediation
                review for verified impact projections.
              </p>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}