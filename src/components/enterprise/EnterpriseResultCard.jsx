import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TIER_COLORS } from "@/lib/enterpriseCAS";

function ScoreTile({ label, value, hint }) {
  return (
    <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
      <p className="text-[11px] uppercase tracking-wide text-slate-500">{label}</p>
      <p className="text-2xl font-bold text-slate-100 mt-1">{value}</p>
      {hint && <p className="text-[11px] text-slate-500">{hint}</p>}
    </div>
  );
}

function VarBar({ label, value }) {
  const pct = Math.round(value * 100);
  const color =
    value <= 0.35 ? "bg-emerald-500" :
    value <= 0.55 ? "bg-amber-500" :
    value <= 0.75 ? "bg-orange-500" : "bg-red-500";
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-slate-300 font-medium">{label}</span>
        <span className="text-slate-400 tabular-nums">{value.toFixed(3)}</span>
      </div>
      <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
        <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function EnterpriseResultCard({ result, profile, organizationName, systemName }) {
  if (!result) return null;
  const tierClass = TIER_COLORS[result.Tier] || "bg-slate-200 text-slate-800";

  return (
    <Card className="bg-slate-900/50 border-slate-800">
      <CardHeader>
        <CardTitle className="flex items-center justify-between text-slate-100">
          <div>
            <p className="text-sm text-slate-400 font-normal">{organizationName} · {systemName}</p>
            <p className="text-sm text-slate-500 font-normal">{profile}</p>
          </div>
          <Badge className={`${tierClass} border text-xs px-3 py-1`}>{result.Tier}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid grid-cols-3 gap-3">
          <ScoreTile label="CAS Score" value={result.CAS_Score} hint="Lower = Better" />
          <ScoreTile label="ASM" value={result.ASM_Score} />
          <ScoreTile label="SIA" value={result.SIA_Score} />
        </div>

        <div className="space-y-3">
          <p className="text-xs uppercase tracking-wide text-slate-500">Variables</p>
          <VarBar label="AL · Attention Load" value={result.Variables.AL} />
          <VarBar label="EI · External Interruptions" value={result.Variables.EI} />
          <VarBar label="CS · Cognitive Strain" value={result.Variables.CS} />
          <VarBar label="DI · Disparity Index" value={result.Variables.DI} />
          <VarBar label="AB · Access Barriers" value={result.Variables.AB} />
        </div>
      </CardContent>
    </Card>
  );
}