import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  GitCompare, Download, RefreshCw, AlertTriangle, ShieldCheck,
  TrendingUp, Activity, Users, Flag, ShieldAlert, Wrench, Loader2, Plus, X,
} from "lucide-react";
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, Legend,
} from "recharts";
import { useToast } from "@/components/ui/use-toast";
import { getEligibleTier } from "@/lib/casRules";
import NarrativePanel from "@/components/shared/NarrativePanel";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import ComparisonContextPanel from "@/components/comparison/ComparisonContextPanel";

function parseSafe(str) {
  if (!str) return null;
  try { return JSON.parse(str); } catch { return null; }
}

const SLOT_COLORS = [
  { accent: "border-indigo-400 dark:border-indigo-500", header: "bg-gradient-to-br from-indigo-50 to-blue-50 dark:from-indigo-900/30 dark:to-blue-900/30", label: "text-indigo-600 dark:text-indigo-400", bar: "#6366f1", radar: "#6366f1", letter: "A" },
  { accent: "border-violet-400 dark:border-violet-500", header: "bg-gradient-to-br from-violet-50 to-purple-50 dark:from-violet-900/30 dark:to-purple-900/30", label: "text-violet-600 dark:text-violet-400", bar: "#a855f7", radar: "#a855f7", letter: "B" },
  { accent: "border-emerald-400 dark:border-emerald-500", header: "bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-900/30 dark:to-teal-900/30", label: "text-emerald-600 dark:text-emerald-400", bar: "#10b981", radar: "#10b981", letter: "C" },
  { accent: "border-amber-400 dark:border-amber-500", header: "bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-900/30 dark:to-orange-900/30", label: "text-amber-600 dark:text-amber-400", bar: "#f59e0b", radar: "#f59e0b", letter: "D" },
];

const STATUS_COLORS = {
  draft: "bg-slate-100 text-slate-600",
  scoring: "bg-blue-100 text-blue-700",
  certified: "bg-emerald-100 text-emerald-700",
  denied: "bg-red-100 text-red-700",
  pending_approval: "bg-amber-100 text-amber-700",
  in_review: "bg-indigo-100 text-indigo-700",
};

const TIER_COLORS = {
  Bronze: "text-amber-700 bg-amber-50 border-amber-200",
  Silver: "text-slate-600 bg-slate-100 border-slate-300",
  Gold: "text-yellow-700 bg-yellow-50 border-yellow-200",
  Platinum: "text-indigo-700 bg-indigo-50 border-indigo-200",
};

function AssessmentCard({ data, slotIndex, onRemove }) {
  const color = SLOT_COLORS[slotIndex];
  const { assessment, scores, sia } = data;

  if (!assessment) return (
    <div className={`flex-1 min-w-[240px] flex items-center justify-center p-10 bg-slate-50 dark:bg-slate-800 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-xl text-slate-400 text-sm`}>
      Select an assessment
    </div>
  );

  const aea = scores?.find(s => s.form_type === "AEA");
  const ais = scores?.find(s => s.form_type === "AIS");
  const spi = scores?.find(s => s.form_type === "SPI");
  const tier = getEligibleTier(aea?.total ?? null, ais?.total ?? null, spi?.total ?? null);
  const statusColor = STATUS_COLORS[assessment.status] || "bg-slate-100 text-slate-600";
  const tierColor = tier ? TIER_COLORS[tier] : null;

  const aio = parseSafe(sia?.aio_findings);
  const ddio = parseSafe(sia?.ddio_flags) || [];
  const rsio = parseSafe(sia?.rsio_flags) || [];
  const tre = parseSafe(sia?.tre_fixes) || [];

  return (
    <div className={`flex-1 min-w-[240px] border-2 ${color.accent} rounded-xl overflow-hidden`}>
      <div className={`p-4 ${color.header}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className={`text-xs font-bold uppercase tracking-wide ${color.label}`}>Assessment {color.letter}</p>
            <p className="font-bold text-slate-800 dark:text-slate-100 text-sm mt-0.5 truncate">{assessment.organization_name}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{assessment.system_product_name}</p>
          </div>
          <div className="flex flex-col items-end gap-1">
            <Badge className={`text-xs ${statusColor}`}>{assessment.status?.replace(/_/g, " ")}</Badge>
            {tier && <Badge className={`text-xs border ${tierColor}`}>{tier}</Badge>}
          </div>
        </div>
        <p className="text-xs text-slate-400 dark:text-slate-500 mt-2">{assessment.assessment_type} · {assessment.primary_url}</p>
      </div>
      <div className="p-4 space-y-3">
        <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">CAS Scores</p>
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: "AEA", val: aea?.total, color: "text-amber-600" },
            { label: "AIS", val: ais?.total, color: "text-violet-600" },
            { label: "SPI", val: spi?.total, color: "text-emerald-600" },
          ].map(({ label, val, color: c }) => (
            <div key={label} className="text-center p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg">
              <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
              <p className={`text-lg font-bold ${c}`}>{val != null ? val.toFixed(1) : "—"}</p>
            </div>
          ))}
        </div>
        {sia && (
          <>
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mt-2">SIA Flags</p>
            <div className="flex flex-wrap gap-2">
              <span className="flex items-center gap-1 text-xs text-violet-600 dark:text-violet-400 font-semibold"><Users className="w-3 h-3" /> AIO: {aio?.triggers?.length || 0}</span>
              <span className="flex items-center gap-1 text-xs text-orange-600 dark:text-orange-400 font-semibold"><Flag className="w-3 h-3" /> DDIO: {ddio.length}</span>
              <span className="flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400 font-semibold"><ShieldAlert className="w-3 h-3" /> RSIO: {rsio.length}</span>
              <span className="flex items-center gap-1 text-xs text-teal-600 dark:text-teal-400 font-semibold"><Wrench className="w-3 h-3" /> TRE: {tre.length}</span>
            </div>
          </>
        )}
        <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mt-2">Scope</p>
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">{assessment.scope_description || "No scope defined."}</p>
      </div>
    </div>
  );
}

export default function ComparisonDashboard() {
  const [assessments, setAssessments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const { toast } = useToast();

  // Up to 4 slots: each has a selectedId + loaded data
  const [slots, setSlots] = useState([
    { id: "slot-0", selectedId: "", data: { assessment: null, scores: [], sia: null }, loading: false },
    { id: "slot-1", selectedId: "", data: { assessment: null, scores: [], sia: null }, loading: false },
  ]);

  useEffect(() => {
    base44.entities.Assessment.list("-updated_date", 100).then(setAssessments).finally(() => setLoading(false));
  }, []);

  const loadSlotData = async (slotIndex, assessmentId) => {
    setSlots(prev => prev.map((s, i) => i === slotIndex ? { ...s, selectedId: assessmentId, loading: true } : s));
    if (!assessmentId) {
      setSlots(prev => prev.map((s, i) => i === slotIndex ? { ...s, selectedId: "", data: { assessment: null, scores: [], sia: null }, loading: false } : s));
      return;
    }
    const [asmList, scores, siaRecs] = await Promise.all([
      base44.entities.Assessment.filter({ id: assessmentId }),
      base44.entities.Score.filter({ assessment_id: assessmentId }),
      base44.entities.SIARecord.filter({ assessment_id: assessmentId }),
    ]);
    setSlots(prev => prev.map((s, i) => i === slotIndex
      ? { ...s, loading: false, data: { assessment: asmList[0] || null, scores, sia: siaRecs[0] || null } }
      : s
    ));
  };

  const addSlot = () => {
    if (slots.length >= 4) return;
    setSlots(prev => [...prev, { id: `slot-${Date.now()}`, selectedId: "", data: { assessment: null, scores: [], sia: null }, loading: false }]);
  };

  const removeSlot = (index) => {
    if (slots.length <= 2) return;
    setSlots(prev => prev.filter((_, i) => i !== index));
  };

  const getScore = (scores, type) => scores?.find(s => s.form_type === type);

  const activeSlots = slots.filter(s => s.data.assessment);
  const enoughSelected = activeSlots.length >= 2;

  // Build chart data from active slots
  const barData = [
    { name: "AEA", ...Object.fromEntries(activeSlots.map((s, i) => [SLOT_COLORS[slots.indexOf(s)].letter, getScore(s.data.scores, "AEA")?.total ?? 0])) },
    { name: "AIS", ...Object.fromEntries(activeSlots.map((s, i) => [SLOT_COLORS[slots.indexOf(s)].letter, getScore(s.data.scores, "AIS")?.total ?? 0])) },
    { name: "SPI", ...Object.fromEntries(activeSlots.map((s, i) => [SLOT_COLORS[slots.indexOf(s)].letter, getScore(s.data.scores, "SPI")?.total ?? 0])) },
  ];

  const radarData = [
    { metric: "AEA", ...Object.fromEntries(activeSlots.map(s => [SLOT_COLORS[slots.indexOf(s)].letter, getScore(s.data.scores, "AEA")?.total ?? 0])) },
    { metric: "AIS", ...Object.fromEntries(activeSlots.map(s => [SLOT_COLORS[slots.indexOf(s)].letter, getScore(s.data.scores, "AIS")?.total ?? 0])) },
    { metric: "SPI", ...Object.fromEntries(activeSlots.map(s => [SLOT_COLORS[slots.indexOf(s)].letter, getScore(s.data.scores, "SPI")?.total ?? 0])) },
    { metric: "AIO Flags", ...Object.fromEntries(activeSlots.map(s => [SLOT_COLORS[slots.indexOf(s)].letter, parseSafe(s.data.sia?.aio_findings)?.triggers?.length ?? 0])) },
    { metric: "DDIO", ...Object.fromEntries(activeSlots.map(s => [SLOT_COLORS[slots.indexOf(s)].letter, (parseSafe(s.data.sia?.ddio_flags) || []).length])) },
    { metric: "RSIO", ...Object.fromEntries(activeSlots.map(s => [SLOT_COLORS[slots.indexOf(s)].letter, (parseSafe(s.data.sia?.rsio_flags) || []).length])) },
  ];

  const handleExport = async () => {
    if (!enoughSelected) {
      toast({ title: "Select at least 2 assessments", variant: "destructive" });
      return;
    }
    setExporting(true);
    try {
      const names = activeSlots.map(s => s.data.assessment.organization_name);

      const scoreRows = activeSlots.map(s => {
        const aeaT = getScore(s.data.scores, "AEA")?.total;
        const aisT = getScore(s.data.scores, "AIS")?.total;
        const spiT = getScore(s.data.scores, "SPI")?.total;
        const tier = getEligibleTier(aeaT ?? null, aisT ?? null, spiT ?? null);
        const letter = SLOT_COLORS[slots.indexOf(s)].letter;
        return `Assessment ${letter}: ${s.data.assessment.organization_name} — AEA: ${aeaT ?? "N/A"}, AIS: ${aisT ?? "N/A"}, SPI: ${spiT ?? "N/A"}, Tier: ${tier || "None"}`;
      }).join("\n");

      const summary = await base44.integrations.Core.InvokeLLM({
        prompt: `You are a CAS expert. Compare these ${activeSlots.length} platform assessments:\n\n${scoreRows}\n\nProvide: executive_overview, comparative_summary, key_differences (array of strings), recommendation.`,
        response_json_schema: {
          type: "object",
          properties: {
            title: { type: "string" },
            executive_overview: { type: "string" },
            comparative_summary: { type: "string" },
            key_differences: { type: "array", items: { type: "string" } },
            recommendation: { type: "string" },
          },
        },
      });

      const scoreTableRows = activeSlots.map(s => {
        const letter = SLOT_COLORS[slots.indexOf(s)].letter;
        const aeaT = getScore(s.data.scores, "AEA")?.total;
        const aisT = getScore(s.data.scores, "AIS")?.total;
        const spiT = getScore(s.data.scores, "SPI")?.total;
        const tier = getEligibleTier(aeaT ?? null, aisT ?? null, spiT ?? null);
        return `<tr><td><strong>${letter}</strong></td><td>${s.data.assessment.organization_name}</td><td>${aeaT?.toFixed(1) ?? "—"}</td><td>${aisT?.toFixed(1) ?? "—"}</td><td>${spiT?.toFixed(1) ?? "—"}</td><td>${tier || "—"}</td></tr>`;
      }).join("");

      const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>CAS Comparison Report</title>
<style>* { margin:0;padding:0;box-sizing:border-box; } body { font-family: Arial, sans-serif; color: #1e293b; line-height: 1.6; padding: 40px; }
h1 { color: #4f46e5; border-bottom: 2px solid #e2e8f0; padding-bottom: 12px; margin-bottom: 16px; font-size: 22px; }
h2 { color: #334155; margin: 20px 0 10px; font-size: 14px; }
p { margin-bottom: 10px; font-size: 12px; }
ul { padding-left: 18px; margin-bottom: 12px; } li { margin: 4px 0; font-size: 12px; }
table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 11px; }
th, td { padding: 8px 10px; border: 1px solid #e2e8f0; text-align: center; }
th { background: #f8fafc; font-weight: 600; }
.meta { color: #64748b; font-size: 11px; margin-bottom: 20px; }
.disclaimer { background: #fef3c7; border: 1px solid #fbbf24; border-radius: 4px; padding: 10px; font-size: 11px; margin-top: 24px; color: #92400e; }
</style></head><body>
<h1>${summary.title || "CAS Multi-Platform Comparison Report"}</h1>
<p class="meta">Generated: ${new Date().toLocaleString()} · Cognitive Attentional Standard (CAS) Platform · ${activeSlots.length} platforms compared</p>
<h2>Score Comparison</h2>
<table><tr><th>Slot</th><th>Organization</th><th>AEA</th><th>AIS</th><th>SPI</th><th>Tier</th></tr>${scoreTableRows}</table>
<h2>Executive Overview</h2><p>${summary.executive_overview}</p>
<h2>Comparative Summary</h2><p>${summary.comparative_summary}</p>
<h2>Key Differences</h2><ul>${(summary.key_differences || []).map(d => `<li>${d}</li>`).join("")}</ul>
<h2>Recommendation</h2><p>${summary.recommendation}</p>
<div class="disclaimer">This report is generated by the CAS platform for internal expert review. It does not constitute formal CAS certification or regulatory determination.</div>
</body></html>`;

      const element = document.createElement("div");
      element.innerHTML = html;
      element.style.cssText = "position:fixed;left:-9999px;top:0;width:800px;";
      document.body.appendChild(element);
      const canvas = await html2canvas(element, { scale: 2, useCORS: true });
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const imgData = canvas.toDataURL("image/png");
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
      let heightLeft = pdfHeight;
      let position = 0;
      pdf.addImage(imgData, "PNG", 0, position, pdfWidth, pdfHeight);
      heightLeft -= pdf.internal.pageSize.getHeight();
      while (heightLeft >= 0) {
        position = heightLeft - pdfHeight;
        pdf.addPage();
        pdf.addImage(imgData, "PNG", 0, position, pdfWidth, pdfHeight);
        heightLeft -= pdf.internal.pageSize.getHeight();
      }
      pdf.save(`CAS_Comparison_${names.map(n => n.replace(/\s+/g, "_")).join("_vs_")}.pdf`);
      document.body.removeChild(element);
      toast({ title: "Report exported successfully." });
    } catch (err) {
      toast({ title: "Export failed", description: err.message, variant: "destructive" });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <GitCompare className="w-6 h-6 text-indigo-600" /> Assessment Comparison
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">Compare up to 4 assessments side by side</p>
        </div>
        <div className="flex items-center gap-2">
          {slots.length < 4 && (
            <Button variant="outline" onClick={addSlot} className="gap-2 text-sm">
              <Plus className="w-4 h-4" /> Add Platform
            </Button>
          )}
          <Button
            onClick={handleExport}
            disabled={!enoughSelected || exporting}
            className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2"
          >
            {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            Export Report
          </Button>
        </div>
      </div>

      {/* Selectors */}
      <div className={`grid gap-3 ${slots.length === 2 ? "grid-cols-1 sm:grid-cols-2" : slots.length === 3 ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-2 lg:grid-cols-4"}`}>
        {slots.map((slot, index) => {
          const color = SLOT_COLORS[index];
          return (
            <div key={slot.id} className={`p-3 border-2 ${color.accent} rounded-xl bg-white dark:bg-slate-900`}>
              <div className="flex items-center justify-between mb-2">
                <p className={`text-xs font-bold uppercase tracking-wide ${color.label}`}>Assessment {color.letter}</p>
                {slots.length > 2 && (
                  <button onClick={() => removeSlot(index)} className="text-slate-400 hover:text-red-500 transition-colors">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <Select value={slot.selectedId} onValueChange={(val) => loadSlotData(index, val)}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={loading ? "Loading…" : "Select an assessment…"} />
                </SelectTrigger>
                <SelectContent>
                  {assessments.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.organization_name} — {a.system_product_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          );
        })}
      </div>

      {/* Side-by-side cards */}
      <div className="flex gap-4 flex-wrap">
        {slots.map((slot, index) => (
          slot.loading
            ? <div key={slot.id} className="flex-1 min-w-[240px] flex items-center justify-center py-16 text-slate-400"><RefreshCw className="w-5 h-5 animate-spin mr-2" /> Loading…</div>
            : <AssessmentCard key={slot.id} data={slot.data} slotIndex={index} onRemove={() => removeSlot(index)} />
        ))}
      </div>

      {/* Score comparison table */}
      {enoughSelected && (
        <Card className="border border-slate-200 dark:border-slate-700">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
              <Activity className="w-4 h-4 text-indigo-500" /> Score Comparison Table
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700">
                    <th className="text-left py-2 px-3 text-xs text-slate-500 dark:text-slate-400 font-semibold uppercase">Metric</th>
                    {activeSlots.map(s => {
                      const letter = SLOT_COLORS[slots.indexOf(s)].letter;
                      const color = SLOT_COLORS[slots.indexOf(s)].label;
                      return <th key={s.id} className={`text-center py-2 px-3 text-xs font-bold uppercase ${color}`}>{letter} — {s.data.assessment?.organization_name}</th>;
                    })}
                  </tr>
                </thead>
                <tbody>
                  {[
                    { label: "AEA Score", getValue: s => getScore(s.data.scores, "AEA")?.total, higherBetter: false },
                    { label: "AIS Score", getValue: s => getScore(s.data.scores, "AIS")?.total, higherBetter: false },
                    { label: "SPI Score", getValue: s => getScore(s.data.scores, "SPI")?.total, higherBetter: true },
                    { label: "AIO Flags", getValue: s => parseSafe(s.data.sia?.aio_findings)?.triggers?.length ?? 0, higherBetter: false },
                    { label: "DDIO Flags", getValue: s => (parseSafe(s.data.sia?.ddio_flags) || []).length, higherBetter: false },
                    { label: "RSIO Flags", getValue: s => (parseSafe(s.data.sia?.rsio_flags) || []).length, higherBetter: false },
                    { label: "TRE Fixes", getValue: s => (parseSafe(s.data.sia?.tre_fixes) || []).length, higherBetter: true },
                    { label: "CAS Tier", getValue: s => { const a = getScore(s.data.scores,"AEA")?.total; const b = getScore(s.data.scores,"AIS")?.total; const c = getScore(s.data.scores,"SPI")?.total; return getEligibleTier(a??null,b??null,c??null) || "—"; }, higherBetter: true, isText: true },
                  ].map(({ label, getValue, higherBetter, isText }) => {
                    const values = activeSlots.map(s => getValue(s));
                    const nums = values.filter(v => typeof v === "number");
                    const best = nums.length ? (higherBetter ? Math.max(...nums) : Math.min(...nums)) : null;
                    return (
                      <tr key={label} className="border-b border-slate-100 dark:border-slate-800 last:border-0">
                        <td className="py-2 px-3 text-xs text-slate-500 dark:text-slate-400 font-medium">{label}</td>
                        {activeSlots.map(s => {
                          const val = getValue(s);
                          const isBest = !isText && typeof val === "number" && val === best;
                          return (
                            <td key={s.id} className={`py-2 px-3 text-center text-sm font-semibold ${isBest ? "text-emerald-600 dark:text-emerald-400" : "text-slate-700 dark:text-slate-200"}`}>
                              {typeof val === "number" ? val.toFixed ? val.toFixed(1) : val : val}
                              {isBest && <span className="ml-1 text-xs">✓</span>}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Charts */}
      {enoughSelected && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="border border-slate-200 dark:border-slate-700">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-indigo-500" /> CAS Score Bar Chart
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={barData} margin={{ left: 0, right: 10 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend iconSize={10} />
                  {activeSlots.map(s => {
                    const idx = slots.indexOf(s);
                    const c = SLOT_COLORS[idx];
                    return <Bar key={c.letter} dataKey={c.letter} name={s.data.assessment?.organization_name || c.letter} fill={c.bar} radius={[4, 4, 0, 0]} />;
                  })}
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="border border-slate-200 dark:border-slate-700">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-violet-500" /> Multi-Dimension Radar
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <RadarChart data={radarData}>
                  <PolarGrid />
                  <PolarAngleAxis dataKey="metric" tick={{ fontSize: 10 }} />
                  <PolarRadiusAxis tick={{ fontSize: 9 }} />
                  {activeSlots.map(s => {
                    const idx = slots.indexOf(s);
                    const c = SLOT_COLORS[idx];
                    return <Radar key={c.letter} name={s.data.assessment?.organization_name || c.letter} dataKey={c.letter} stroke={c.radar} fill={c.radar} fillOpacity={0.2} />;
                  })}
                  <Legend iconSize={10} />
                  <Tooltip />
                </RadarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Context panel — only works for exactly 2 active */}
      {activeSlots.length === 2 && (
        <ComparisonContextPanel dataA={activeSlots[0].data} dataB={activeSlots[1].data} />
      )}

      {enoughSelected && (
        <NarrativePanel title="Understanding Your Comparison Results">
          <p>This dashboard places up to 4 CAS assessments side by side. Green-highlighted values indicate the best-performing platform for that metric (✓). AEA and AIS are lower-is-better; SPI is higher-is-better.</p>
        </NarrativePanel>
      )}

      {!enoughSelected && !loading && (
        <div className="flex flex-col items-center justify-center py-20 text-slate-400 dark:text-slate-500">
          <GitCompare className="w-12 h-12 mb-3 opacity-25" />
          <p className="font-medium text-base">Select at least 2 assessments above to begin comparison</p>
          <p className="text-sm mt-1">Use "+ Add Platform" to compare up to 4 at once</p>
        </div>
      )}
    </div>
  );
}