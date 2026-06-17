import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock } from "lucide-react";
import { TIER_COLORS } from "@/lib/enterpriseCAS";

export default function RecentActivityPanel({ refreshKey }) {
  const [items, setItems] = useState([]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const list = await base44.entities.Assessment.list("-updated_date", 6);
      if (!cancelled) setItems(list);
    };
    load();
    const i = setInterval(load, 60000);
    return () => { cancelled = true; clearInterval(i); };
  }, [refreshKey]);

  return (
    <Card className="bg-slate-900/50 border-slate-800">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-slate-100">
          <Clock className="w-5 h-5 text-indigo-400" /> Recent Activity
        </CardTitle>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-6">No recent activity.</p>
        ) : (
          <div className="space-y-2">
            {items.map((a) => {
              let r = null;
              try { r = a.enterprise_result ? JSON.parse(a.enterprise_result) : null; } catch { /* */ }
              return (
                <div key={a.id} className="flex items-center justify-between p-2.5 bg-slate-950 border border-slate-800 rounded-lg">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-slate-200 truncate">{a.organization_name}</p>
                    <p className="text-[10px] text-slate-500">
                      {a.status} · {new Date(a.updated_date || a.created_date).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {r?.CAS_Score != null && (
                      <span className="text-xs font-bold text-slate-100 tabular-nums">{r.CAS_Score}</span>
                    )}
                    {r?.Tier && (
                      <Badge className={`${TIER_COLORS[r.Tier] || "bg-slate-200 text-slate-800"} border text-[10px]`}>
                        {r.Tier}
                      </Badge>
                    )}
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