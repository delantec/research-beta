import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Building2, Loader2, Search, FileText } from "lucide-react";
import { TIER_COLORS } from "@/lib/enterpriseCAS";
import ExportGuardButton from "@/components/exports/ExportGuardButton";
import DeleteConfirmButton from "@/components/shared/DeleteConfirmButton";

export default function EnterpriseAssessmentsList() {
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const list = await base44.entities.Assessment.filter(
        { is_enterprise: true },
        "-enterprise_scored_at",
        100
      );
      if (!cancelled) {
        setRows(list || []);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const filtered = rows.filter((r) => {
    if (!query) return true;
    const q = query.toLowerCase();
    return (
      (r.organization_name || "").toLowerCase().includes(q) ||
      (r.system_product_name || "").toLowerCase().includes(q) ||
      (r.enterprise_system_profile || "").toLowerCase().includes(q)
    );
  });

  const parseResult = (row) => {
    try { return row.enterprise_result ? JSON.parse(row.enterprise_result) : null; } catch { return null; }
  };

  return (
    <div className="min-h-full p-6 md:p-8 bg-slate-950">
      <div className="max-w-7xl mx-auto space-y-5">
        <div className="flex items-center gap-3 pb-3 border-b border-slate-800">
          <Building2 className="w-6 h-6 text-indigo-400" />
          <div>
            <h1 className="text-xl font-bold text-slate-100">Enterprise Assessments</h1>
            <p className="text-xs text-slate-400">
              Click any assessment to view the full report. Use the export button for a PDF copy.
            </p>
          </div>
        </div>

        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search organization, system, or profile..."
            className="pl-9 bg-slate-900 border-slate-700 text-slate-100"
          />
        </div>

        <Card className="bg-slate-900/50 border-slate-800">
          <CardHeader className="pb-3">
            <CardTitle className="text-slate-100 text-sm flex items-center gap-2">
              <FileText className="w-4 h-4" />
              {filtered.length} assessment{filtered.length === 1 ? "" : "s"}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-10 flex justify-center">
                <Loader2 className="w-5 h-5 text-indigo-400 animate-spin" />
              </div>
            ) : filtered.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">
                No enterprise assessments yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-900/70 text-[11px] uppercase tracking-wide text-slate-400">
                    <tr>
                      <th className="text-left py-2.5 px-4">Organization</th>
                      <th className="text-left py-2.5 px-4">System / Product</th>
                      <th className="text-left py-2.5 px-4">Profile</th>
                      <th className="text-right py-2.5 px-4">CAS</th>
                      <th className="text-left py-2.5 px-4">Tier</th>
                      <th className="text-left py-2.5 px-4">Econ. Impact</th>
                      <th className="text-left py-2.5 px-4">Scored</th>
                      <th className="text-right py-2.5 px-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((row) => {
                      const result = parseResult(row);
                      const tier = result?.Tier;
                      return (
                        <tr
                          key={row.id}
                          className="border-t border-slate-800 hover:bg-slate-800/30 transition-colors"
                        >
                          <td className="py-3 px-4">
                            <button
                              onClick={() => navigate(`/enterprise-assessment/${row.id}`)}
                              className="text-left text-slate-100 hover:text-indigo-300 font-medium"
                            >
                              {row.organization_name || "—"}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-slate-300">
                            {row.system_product_name || "—"}
                          </td>
                          <td className="py-3 px-4 text-slate-400 text-xs">
                            {row.enterprise_system_profile || "—"}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-slate-100">
                            {result?.CAS_Score ?? "—"}
                          </td>
                          <td className="py-3 px-4">
                            {tier ? (
                              <Badge className={`${TIER_COLORS[tier] || "bg-slate-200 text-slate-800"} border text-[10px]`}>
                                {tier}
                              </Badge>
                            ) : (
                              <span className="text-slate-600 text-xs">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            {row.economic_impact_report ? (
                              <Badge className="bg-emerald-900/40 text-emerald-300 border-emerald-700 text-[10px]">
                                Available
                              </Badge>
                            ) : (
                              <span className="text-slate-600 text-xs">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-slate-400 text-xs">
                            {row.enterprise_scored_at
                              ? new Date(row.enterprise_scored_at).toLocaleDateString()
                              : "—"}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => navigate(`/enterprise-assessment/${row.id}`)}
                                className="text-xs text-slate-300 hover:text-slate-100"
                              >
                                View
                              </Button>
                              {row.enterprise_result && (
                                <ExportGuardButton
                                  exportType="enterprise_assessment"
                                  targetId={row.id}
                                  targetLabel={`${row.organization_name || ""} — ${row.system_product_name || ""}`}
                                  functionName="exportEnterpriseReportPDF"
                                  functionPayload={{ assessment_id: row.id }}
                                  filename={`CAS-Enterprise-Report-${row.organization_name || row.id}.pdf`}
                                  label="PDF"
                                  className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs"
                                />
                              )}
                              <DeleteConfirmButton
                                title="Delete enterprise assessment?"
                                description={`This will permanently delete the assessment for "${row.organization_name || "—"} — ${row.system_product_name || "—"}", including its score result and any economic impact analysis attached to it. This cannot be undone.`}
                                onConfirm={async () => {
                                  await base44.entities.Assessment.delete(row.id);
                                  setRows((prev) => prev.filter((r) => r.id !== row.id));
                                }}
                              />
                            </div>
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
      </div>
    </div>
  );
}