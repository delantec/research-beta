import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  GitCompare, Download, RefreshCw, AlertTriangle, ShieldCheck,
  TrendingUp, Activity, Users, Flag, ShieldAlert, Wrench, Loader2,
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

function ScoreRow({ label, valA, valB, higherIsBetter = false }) {
  const a = valA ?? null;
  const b = valB ?? null;
  const diff = a !== null && b !== null ? a - b : null;
  const aBetter = diff !== null && (higherIsBetter ? diff > 0 : diff < 0);
  const bBetter = diff !== null && (higherIsBetter ? diff < 0 : diff > 0);
  return (
    <div className="grid grid-cols-3 gap-2 items-center py-2 border-b border-slate-100 dark:border-slate-700 last:border-0">
      <p className={`text-right text-sm font-semibold ${aBetter ? "text-emerald-600 dark:text-emerald-400" : "text-slate-700 dark:text-slate-200"}`}>
        {a !== null ? a.toFixed ? a.toFixed(1) : a : "—"}
      </p>
      <p className="text-center text-xs text-slate-500 dark:text-slate-400 font-medium">{label}</p>
      <p className={`text-left text-sm font-semibold ${bBetter ? "text-emerald-600 dark:text-emerald-400" : "text-slate-700 dark:text-slate-200"}`}>
        {b !== null ? b.toFixed ? b.toFixed(1) : b : "—"}
      </p>
    </div>
  );
}

function AssessmentCard({ assessment, scores, sia, side }) {
  if (!assessment) return (
    <div className="flex-1 flex items-center justify-center p-10 bg-slate-50 dark:bg-slate-800 border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-xl text-slate-400 text-sm">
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

  const accentColor = side === "A" ? "border-indigo-400 dark:border-indigo-500" : "border-violet-400 dark:border-violet-500";
  const headerBg = side === "A"
    ? "bg-gradient-to-br from-indigo-50 to-blue-50 dark:from-indigo-900/30 dark:to-blue-900/30"
    : "bg-gradient-to-br from-violet-50 to-purple-50 dark:from-violet-900/30 dark:to-purple-900/30";
  const labelColor = side === "A" ? "text-indigo-600 dark:text-indigo-400" : "text-violet-600 dark:text-violet-400";

  return (
    <div className={`flex-1 border-2 ${accentColor} rounded-xl overflow-hidden`}>
      {/* Header */}
      <div className={`p-4 ${headerBg}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className={`text-xs font-bold uppercase tracking-wide ${labelColor}`}>Assessment {side}</p>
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

      {/* Scores */}
      <div className="p-4 space-y-3">
        <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">CAS Scores</p>
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: "AEA", val: aea?.total, color: "text-amber-600" },
            { label: "AIS", val: ais?.total, color: "text-violet-600" },
            { label: "SPI", val: spi?.total, color: "text-emerald-600" },
          ].map(({ label, val, color }) => (
            <div key={label} className="text-center p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg">
              <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
              <p className={`text-lg font-bold ${color}`}>{val != null ? val.toFixed(1) : "—"}</p>
            </div>
          ))}
        </div>

        {/* SIA Flags */}
        {sia && (
          <>
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mt-2">SIA Flags</p>
            <div className="flex flex-wrap gap-2">
              <span className="flex items-center gap-1 text-xs text-violet-600 dark:text-violet-400 font-semibold">
                <Users className="w-3 h-3" /> AIO: {aio?.triggers?.length || 0}
              </span>
              <span className="flex items-center gap-1 text-xs text-orange-600 dark:text-orange-400 font-semibold">
                <Flag className="w-3 h-3" /> DDIO: {ddio.length}
              </span>
              <span className="flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400 font-semibold">
                <ShieldAlert className="w-3 h-3" /> RSIO: {rsio.length}
              </span>
              <span className="flex items-center gap-1 text-xs text-teal-600 dark:text-teal-400 font-semibold">
                <Wrench className="w-3 h-3" /> TRE: {tre.length}
              </span>
            </div>
          </>
        )}

        {/* Scope */}
        <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mt-2">Scope</p>
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">{assessment.scope_description || "No scope defined."}</p>
      </div>
    </div>
  );
}

export default function ComparisonDashboard() {
  const [assessments, setAssessments] = useState([]);
  const [selectedA, setSelectedA] = useState("");
  const [selectedB, setSelectedB] = useState("");
  const [dataA, setDataA] = useState({ assessment: null, scores: [], sia: null });
  const [dataB, setDataB] = useState({ assessment: null, scores: [], sia: null });
  const [loading, setLoading] = useState(true);
  const [loadingA, setLoadingA] = useState(false);
  const [loadingB, setLoadingB] = useState(false);
  const [exporting, setExporting] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    base44.entities.Assessment.list("-updated_date", 100).then(setAssessments).finally(() => setLoading(false));
  }, []);

  const loadSideData = async (assessmentId, setSideData, setLoadingState) => {
    if (!assessmentId) { setSideData({ assessment: null, scores: [], sia: null }); return; }
    setLoadingState(true);
    const [asmList, scores, siaRecs] = await Promise.all([
      base44.entities.Assessment.filter({ id: assessmentId }),
      base44.entities.Score.filter({ assessment_id: assessmentId }),
      base44.entities.SIARecord.filter({ assessment_id: assessmentId }),
    ]);
    setSideData({ assessment: asmList[0] || null, scores, sia: siaRecs[0] || null });
    setLoadingState(false);
  };

  useEffect(() => { loadSideData(selectedA, setDataA, setLoadingA); }, [selectedA]);
  useEffect(() => { loadSideData(selectedB, setDataB, setLoadingB); }, [selectedB]);

  const getScore = (scores, type) => scores?.find(s => s.form_type === type);

  const aeaA = getScore(dataA.scores, "AEA");
  const aisA = getScore(dataA.scores, "AIS");
  const spiA = getScore(dataA.scores, "SPI");
  const aeaB = getScore(dataB.scores, "AEA");
  const aisB = getScore(dataB.scores, "AIS");
  const spiB = getScore(dataB.scores, "SPI");

  const siaA = dataA.sia;
  const siaB = dataB.sia;

  const radarData = [
    { metric: "AEA", A: aeaA?.total ?? 0, B: aeaB?.total ?? 0 },
    { metric: "AIS", A: aisA?.total ?? 0, B: aisB?.total ?? 0 },
    { metric: "SPI", A: spiA?.total ?? 0, B: spiB?.total ?? 0 },
    { metric: "AIO Flags", A: parseSafe(siaA?.aio_findings)?.triggers?.length ?? 0, B: parseSafe(siaB?.aio_findings)?.triggers?.length ?? 0 },
    { metric: "DDIO", A: (parseSafe(siaA?.ddio_flags) || []).length, B: (parseSafe(siaB?.ddio_flags) || []).length },
    { metric: "RSIO", A: (parseSafe(siaA?.rsio_flags) || []).length, B: (parseSafe(siaB?.rsio_flags) || []).length },
  ];

  const barData = [
    { name: "AEA", A: aeaA?.total ?? 0, B: aeaB?.total ?? 0 },
    { name: "AIS", A: aisA?.total ?? 0, B: aisB?.total ?? 0 },
    { name: "SPI", A: spiA?.total ?? 0, B: spiB?.total ?? 0 },
  ];

  const handleExport = async () => {
    if (!dataA.assessment || !dataB.assessment) {
      toast({ title: "Select both assessments", description: "Please select two assessments to export.", variant: "destructive" });
      return;
    }
    setExporting(true);
    try {
      const orgA = dataA.assessment.organization_name;
      const orgB = dataB.assessment.organization_name;
      const tierA = getEligibleTier(aeaA?.total ?? null, aisA?.total ?? null, spiA?.total ?? null);
      const tierB = getEligibleTier(aeaB?.total ?? null, aisB?.total ?? null, spiB?.total ?? null);

      const summary = await base44.integrations.Core.InvokeLLM({
        prompt: `You are a Cognitive Attentional Standard (CAS) expert. Generate a detailed, highly informative CAS Assessment Comparison Report for assessors, regulators, or stakeholders reviewing two competing systems.

CONTEXT:
The CAS framework evaluates system design risk across three domains:
- AEA (Algorithm Extraction Assessment): Measures algorithmic attention-capture intensity. Range 0–100. LOWER is BETTER. 0–40=Excellent, 41–60=Good, 61–80=Fair, 81–100=Poor.
- AIS (Algorithm Inference/Surveillance): Measures surveillance depth & profile invasiveness. Range 0–100. LOWER is BETTER. 0–40=Strong Privacy, 41–60=Adequate, 61–80=Invasive, 81–100=Excessive.
- SPI (Subjective Impact Inquiry): Measures user safeguards & protection of vulnerable populations. Range 0–100. HIGHER is BETTER. 0–40=Weak, 41–60=Moderate, 61–80=Strong, 81–100=Excellent.
SIA Flags (AIO/DDIO/RSIO): Structural vulnerabilities identified. LOWER is BETTER. TRE=design fixes proposed.

TWO ASSESSMENTS TO COMPARE:

Assessment A: ${orgA} — ${dataA.assessment.system_product_name}
- URL: ${dataA.assessment.primary_url}
- Type: ${dataA.assessment.assessment_type}
- Status: ${dataA.assessment.status}
- Eligible Tier: ${tierA || "None"}
- AEA Score: ${aeaA?.total ?? "N/A"}
- AIS Score: ${aisA?.total ?? "N/A"}
- SPI Score: ${spiA?.total ?? "N/A"}
- SIA AIO Flags: ${parseSafe(siaA?.aio_findings)?.triggers?.length ?? 0}
- SIA DDIO Flags: ${(parseSafe(siaA?.ddio_flags) || []).length}
- SIA RSIO Flags: ${(parseSafe(siaA?.rsio_flags) || []).length}

Assessment B: ${orgB} — ${dataB.assessment.system_product_name}
- URL: ${dataB.assessment.primary_url}
- Type: ${dataB.assessment.assessment_type}
- Status: ${dataB.assessment.status}
- Eligible Tier: ${tierB || "None"}
- AEA Score: ${aeaB?.total ?? "N/A"}
- AIS Score: ${aisB?.total ?? "N/A"}
- SPI Score: ${spiB?.total ?? "N/A"}
- SIA AIO Flags: ${parseSafe(siaB?.aio_findings)?.triggers?.length ?? 0}
- SIA DDIO Flags: ${(parseSafe(siaB?.ddio_flags) || []).length}
- SIA RSIO Flags: ${(parseSafe(siaB?.rsio_flags) || []).length}

Write a DETAILED, THOROUGH comparison report with these exact sections:
1. Executive Overview: High-level summary of which system poses greater attention & privacy risks and why.
2. Algorithmic Extraction Risk: Analyze AEA scores—discuss attention-capture mechanisms, engagement drivers, algorithmic targeting intensity.
3. Surveillance & Privacy Risk: Analyze AIS scores—discuss data collection scope, profiling depth, user control mechanisms.
4. Safeguard Quality: Analyze SPI scores—discuss protections for minors, attention disorders, vulnerable populations.
5. Structural Vulnerabilities: Analyze SIA flags—discuss identified harm pathways (AIO=attention impact, DDIO=design defects, RSIO=rights/safety), TRE mitigation.
6. Comparative Risk Summary: Which system is riskier overall? For whom?
7. Key Differences: 5–7 bullet points highlighting the most material distinctions.
8. Recommendation: Which system should be prioritized for deployment/governance, and why?`,
        response_json_schema: {
          type: "object",
          properties: {
            title: { type: "string" },
            executive_overview: { type: "string" },
            extraction_risk: { type: "string" },
            surveillance_risk: { type: "string" },
            safeguard_quality: { type: "string" },
            structural_vulnerabilities: { type: "string" },
            comparative_summary: { type: "string" },
            key_differences: { type: "array", items: { type: "string" } },
            recommendation: { type: "string" },
          },
        },
      });

      // Build HTML for PDF
      const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>CAS Comparison Report</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: Arial, sans-serif; color: #1e293b; line-height: 1.6; }
  .page { page-break-after: always; padding: 40px; }
  h1 { color: #4f46e5; border-bottom: 2px solid #e2e8f0; padding-bottom: 12px; margin-bottom: 8px; font-size: 24px; }
  h2 { color: #334155; margin-top: 24px; margin-bottom: 12px; font-size: 16px; font-weight: bold; }
  h3 { color: #64748b; margin-top: 12px; margin-bottom: 8px; font-size: 13px; }
  p { margin-bottom: 12px; font-size: 12px; }
  .meta { color: #64748b; font-size: 11px; margin-bottom: 20px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin: 16px 0; }
  .card { border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px; background: #f8fafc; }
  .card h3 { margin: 0 0 6px; font-size: 11px; color: #64748b; }
  .score { font-size: 24px; font-weight: bold; color: #4f46e5; margin: 8px 0; }
  .label-a { border-top: 3px solid #6366f1; }
  .label-b { border-top: 3px solid #a855f7; }
  ul { padding-left: 18px; margin-bottom: 12px; }
  li { margin: 4px 0; font-size: 12px; }
  .disclaimer { background: #fef3c7; border: 1px solid #fbbf24; border-radius: 4px; padding: 10px; font-size: 11px; margin-top: 24px; color: #92400e; }
  .score-table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 11px; }
  .score-table th, .score-table td { padding: 8px 10px; border: 1px solid #e2e8f0; text-align: center; }
  .score-table th { background: #f8fafc; font-weight: 600; }
  small { font-size: 10px; color: #64748b; display: block; }
</style></head>
<body>
<div class="page">
<h1>${summary.title || "CAS Assessment Comparison Report"}</h1>
<p class="meta">Generated: ${new Date().toLocaleString()} · Cognitive Attentional Standard (CAS) Platform</p>

<div class="grid">
  <div class="card label-a">
    <h3>Assessment A</h3>
    <strong>${orgA}</strong>
    <small>${dataA.assessment.system_product_name} · ${dataA.assessment.assessment_type}</small>
    <small>${dataA.assessment.primary_url}</small>
    <div class="score">${tierA || "No Tier"}</div>
    <small>Eligible Tier</small>
  </div>
  <div class="card label-b">
    <h3>Assessment B</h3>
    <strong>${orgB}</strong>
    <small>${dataB.assessment.system_product_name} · ${dataB.assessment.assessment_type}</small>
    <small>${dataB.assessment.primary_url}</small>
    <div class="score">${tierB || "No Tier"}</div>
    <small>Eligible Tier</small>
  </div>
</div>

<h2>Framework & Context</h2>
<p><strong>The Cognitive Attentional Standard (CAS)</strong> is a comprehensive framework for evaluating system design risk in attention, surveillance, and user autonomy. This report compares two systems across three CAS domains:</p>
<ul>
  <li><strong>AEA (Algorithm Extraction Assessment):</strong> Measures algorithmic attention-capture intensity. LOWER is better. 0–40=Excellent, 41–60=Good, 61–80=Fair, 81–100=Poor.</li>
  <li><strong>AIS (Algorithm Inference/Surveillance):</strong> Measures data collection invasiveness & profiling depth. LOWER is better. 0–40=Strong Privacy, 41–60=Adequate, 61–80=Invasive, 81–100=Excessive.</li>
  <li><strong>SPI (Subjective Impact Inquiry):</strong> Measures safeguards for vulnerable populations. HIGHER is better. 0–40=Weak, 41–60=Moderate, 61–80=Strong, 81–100=Excellent.</li>
</ul>
<p><strong>SIA Flags (AIO/DDIO/RSIO/TRE):</strong> Structural vulnerabilities identified in assessment. Lower flag counts indicate safer design.</p>

<h2>Executive Overview</h2>
<p>${summary.executive_overview}</p>

<h2>Score Comparison</h2>
<table class="score-table">
  <tr><th>Metric</th><th>Assessment A</th><th>Assessment B</th></tr>
  <tr><td>AEA</td><td>${aeaA?.total?.toFixed(1) ?? "—"}</td><td>${aeaB?.total?.toFixed(1) ?? "—"}</td></tr>
  <tr><td>AIS</td><td>${aisA?.total?.toFixed(1) ?? "—"}</td><td>${aisB?.total?.toFixed(1) ?? "—"}</td></tr>
  <tr><td>SPI</td><td>${spiA?.total?.toFixed(1) ?? "—"}</td><td>${spiB?.total?.toFixed(1) ?? "—"}</td></tr>
  <tr><td>AIO Flags</td><td>${parseSafe(siaA?.aio_findings)?.triggers?.length ?? 0}</td><td>${parseSafe(siaB?.aio_findings)?.triggers?.length ?? 0}</td></tr>
  <tr><td>DDIO Flags</td><td>${(parseSafe(siaA?.ddio_flags) || []).length}</td><td>${(parseSafe(siaB?.ddio_flags) || []).length}</td></tr>
  <tr><td>RSIO Flags</td><td>${(parseSafe(siaA?.rsio_flags) || []).length}</td><td>${(parseSafe(siaB?.rsio_flags) || []).length}</td></tr>
</table>

<h2>Algorithmic Extraction Risk (AEA Analysis)</h2>
<p>${summary.extraction_risk}</p>

<h2>Surveillance & Privacy Risk (AIS Analysis)</h2>
<p>${summary.surveillance_risk}</p>
</div>

<div class="page">
<h2>Safeguard Quality (SPI Analysis)</h2>
<p>${summary.safeguard_quality}</p>

<h2>Structural Vulnerabilities (SIA Flags & TRE)</h2>
<p>${summary.structural_vulnerabilities}</p>

<h2>Comparative Risk Summary</h2>
<p>${summary.comparative_summary}</p>

<h2>Key Differences</h2>
<ul>${(summary.key_differences || []).map(d => `<li>${d}</li>`).join("")}</ul>

<h2>Recommendation</h2>
<p>${summary.recommendation}</p>

<h2>How To Read This Report</h2>
<p><strong>For Regulators & Policymakers:</strong> Focus on comparative risk rankings. Which system poses greater attention/privacy/safety risks?</p>
<p><strong>For Product Teams:</strong> Use AEA/AIS/SPI scores to identify design changes. Focus on SIA flags with no TRE fixes.</p>
<p><strong>For Assessors:</strong> This comparison provides a baseline for iterative assessment. Monitor systems over time as scores may change with design updates.</p>

<p><strong>Scoring Notes:</strong></p>
<ul>
  <li><strong>AEA (Attention):</strong> Lower = less aggressive algorithmic manipulation. Higher = more intense attention-capture mechanisms.</li>
  <li><strong>AIS (Surveillance):</strong> Lower = stronger privacy. Higher = deeper profiling, fewer user controls.</li>
  <li><strong>SPI (Safeguards):</strong> Higher = better protection of minors & vulnerable groups. Lower = weaker safeguards.</li>
  <li><strong>SIA Flags:</strong> Fewer = fewer structural vulnerabilities. TRE fixes = mitigation design proposed by system owner.</li>
</ul>

<div class="disclaimer">This report is generated by the CAS platform for internal, expert-audience review. It reflects system design as evaluated at the time of assessment. This comparison does not constitute a formal CAS certification, regulatory approval, or liability determination.</div>
</div>
</body></html>`;

      // Convert HTML to PDF
      const element = document.createElement("div");
      element.innerHTML = html;
      element.style.display = "none";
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
      
      pdf.save(`CAS_Comparison_${orgA.replace(/\s+/g, "_")}_vs_${orgB.replace(/\s+/g, "_")}.pdf`);
      document.body.removeChild(element);
      toast({ title: "Report exported", description: "Comparison summary downloaded successfully." });
    } catch (err) {
      toast({ title: "Export failed", description: err.message, variant: "destructive" });
    } finally {
      setExporting(false);
    }
  };

  const bothSelected = dataA.assessment && dataB.assessment;

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <GitCompare className="w-6 h-6 text-indigo-600" /> Assessment Comparison
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">Select two assessments to compare side by side</p>
        </div>
        <Button
          onClick={handleExport}
          disabled={!bothSelected || exporting}
          className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2"
        >
          {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          Export Comparison Report
        </Button>
      </div>

      {/* Selectors */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {[
          { label: "Assessment A", value: selectedA, onChange: setSelectedA, color: "border-indigo-400" },
          { label: "Assessment B", value: selectedB, onChange: setSelectedB, color: "border-violet-400" },
        ].map(({ label, value, onChange, color }) => (
          <div key={label} className={`p-3 border-2 ${color} rounded-xl bg-white dark:bg-slate-900`}>
            <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-2 uppercase tracking-wide">{label}</p>
            <Select value={value} onValueChange={onChange}>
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
        ))}
      </div>

      {/* Side-by-side cards */}
      <div className="flex gap-4 flex-col lg:flex-row">
        {loadingA ? (
          <div className="flex-1 flex items-center justify-center py-16 text-slate-400"><RefreshCw className="w-5 h-5 animate-spin mr-2" /> Loading…</div>
        ) : (
          <AssessmentCard assessment={dataA.assessment} scores={dataA.scores} sia={dataA.sia} side="A" />
        )}
        {loadingB ? (
          <div className="flex-1 flex items-center justify-center py-16 text-slate-400"><RefreshCw className="w-5 h-5 animate-spin mr-2" /> Loading…</div>
        ) : (
          <AssessmentCard assessment={dataB.assessment} scores={dataB.scores} sia={dataB.sia} side="B" />
        )}
      </div>

      {/* Narrative — shown once both assessments are loaded */}
      {bothSelected && (
        <NarrativePanel title="Understanding Your Comparison Results">
          <p>This dashboard places two CAS assessments side by side so you can identify which system poses greater risk across attention, surveillance, and user safeguard dimensions.</p>
          <p><strong>AEA (Algorithm Extraction Assessment) — lower is better:</strong> Measures how aggressively the system uses algorithmic mechanisms to capture and hold attention. A score of 0–40 is excellent. Scores above 60 indicate the system is actively engineered to maximise time-on-platform at the expense of user autonomy. The green-highlighted score is the better-performing system on this metric.</p>
          <p><strong>AIS (Algorithm Inference/Surveillance) — lower is better:</strong> Measures the depth of user profiling and the degree to which the system harvests behavioural data. A score below 40 reflects strong privacy protections. Scores above 60 indicate invasive data collection practices with limited user control.</p>
          <p><strong>SPI (Subjective Impact Inquiry) — higher is better:</strong> Measures the quality of safeguards protecting minors, users with attention disorders, and other vulnerable populations. A score below 40 indicates weak protections. Above 80 indicates robust, well-designed safety mechanisms.</p>
          <p><strong>SIA Flags (AIO / DDIO / RSIO):</strong> Structural vulnerability counts. Fewer flags is better. AIO flags indicate attention impact on specific population groups; DDIO flags indicate exclusionary or cognitively burdensome design; RSIO flags indicate rights and safety risks. TRE entries are proposed mitigation fixes — a higher TRE count relative to flags is a positive signal.</p>
          <p><strong>Radar Chart:</strong> The larger the filled area, the higher the risk profile across all dimensions combined. An ideal system would show a small, balanced polygon. A large or asymmetric polygon signals specific areas needing attention.</p>
          <p>Use the Export Comparison Report button to generate a PDF summary with an AI-generated analysis for inclusion in regulatory submissions, internal reviews, or advisory board presentations.</p>
        </NarrativePanel>
      )}

      {/* Score comparison table */}
      {bothSelected && (
        <Card className="border border-slate-200 dark:border-slate-700">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
              <Activity className="w-4 h-4 text-indigo-500" /> Head-to-Head Score Comparison
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-2 mb-2">
              <p className="text-right text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase">A</p>
              <p className="text-center text-xs font-bold text-slate-400 uppercase">Metric</p>
              <p className="text-left text-xs font-bold text-violet-600 dark:text-violet-400 uppercase">B</p>
            </div>
            <ScoreRow label="AEA Score" valA={aeaA?.total} valB={aeaB?.total} higherIsBetter={false} />
            <ScoreRow label="AIS Score" valA={aisA?.total} valB={aisB?.total} higherIsBetter={false} />
            <ScoreRow label="SPI Score" valA={spiA?.total} valB={spiB?.total} higherIsBetter={true} />
            <ScoreRow label="AIO Flags" valA={parseSafe(siaA?.aio_findings)?.triggers?.length ?? null} valB={parseSafe(siaB?.aio_findings)?.triggers?.length ?? null} higherIsBetter={false} />
            <ScoreRow label="DDIO Flags" valA={(parseSafe(siaA?.ddio_flags) || []).length || null} valB={(parseSafe(siaB?.ddio_flags) || []).length || null} higherIsBetter={false} />
            <ScoreRow label="RSIO Flags" valA={(parseSafe(siaA?.rsio_flags) || []).length || null} valB={(parseSafe(siaB?.rsio_flags) || []).length || null} higherIsBetter={false} />
            <ScoreRow label="TRE Fixes" valA={(parseSafe(siaA?.tre_fixes) || []).length || null} valB={(parseSafe(siaB?.tre_fixes) || []).length || null} higherIsBetter={false} />
          </CardContent>
        </Card>
      )}

      {/* Context Panel */}
      {bothSelected && <ComparisonContextPanel dataA={dataA} dataB={dataB} />}

      {/* Charts */}
      {bothSelected && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Bar chart */}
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
                  <Bar dataKey="A" name={dataA.assessment?.organization_name || "A"} fill="#6366f1" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="B" name={dataB.assessment?.organization_name || "B"} fill="#a855f7" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Radar chart */}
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
                  <Radar name={dataA.assessment?.organization_name || "A"} dataKey="A" stroke="#6366f1" fill="#6366f1" fillOpacity={0.2} />
                  <Radar name={dataB.assessment?.organization_name || "B"} dataKey="B" stroke="#a855f7" fill="#a855f7" fillOpacity={0.2} />
                  <Legend iconSize={10} />
                  <Tooltip />
                </RadarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>
      )}

      {!bothSelected && !loading && (
        <div className="flex flex-col items-center justify-center py-20 text-slate-400 dark:text-slate-500">
          <GitCompare className="w-12 h-12 mb-3 opacity-25" />
          <p className="font-medium text-base">Select two assessments above to begin comparison</p>
          <p className="text-sm mt-1">Scores, SIA flags, and charts will appear here</p>
        </div>
      )}
    </div>
  );
}