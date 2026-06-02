import React from "react";
import { AlertTriangle, CheckCircle2, ShieldOff, Info, TrendingUp } from "lucide-react";
import { getViolations, getBlockedTiers } from "@/lib/casRules";
import { getCertificationTier, computeCCS, getStabilizationResult, hasHighVariance, getAEAClassification, getAISClassification, getSPIClassification, getTierStyle } from "@/lib/casScoring";
import StabilitySafeguardOverride from "./StabilitySafeguardOverride";

const TIERS = ["FAIL", "Bronze", "Silver", "Gold", "Platinum"];

export default function RuleEnforcementPanel({ aeaScore, aisScore, spiScore, assessment, user, onRefresh }) {
  const aeaTotal = aeaScore?.total ?? null;
  const aisTotal = aisScore?.total ?? null;
  const spiTotal = spiScore?.total ?? null;

  const allScored = aeaTotal !== null && aisTotal !== null && spiTotal !== null;

  if (!allScored) {
    return (
      <div className="flex items-center gap-2 p-4 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-500 dark:text-slate-400">
        <Info className="w-4 h-4 flex-shrink-0" />
        Complete all three scoring forms (AEA, AIS, SPI) to see certification eligibility and rule enforcement results.
      </div>
    );
  }

  const overrideApproved = assessment?.variance_override_status === "approved";
  const violations = getViolations(aeaTotal, aisTotal, spiTotal);
  const blocked = getBlockedTiers(aeaTotal, aisTotal, spiTotal);
  const certTier = getCertificationTier(aeaTotal, aisTotal, spiTotal, overrideApproved);
  const ccs = computeCCS(aeaTotal, aisTotal, spiTotal);
  const stabilization = getStabilizationResult(aeaTotal, aisTotal, spiTotal);
  const varianceFlag = hasHighVariance(aeaTotal, aisTotal, spiTotal);
  const downgradeApplied = varianceFlag && !overrideApproved;

  const aeaClass = getAEAClassification(aeaTotal);
  const aisClass = getAISClassification(aisTotal);
  const spiClass = getSPIClassification(spiTotal);

  const scoreRows = [
    { label: "AEA", value: aeaTotal, cls: aeaClass, color: "indigo", subtitle: "Attention Equity" },
    { label: "AIS", value: aisTotal, cls: aisClass, color: "violet", subtitle: "Algorithmic Inequity" },
    { label: "SPI", value: spiTotal, cls: spiClass, color: "emerald", subtitle: "Social Pressure" },
  ];

  const classTextColor = {
    red: "text-red-600 dark:text-red-400",
    amber: "text-amber-600 dark:text-amber-400",
    emerald: "text-emerald-600 dark:text-emerald-400",
  };

  const stabilizationStyle = {
    "PASS": "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300",
    "CONDITIONAL PASS": "bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-700 text-amber-700 dark:text-amber-300",
    "FAIL": "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-700 text-red-700 dark:text-red-300",
  }[stabilization];

  const issuedTier = assessment?.status === "certified" ? (assessment.certification_tier || certTier) : null;
  const issuedTierStyle = issuedTier ? getTierStyle(issuedTier) : null;

  return (
    <div className="space-y-5">

      {/* Issued Certification Tier banner */}
      {issuedTier && (
        <div className={`flex items-center justify-between gap-2 p-4 border-2 rounded-xl ${issuedTierStyle.bg} ${issuedTierStyle.border}`}>
          <div className="flex items-center gap-3">
            <CheckCircle2 className={`w-6 h-6 ${issuedTierStyle.text}`} />
            <div>
              <p className={`text-xs font-semibold uppercase tracking-wide ${issuedTierStyle.text} opacity-80`}>Certification Issued</p>
              <p className={`text-lg font-bold ${issuedTierStyle.text}`}>C.A.S. {issuedTier} Certification</p>
            </div>
          </div>
          {assessment.certification_issued_at && (
            <p className={`text-xs ${issuedTierStyle.text} opacity-80`}>
              {new Date(assessment.certification_issued_at).toLocaleDateString()}
            </p>
          )}
        </div>
      )}

      {/* Score Summary — 3 sub-metrics + CCS */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {scoreRows.map(({ label, value, cls, color, subtitle }) => (
          <div key={label} className={`p-3 rounded-xl bg-${color}-50 dark:bg-${color}-900/20 border border-${color}-100 dark:border-${color}-800 text-center`}>
            <p className={`text-xs font-semibold text-${color}-600 dark:text-${color}-400 uppercase tracking-wide`}>{label}</p>
            <p className={`text-xs text-${color}-400 dark:text-${color}-500 mb-1`}>{subtitle}</p>
            <p className={`text-2xl font-bold text-${color}-700 dark:text-${color}-300`}>
              {value !== null ? value.toFixed(1) : "—"}
            </p>
            <p className={`text-xs font-semibold mt-0.5 ${classTextColor[cls?.color]}`}>{cls?.label}</p>
          </div>
        ))}
        {/* CCS */}
        <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-600 text-center">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">CCS</p>
          <p className="text-xs text-slate-400 dark:text-slate-500 mb-1">Composite Score</p>
          <p className="text-2xl font-bold text-slate-700 dark:text-slate-200">{ccs.toFixed(1)}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">/ 100</p>
        </div>
      </div>

      {/* Variance Warning */}
      {varianceFlag && (
        <div className="flex items-center gap-2 p-3 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-700 rounded-xl text-sm text-orange-700 dark:text-orange-300">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span>
            <strong>Stability Safeguard Active:</strong> Variance between AEA, AIS, and SPI exceeds 50 points
            {overrideApproved
              ? " — assessor override approved, certification follows CCS."
              : " — certification tier downgraded by 1 unless an approved assessor override is on file."}
          </span>
        </div>
      )}

      {/* Stability Safeguard Override workflow — visible if safeguard triggers OR an override is already in motion */}
      {assessment && user && (varianceFlag || (assessment.variance_override_status && assessment.variance_override_status !== "none")) && (
        <StabilitySafeguardOverride assessment={assessment} user={user} onRefresh={onRefresh} />
      )}

      {/* Stabilization Layer */}
      <div className={`flex items-center gap-2 p-3 border rounded-xl text-sm font-semibold ${stabilizationStyle}`}>
        <TrendingUp className="w-4 h-4 flex-shrink-0" />
        Stabilization Result: <span className="ml-1 font-bold">{stabilization}</span>
        <span className="font-normal ml-1 text-xs opacity-80">
          {stabilization === "PASS" && "(≥2 metrics ≥70, ≤1 metric <40)"}
          {stabilization === "CONDITIONAL PASS" && "(all metrics between 50–70)"}
          {stabilization === "FAIL" && "(2+ metrics below 40)"}
        </span>
      </div>

      {/* Violations */}
      {violations.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-bold text-red-700 dark:text-red-400 flex items-center gap-2">
            <ShieldOff className="w-4 h-4" /> Rule Violations Detected
          </h4>
          {violations.map((v) => (
            <div key={v.rule} className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl">
              <p className="text-xs font-bold text-red-700 dark:text-red-400 uppercase tracking-wide">{v.rule}</p>
              <p className="text-sm text-red-600 dark:text-red-400 mt-0.5">{v.reason}</p>
            </div>
          ))}
        </div>
      )}

      {/* Tier Grid */}
      <div className="space-y-2">
        <h4 className="text-sm font-bold text-slate-700 dark:text-slate-200">Certification Tier Eligibility</h4>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {TIERS.map((tier) => {
            const isBlocked = blocked.has(tier);
            const isEligible = tier === certTier;
            const style = getTierStyle(tier);
            return (
              <div
                key={tier}
                className={`p-3 rounded-xl border text-center transition-all ${
                  isEligible
                    ? `${style.bg} ${style.border} ring-2 ring-offset-1`
                    : isBlocked
                    ? "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 opacity-60"
                    : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700"
                }`}
              >
                <p className={`text-sm font-bold ${isEligible ? style.text : isBlocked ? "text-red-500 dark:text-red-400" : "text-slate-500 dark:text-slate-400"}`}>
                  {tier}
                </p>
                {isBlocked ? (
                  <p className="text-xs text-red-400 dark:text-red-500 mt-0.5 flex items-center justify-center gap-1">
                    <ShieldOff className="w-3 h-3" /> Blocked
                  </p>
                ) : isEligible ? (
                  <p className={`text-xs mt-0.5 flex items-center justify-center gap-1 ${style.text}`}>
                    <CheckCircle2 className="w-3 h-3" /> Awarded
                  </p>
                ) : (
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                    {tier === "FAIL" ? "Not reached" : "Below threshold"}
                  </p>
                )}
              </div>
            );
          })}
        </div>
        <div className="text-xs text-slate-400 dark:text-slate-500 space-y-0.5 mt-2">
          <p>Platinum: CCS 85–100, all metrics ≥80 &nbsp;·&nbsp; Gold: CCS 75–84, ≥2 metrics ≥75</p>
          <p>Silver: CCS 65–74, all metrics ≥50 &nbsp;·&nbsp; Bronze: CCS 50–64, ≤1 metric &lt;40 &nbsp;·&nbsp; FAIL: CCS &lt;50 or 2+ metrics &lt;40</p>
        </div>
      </div>

      {certTier && certTier !== "FAIL" && violations.length === 0 && (
        <div className={`flex items-center gap-2 p-3 border rounded-xl text-sm font-semibold ${getTierStyle(certTier).bg} ${getTierStyle(certTier).border} ${getTierStyle(certTier).text}`}>
          <CheckCircle2 className="w-4 h-4" />
          Certification awarded: <span className="font-bold ml-1">{certTier}</span>
          {downgradeApplied && <span className="font-normal text-xs ml-1">(downgraded 1 tier due to variance)</span>}
          {overrideApproved && <span className="font-normal text-xs ml-1">(override approved — tier follows CCS)</span>}
        </div>
      )}

      {certTier === "FAIL" && (
        <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-sm text-red-700 dark:text-red-400 font-semibold">
          <AlertTriangle className="w-4 h-4" />
          No certification tier achieved with the current scores. CCS: {ccs.toFixed(1)}
        </div>
      )}
    </div>
  );
}