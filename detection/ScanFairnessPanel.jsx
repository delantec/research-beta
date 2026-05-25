import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Scale, AlertTriangle, CheckCircle2 } from "lucide-react";

const SEVERITY_COLORS = {
  high:     "border-red-200 bg-red-50 dark:bg-red-900/20 dark:border-red-800",
  moderate: "border-yellow-200 bg-yellow-50 dark:bg-yellow-900/20 dark:border-yellow-800",
  low:      "border-slate-200 bg-slate-50 dark:bg-slate-800/20 dark:border-slate-700",
};

const SEVERITY_BADGE = {
  high:     "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
  moderate: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
  low:      "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300",
};

export default function ScanFairnessPanel({ fairnessBreakdown = [] }) {
  if (!fairnessBreakdown || fairnessBreakdown.length === 0) return null;

  const highRiskGroups = fairnessBreakdown.filter(g => g.severity === "high");

  return (
    <Card className="border-none shadow-xl">
      <CardHeader className="border-b border-slate-100 dark:border-slate-700">
        <CardTitle className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
          <Scale className="w-5 h-5 text-violet-500" />
          Fairness Analysis — Impacted Groups
        </CardTitle>
        {highRiskGroups.length > 0 && (
          <p className="text-xs text-red-600 dark:text-red-400 font-semibold mt-1">
            ⚠ {highRiskGroups.length} group{highRiskGroups.length !== 1 ? "s" : ""} at high risk of disproportionate harm
          </p>
        )}
      </CardHeader>
      <CardContent className="pt-5 space-y-3">
        {fairnessBreakdown.map(group => (
          <div
            key={group.group_id}
            className={`p-4 rounded-xl border ${SEVERITY_COLORS[group.severity] || SEVERITY_COLORS.low}`}
          >
            <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                {group.severity === "high"
                  ? <AlertTriangle className="w-4 h-4 text-red-500" />
                  : group.severity === "moderate"
                    ? <AlertTriangle className="w-4 h-4 text-yellow-500" />
                    : <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                }
                <span className="font-semibold text-sm text-slate-800 dark:text-slate-100">{group.group_label}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${SEVERITY_BADGE[group.severity] || SEVERITY_BADGE.low}`}>
                  {(group.severity || "low").toUpperCase()}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Avg SIA: {group.avg_sia_score}/100
                </span>
                <span className="text-xs font-semibold text-orange-600 dark:text-orange-400">
                  {group.confirmed_flags}/{group.total_flags} confirmed
                </span>
              </div>
            </div>

            {/* Score bar */}
            <div className="h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden mb-3">
              <div
                className={`h-full rounded-full ${group.avg_sia_score >= 55 ? "bg-red-500" : group.avg_sia_score >= 35 ? "bg-yellow-500" : "bg-emerald-500"}`}
                style={{ width: `${group.avg_sia_score}%` }}
              />
            </div>

            {/* Flag breakdown — safely handle missing flag_details */}
            {group.flag_details && group.flag_details.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {group.flag_details.map(fd => (
                  <span
                    key={fd.flag_id}
                    className={`text-xs px-2 py-0.5 rounded-full font-mono font-semibold ${fd.confirmed ? "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300" : "bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-400"}`}
                    title={`Score: ${fd.score} · ${fd.severity}`}
                  >
                    {fd.flag_id}: {fd.score}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}