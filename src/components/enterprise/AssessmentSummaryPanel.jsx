import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Award } from "lucide-react";
import { TIER_COLORS } from "@/lib/enterpriseCAS";

const TIERS = ["Platinum", "Gold", "Silver", "Certified", "High Risk"];

function tierFromCAS(cas) {
  if (cas == null) return null;
  if (cas <= 20) return "Platinum";
  if (cas <= 35) return "Gold";
  if (cas <= 55) return "Silver";
  if (cas <= 75) return "Certified";
  return "High Risk";
}

export default function AssessmentSummaryPanel({ refreshKey }) {
  const [counts, setCounts] = useState({ Platinum: 0, Gold: 0, Silver: 0, Certified: 0, "High Risk": 0 });

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const list = await base44.entities.Assessment.list("-created_date", 500);
      const c = { Platinum: 0, Gold: 0, Silver: 0, Certified: 0, "High Risk": 0 };
      for (const a of list) {
        let tier = a.certification_tier;
        if (!tier) {
          try {
            const r = a.enterprise_result ? JSON.parse(a.enterprise_result) : null;
            tier = r?.Tier || tierFromCAS(r?.CAS_Score);
          } catch { /* */ }
        }
        if (tier && c[tier] != null) c[tier] += 1;
      }
      if (!cancelled) setCounts(c);
    };
    load();
    const i = setInterval(load, 10000);
    return () => { cancelled = true; clearInterval(i); };
  }, [refreshKey]);

  const total = TIERS.reduce((s, t) => s + counts[t], 0);

  return (
    <Card className="bg-slate-900/50 border-slate-800">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-slate-100">
          <Award className="w-5 h-5 text-emerald-400" /> Assessment Summary
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-[11px] text-slate-500 uppercase mb-3">Total Classified: {total}</p>
        <div className="space-y-2">
          {TIERS.map((t) => {
            const pct = total ? (counts[t] / total) * 100 : 0;
            return (
              <div key={t}>
                <div className="flex items-center justify-between mb-1">
                  <span className={`px-2 py-0.5 rounded text-[10px] border ${TIER_COLORS[t]}`}>{t}</span>
                  <span className="text-xs text-slate-300 tabular-nums">{counts[t]}</span>
                </div>
                <div className="w-full h-1.5 bg-slate-800 rounded">
                  <div
                    className="h-full rounded bg-gradient-to-r from-indigo-500 to-violet-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}