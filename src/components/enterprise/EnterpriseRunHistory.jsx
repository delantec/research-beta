import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { History } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { TIER_COLORS } from "@/lib/enterpriseCAS";

export default function EnterpriseRunHistory({ refreshKey }) {
  const [runs, setRuns] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    base44.entities.Assessment.filter({ is_enterprise: true }, "-enterprise_scored_at", 25)
      .then((rows) => {
        if (cancelled) return;
        setRuns(rows.filter((r) => r.enterprise_result));
      });
    return () => { cancelled = true; };
  }, [refreshKey]);

  return (
    <Card className="bg-slate-900/50 border-slate-800">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-slate-100">
          <History className="w-5 h-5 text-violet-400" /> Recent Enterprise Runs
        </CardTitle>
      </CardHeader>
      <CardContent>
        {runs.length === 0 ? (
          <p className="text-sm text-slate-500 py-8 text-center">No runs yet.</p>
        ) : (
          <div className="space-y-2">
            {runs.map((r) => {
              let parsed = {};
              try { parsed = JSON.parse(r.enterprise_result); } catch (_) {}
              const tierClass = TIER_COLORS[parsed.Tier] || "bg-slate-200 text-slate-800";
              return (
                <div
                  key={r.id}
                  onClick={() => navigate(`/enterprise-assessment/${r.id}`)}
                  className="flex items-center justify-between p-3 bg-slate-950 border border-slate-800 rounded-lg cursor-pointer hover:border-indigo-700/60 hover:bg-slate-900 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-100 truncate">
                      {r.organization_name} · {r.system_product_name}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {r.enterprise_system_profile} ·{" "}
                      {r.enterprise_scored_at
                        ? new Date(r.enterprise_scored_at).toLocaleString()
                        : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <div className="text-right">
                      <p className="text-[10px] text-slate-500 uppercase">CAS</p>
                      <p className="text-sm font-bold text-slate-100 tabular-nums">
                        {parsed.CAS_Score}
                      </p>
                    </div>
                    <Badge className={`${tierClass} border text-xs`}>{parsed.Tier}</Badge>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}