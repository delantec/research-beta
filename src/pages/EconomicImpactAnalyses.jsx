import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { DollarSign, Download, Loader2, Search, ExternalLink } from "lucide-react";

function formatUSD(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return "—";
  return v.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
}

export default function EconomicImpactAnalyses() {
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [exportingId, setExportingId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const list = await base44.entities.Assessment.filter(
        { is_enterprise: true },
        "-economic_impact_report_at",
        100
      );
      if (!cancelled) {
        setRows((list || []).filter((r) => r.economic_impact_report));
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const handleExport = async (row) => {
    setExportingId(row.id);
    try {
      const res = await base44.functions.invoke("exportEconomicImpactPDF", {
        assessment_id: row.id,
      });
      const data = res?.data || res;
      if (data instanceof Blob) {
        const url = URL.createObjectURL(data);
        const a = document.createElement("a");
        a.href = url;
        a.download = `Economic-Impact-${row.organization_name || row.id}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      } else if (data?.file_url) {
        window.open(data.file_url, "_blank");
      }
    } finally {
      setExportingId(null);
    }
  };

  const parse = (row) => {
    try { return row.economic_impact_report ? JSON.parse(row.economic_impact_report) : null; } catch { return null; }
  };

  const filtered = rows.filter((r) => {
    if (!query) return true;
    const q = query.toLowerCase();
    return (
      (r.organization_name || "").toLowerCase().includes(q) ||
      (r.system_product_name || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-full p-6 md:p-8 bg-slate-950">
      <div className="max-w-7xl mx-auto space-y-5">
        <div className="flex items-center gap-3 pb-3 border-b border-slate-800">
          <DollarSign className="w-6 h-6 text-emerald-400" />
          <div>
            <h1 className="text-xl font-bold text-slate-100">Economic Impact Analyses</h1>
            <p className="text-xs text-slate-400">
              All economic impact analyses ever run. Export individual analyses as PDFs.
            </p>
          </div>
        </div>

        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search organization or system..."
            className="pl-9 bg-slate-900 border-slate-700 text-slate-100"
          />
        </div>

        <Card className="bg-slate-900/50 border-slate-800">
          <CardHeader className="pb-3">
            <CardTitle className="text-slate-100 text-sm">
              {filtered.length} analys{filtered.length === 1 ? "is" : "es"}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-10 flex justify-center">
                <Loader2 className="w-5 h-5 text-emerald-400 animate-spin" />
              </div>
            ) : filtered.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">
                No economic impact analyses have been run yet. Run an analysis from the Enterprise
                Dashboard.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-900/70 text-[11px] uppercase tracking-wide text-slate-400">
                    <tr>
                      <th className="text-left py-2.5 px-4">Organization</th>
                      <th className="text-left py-2.5 px-4">System</th>
                      <th className="text-right py-2.5 px-4">Annual Loss</th>
                      <th className="text-right py-2.5 px-4">Monthly</th>
                      <th className="text-left py-2.5 px-4">Dominant Driver</th>
                      <th className="text-left py-2.5 px-4">Confidence</th>
                      <th className="text-left py-2.5 px-4">Generated</th>
                      <th className="text-right py-2.5 px-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((row) => {
                      const r = parse(row);
                      const snap = r?.impact_snapshot;
                      const conf = r?.analysis?.confidence_level;
                      const dom = snap?.dominant_loss;
                      return (
                        <tr key={row.id} className="border-t border-slate-800 hover:bg-slate-800/30">
                          <td className="py-3 px-4 text-slate-100 font-medium">
                            {row.organization_name || "—"}
                          </td>
                          <td className="py-3 px-4 text-slate-300">
                            {row.system_product_name || "—"}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-red-300 font-semibold">
                            {formatUSD(snap?.annual)}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-slate-300">
                            {formatUSD(snap?.monthly)}
                          </td>
                          <td className="py-3 px-4 text-slate-400 text-xs">
                            {dom || "—"}
                          </td>
                          <td className="py-3 px-4">
                            {conf ? (
                              <Badge className="bg-slate-800 text-slate-200 border-slate-700 text-[10px]">
                                {conf}
                              </Badge>
                            ) : "—"}
                          </td>
                          <td className="py-3 px-4 text-slate-400 text-xs">
                            {row.economic_impact_report_at
                              ? new Date(row.economic_impact_report_at).toLocaleDateString()
                              : "—"}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => navigate(`/economic-impact-analysis/${row.id}`)}
                                className="text-xs text-slate-300 hover:text-slate-100"
                              >
                                <ExternalLink className="w-3 h-3 mr-1" /> View
                              </Button>
                              <Button
                                size="sm"
                                onClick={() => handleExport(row)}
                                disabled={exportingId === row.id}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs disabled:opacity-50"
                              >
                                {exportingId === row.id ? (
                                  <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                                ) : (
                                  <Download className="w-3 h-3 mr-1" />
                                )}
                                PDF
                              </Button>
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