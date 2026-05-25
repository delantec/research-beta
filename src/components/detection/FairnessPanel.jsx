import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Scale } from "lucide-react";

export default function FairnessPanel({ flags }) {
  // Compute per-role stats
  const byRole = {};
  for (const f of (flags || [])) {
    const role = f.actor_role || "unknown";
    if (!byRole[role]) byRole[role] = { total: 0, high_critical: 0 };
    byRole[role].total++;
    if (f.risk_tier === "high" || f.risk_tier === "critical") byRole[role].high_critical++;
  }

  const rows = Object.entries(byRole).map(([role, c]) => ({
    role,
    total: c.total,
    high_critical: c.high_critical,
    rate: c.total > 0 ? Math.round((c.high_critical / c.total) * 100) : 0,
  }));

  const maxRate = Math.max(...rows.map((r) => r.rate), 1);
  const avgRate = rows.length > 0 ? Math.round(rows.reduce((s, r) => s + r.rate, 0) / rows.length) : 0;

  return (
    <Card className="border-none shadow-xl">
      <CardHeader className="border-b border-slate-100 dark:border-slate-700">
        <CardTitle className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
          <Scale className="w-4 h-4 text-indigo-500" />
          Fairness & Bias Safeguards
        </CardTitle>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Disparate flag-rate monitoring across roles. Significant variance may indicate detection bias requiring audit.
        </p>
      </CardHeader>
      <CardContent className="pt-5 space-y-4">
        {rows.length === 0 ? (
          <div className="flex items-center gap-3 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800">
            <Scale className="w-5 h-5 text-emerald-500 flex-shrink-0" />
            <div>
              <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">No bias detected</p>
              <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-0.5">
                No algorithm flags have been raised yet. Role-level disparate flag-rate analysis will appear here once flags are generated via Run Detection or a Website Algorithm Scan.
              </p>
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-3">
              {rows.map((row) => (
                <div key={row.role}>
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-xs font-semibold capitalize text-slate-700 dark:text-slate-300">{row.role}</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {row.high_critical}/{row.total} high/critical ({row.rate}%)
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div
                      className={`h-2 rounded-full transition-all ${row.rate > avgRate * 1.5 ? "bg-red-500" : "bg-indigo-500"}`}
                      style={{ width: `${(row.rate / maxRate) * 100}%` }}
                    />
                  </div>
                  {row.rate > avgRate * 1.5 && (
                    <p className="text-xs text-red-500 mt-0.5">⚠ Elevated flag rate — fairness audit recommended</p>
                  )}
                </div>
              ))}
            </div>
            <p className="text-xs text-slate-400 dark:text-slate-500 italic">
              Average high/critical rate: {avgRate}% — No automated action is taken without human review.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}