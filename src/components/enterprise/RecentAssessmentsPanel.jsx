import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FileText } from "lucide-react";
import { TIER_COLORS } from "@/lib/enterpriseCAS";

export default function RecentAssessmentsPanel({ refreshKey }) {
  const [items, setItems] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const list = await base44.entities.Assessment.list("-created_date", 8);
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
          <FileText className="w-5 h-5 text-violet-400" /> Recent Assessments
        </CardTitle>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-6">No assessments yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-slate-500 border-b border-slate-800">
                  <th className="text-left py-2 font-medium">Organization</th>
                  <th className="text-left py-2 font-medium">System / Product</th>
                  <th className="text-right py-2 font-medium">Score</th>
                  <th className="text-right py-2 font-medium">Certification</th>
                </tr>
              </thead>
              <tbody>
                {items.map((a) => {
                  let r = null;
                  try { r = a.enterprise_result ? JSON.parse(a.enterprise_result) : null; } catch { /* */ }
                  return (
                    <tr
                      key={a.id}
                      onClick={() => navigate(`/enterprise-assessment/${a.id}`)}
                      className="border-b border-slate-800/60 cursor-pointer hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-2 text-slate-200 truncate max-w-[140px]">{a.organization_name}</td>
                      <td className="py-2 text-slate-400 truncate max-w-[160px]">{a.system_product_name}</td>
                      <td className="py-2 text-right text-slate-100 font-semibold tabular-nums">
                        {r?.CAS_Score ?? "—"}
                      </td>
                      <td className="py-2 text-right">
                        {a.certification_tier ? (
                          <Badge className="bg-emerald-900/40 text-emerald-300 border border-emerald-700/40 text-[10px]">
                            {a.certification_tier}
                          </Badge>
                        ) : r?.Tier ? (
                          <Badge className={`${TIER_COLORS[r.Tier] || "bg-slate-200 text-slate-800"} border text-[10px]`}>
                            {r.Tier}
                          </Badge>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}