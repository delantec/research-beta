import React from "react";
import { AlertTriangle, CheckCircle2, ShieldOff, Info } from "lucide-react";
import { getViolations, getBlockedTiers, getEligibleTier, TIERS } from "@/lib/casRules";

export default function RuleEnforcementPanel({ aeaScore, aisScore, spiScore }) {
  const aeaTotal = aeaScore?.total ?? null;
  const aisTotal = aisScore?.total ?? null;
  const spiTotal = spiScore?.total ?? null;

  const allScored = aeaTotal !== null && aisTotal !== null && spiTotal !== null;
  const violations = getViolations(aeaTotal, aisTotal, spiTotal);
  const blocked = getBlockedTiers(aeaTotal, aisTotal, spiTotal);
  const eligibleTier = getEligibleTier(aeaTotal, aisTotal, spiTotal);

  if (!aeaTotal && !aisTotal && !spiTotal) {
    return (
      <div className="flex items-center gap-2 p-4 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-500 dark:text-slate-400">
        <Info className="w-4 h-4 flex-shrink-0" />
        Complete all three scoring forms (AEA, AIS, SPI) to see certification eligibility and rule enforcement results.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Score Summary */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "AEA Total", value: aeaTotal, color: "indigo" },
          { label: "AIS Total", value: aisTotal, color: "violet" },
          { label: "SPI Total", value: spiTotal, color: "emerald" },
        ].map(({ label, value, color }) => (
          <div key={label} className={`p-3 rounded-xl bg-${color}-50 dark:bg-${color}-900/20 border border-${color}-100 dark:border-${color}-800 text-center`}>
            <p className={`text-xs font-semibold text-${color}-600 dark:text-${color}-400 uppercase tracking-wide`}>{label}</p>
            <p className={`text-2xl font-bold text-${color}-700 dark:text-${color}-300 mt-1`}>
              {value !== null ? (typeof value === "number" && !Number.isInteger(value) ? value.toFixed(2) : value) : "—"}
            </p>
          </div>
        ))}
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

      {/* Tier Eligibility Grid */}
      <div className="space-y-2">
        <h4 className="text-sm font-bold text-slate-700 dark:text-slate-200">Certification Tier Eligibility</h4>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {TIERS.map((tier) => {
            const isBlocked = blocked.has(tier);
            const isEligible = tier === eligibleTier;
            return (
              <div
                key={tier}
                className={`p-3 rounded-xl border text-center ${
                  isBlocked
                    ? "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800"
                    : isEligible
                    ? "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-300 dark:border-emerald-700 ring-2 ring-emerald-400 dark:ring-emerald-700"
                    : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700"
                }`}
              >
                <p className={`text-sm font-bold ${isBlocked ? "text-red-500 dark:text-red-400" : isEligible ? "text-emerald-700 dark:text-emerald-300" : "text-slate-500 dark:text-slate-400"}`}>
                  {tier}
                </p>
                {isBlocked ? (
                  <p className="text-xs text-red-400 dark:text-red-500 mt-0.5 flex items-center justify-center gap-1">
                    <ShieldOff className="w-3 h-3" /> Blocked
                  </p>
                ) : isEligible ? (
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-0.5 flex items-center justify-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Eligible
                  </p>
                ) : allScored ? (
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">Below threshold</p>
                ) : (
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">Pending scores</p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {allScored && violations.length === 0 && eligibleTier && (
        <div className="flex items-center gap-2 p-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl text-sm text-emerald-700 dark:text-emerald-300 font-semibold">
          <CheckCircle2 className="w-4 h-4" />
          No rule violations. Highest eligible tier: <span className="font-bold">{eligibleTier}</span>
        </div>
      )}

      {allScored && !eligibleTier && (
        <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-sm text-red-700 dark:text-red-400 font-semibold">
          <AlertTriangle className="w-4 h-4" />
          No certification tier is achievable with the current scores.
        </div>
      )}
    </div>
  );
}