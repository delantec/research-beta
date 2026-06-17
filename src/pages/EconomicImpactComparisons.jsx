import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import {
  Scale, Plus, Loader2, Download, ExternalLink, AlertTriangle, X,
} from "lucide-react";

const PROGRESS_STAGES = [
  { at: 0, label: "Loading platform data..." },
  { at: 20, label: "Normalizing economic impact reports..." },
  { at: 45, label: "Comparing platforms side-by-side..." },
  { at: 70, label: "Running consistency & accuracy check..." },
  { at: 90, label: "Finalizing comparison..." },
];
const stageLabel = (p) => {
  let l = PROGRESS_STAGES[0].label;
  for (const s of PROGRESS_STAGES) if (p >= s.at) l = s.label;
  return l;
};

export default function EconomicImpactComparisons() {
  const navigate = useNavigate();
  const [comparisons, setComparisons] = useState([]);
  const [available, setAvailable] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showBuilder, setShowBuilder] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [selected, setSelected] = useState([]);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);
  const [exportingId, setExportingId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const [comps, assessments] = await Promise.all([
        base44.entities.EconomicImpactComparison.list("-generated_at", 100),
        base44.entities.Assessment.filter(
          { is_enterprise: true },
          "-economic_impact_report_at",
          200,
        ),
      ]);
      if (!cancelled) {
        setComparisons(comps || []);
        setAvailable((assessments || []).filter((a) => a.economic_impact_report));
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const toggle = (id) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const runProgress = () => {
    setProgress(2);
    const t = setInterval(() => {
      setProgress((p) => (p >= 90 ? p : Math.min(90, p + (p < 40 ? 3 : p < 70 ? 2 : 1))));
    }, 600);
    return t;
  };

  const handleRun = async () => {
    setError(null);
    if (!title.trim()) return setError("Please give the comparison a title.");
    if (selected.length < 2) return setError("Select at least 2 platforms to compare.");
    setRunning(true);
    const timer = runProgress();
    try {
      const res = await base44.functions.invoke("runEconomicImpactComparison", {
        title: title.trim(),
        description: description.trim(),
        assessment_ids: selected,
      });
      if (res.data?.error) throw new Error(res.data.error);
      clearInterval(timer);
      setProgress(100);
      // Refresh list and navigate
      const comps = await base44.entities.EconomicImpactComparison.list("-generated_at", 100);
      setComparisons(comps || []);
      setShowBuilder(false);
      setTitle("");
      setDescription("");
      setSelected([]);
      if (res.data?.comparison_id) navigate(`/economic-impact-comparison/${res.data.comparison_id}`);
    } catch (e) {
      clearInterval(timer);
      setError(e.message || "Comparison failed");
    } finally {
      setRunning(false);
      setTimeout(() => setProgress(0), 800);
    }
  };

  const handleExport = async (comp) => {
    setExportingId(comp.id);
    try {
      const res = await base44.functions.invoke("exportEconomicImpactComparisonPDF", {
        comparison_id: comp.id,
      });
      const data = res?.data || res;
      if (data instanceof Blob) {
        const url = URL.createObjectURL(data);
        const a = document.createElement("a");
        a.href = url;
        a.download = `Economic-Impact-Comparison-${comp.title || comp.id}.pdf`;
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

  const selectedPlatforms = useMemo(
    () => available.filter((a) => selected.includes(a.id)),
    [available, selected],
  );

  return (
    <div className="min-h-full p-6 md:p-8 bg-slate-950">
      <div className="max-w-7xl mx-auto space-y-5">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <Scale className="w-6 h-6 text-purple-400" />
            <div>
              <h1 className="text-xl font-bold text-slate-100">Economic Impact Comparisons</h1>
              <p className="text-xs text-slate-400">
                Compare platforms side-by-side. Each comparison is scored by C.A.S. for accuracy
                and consistency.
              </p>
            </div>
          </div>
          <Button
            onClick={() => setShowBuilder((v) => !v)}
            className="bg-purple-600 hover:bg-purple-700 text-white"
          >
            <Plus className="w-4 h-4 mr-1" />
            New Comparison
          </Button>
        </div>

        {showBuilder && (
          <Card className="bg-slate-900/50 border-purple-700/50">
            <CardHeader className="flex flex-row items-start justify-between">
              <CardTitle className="text-slate-100 text-sm">Build a Comparison</CardTitle>
              <button
                onClick={() => setShowBuilder(false)}
                className="text-slate-500 hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-xs text-slate-400 mb-1 block">Title</label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. TikTok vs Instagram - Q2 2026"
                  className="bg-slate-950 border-slate-700 text-slate-100"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-1 block">
                  Context (optional)
                </label>
                <Textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What is this comparison for?"
                  className="bg-slate-950 border-slate-700 text-slate-100 min-h-[60px]"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400 mb-2 block">
                  Select platforms ({selected.length} selected, minimum 2)
                </label>
                {available.length === 0 ? (
                  <p className="text-sm text-slate-500 italic p-4">
                    No platforms with economic impact analyses available. Run analyses from the
                    Enterprise Dashboard first.
                  </p>
                ) : (
                  <div className="max-h-72 overflow-y-auto border border-slate-800 rounded-lg divide-y divide-slate-800">
                    {available.map((a) => {
                      const checked = selected.includes(a.id);
                      let snap = null;
                      try {
                        snap = a.economic_impact_report
                          ? JSON.parse(a.economic_impact_report).impact_snapshot
                          : null;
                      } catch { /* */ }
                      return (
                        <label
                          key={a.id}
                          className={`flex items-center gap-3 p-3 cursor-pointer hover:bg-slate-800/40 ${
                            checked ? "bg-purple-950/30" : ""
                          }`}
                        >
                          <Checkbox checked={checked} onCheckedChange={() => toggle(a.id)} />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-slate-100 font-medium truncate">
                              {a.organization_name}
                            </p>
                            <p className="text-xs text-slate-500 truncate">
                              {a.system_product_name}
                            </p>
                          </div>
                          {snap?.annual != null && (
                            <span className="text-xs text-red-300 tabular-nums">
                              {Number(snap.annual).toLocaleString("en-US", {
                                style: "currency",
                                currency: "USD",
                                maximumFractionDigits: 0,
                              })}{" "}
                              /yr
                            </span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              {selectedPlatforms.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {selectedPlatforms.map((p) => (
                    <Badge
                      key={p.id}
                      className="bg-purple-900/40 text-purple-200 border-purple-700"
                    >
                      {p.organization_name}
                    </Badge>
                  ))}
                </div>
              )}

              {running && (
                <div className="p-3 rounded-lg bg-slate-900/60 border border-purple-800/50">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs text-slate-300 flex items-center gap-2">
                      <Loader2 className="w-3.5 h-3.5 text-purple-400 animate-spin" />
                      {stageLabel(progress)}
                    </p>
                    <p className="text-xs font-semibold text-purple-300 tabular-nums">
                      {Math.round(progress)}%
                    </p>
                  </div>
                  <Progress value={progress} className="h-2 bg-slate-800" />
                </div>
              )}

              {error && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-red-900/30 border border-red-800 text-xs text-red-200">
                  <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <Button
                onClick={handleRun}
                disabled={running || selected.length < 2 || !title.trim()}
                className="bg-purple-600 hover:bg-purple-700 text-white disabled:opacity-50"
              >
                {running ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Comparing...
                  </>
                ) : (
                  "Run Comparison"
                )}
              </Button>
            </CardContent>
          </Card>
        )}

        <Card className="bg-slate-900/50 border-slate-800">
          <CardHeader className="pb-3">
            <CardTitle className="text-slate-100 text-sm">
              {comparisons.length} saved comparison{comparisons.length === 1 ? "" : "s"}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-10 flex justify-center">
                <Loader2 className="w-5 h-5 text-purple-400 animate-spin" />
              </div>
            ) : comparisons.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">
                No comparisons yet. Click "New Comparison" to build one.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-900/70 text-[11px] uppercase tracking-wide text-slate-400">
                    <tr>
                      <th className="text-left py-2.5 px-4">Title</th>
                      <th className="text-left py-2.5 px-4">Platforms</th>
                      <th className="text-left py-2.5 px-4">Winner</th>
                      <th className="text-left py-2.5 px-4">Consistency</th>
                      <th className="text-left py-2.5 px-4">Generated</th>
                      <th className="text-right py-2.5 px-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparisons.map((c) => {
                      let r = null;
                      try { r = c.comparison_report ? JSON.parse(c.comparison_report) : null; } catch { /* */ }
                      const a = r?.analysis;
                      const winnerLine = (a?.overall_winner || "").split(".")[0];
                      const consistency = a?.consistency_and_accuracy_check?.overall_rating;
                      return (
                        <tr
                          key={c.id}
                          className="border-t border-slate-800 hover:bg-slate-800/30"
                        >
                          <td className="py-3 px-4">
                            <button
                              onClick={() => navigate(`/economic-impact-comparison/${c.id}`)}
                              className="text-left text-slate-100 hover:text-purple-300 font-medium"
                            >
                              {c.title}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-slate-400 text-xs">
                            {(c.assessment_ids || []).length} platforms
                          </td>
                          <td className="py-3 px-4 text-slate-300 text-xs truncate max-w-[200px]">
                            {winnerLine || "—"}
                          </td>
                          <td className="py-3 px-4">
                            {consistency ? (
                              <Badge className="bg-slate-800 text-slate-200 border-slate-700 text-[10px]">
                                {consistency}
                              </Badge>
                            ) : "—"}
                          </td>
                          <td className="py-3 px-4 text-slate-400 text-xs">
                            {c.generated_at
                              ? new Date(c.generated_at).toLocaleDateString()
                              : "—"}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => navigate(`/economic-impact-comparison/${c.id}`)}
                                className="text-xs text-slate-300 hover:text-slate-100"
                              >
                                <ExternalLink className="w-3 h-3 mr-1" /> View
                              </Button>
                              <Button
                                size="sm"
                                onClick={() => handleExport(c)}
                                disabled={exportingId === c.id}
                                className="bg-purple-600 hover:bg-purple-700 text-white text-xs"
                              >
                                {exportingId === c.id ? (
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