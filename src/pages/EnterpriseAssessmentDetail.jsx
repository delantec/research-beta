import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { ArrowLeft, Download, AlertCircle, Building2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TIER_COLORS } from "@/lib/enterpriseCAS";
import {
  METRIC_DEFINITIONS,
  TIER_DEFINITIONS,
  variableNarrative,
  compositeNarrative,
  executiveSummary,
  recommendations,
} from "@/lib/enterpriseReportContent";
import ReportSection from "@/components/enterprise/ReportSection";
import VariableReportCard from "@/components/enterprise/VariableReportCard";
import EconomicImpactReportView from "@/components/enterprise/EconomicImpactReportView";

export default function EnterpriseAssessmentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [assessment, setAssessment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const list = await base44.entities.Assessment.filter({ id });
        if (!cancelled) {
          if (!list || list.length === 0) setError("Assessment not found.");
          else setAssessment(list[0]);
        }
      } catch (e) {
        if (!cancelled) setError(e.message || "Failed to load assessment");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id]);

  const handleExportPDF = async () => {
    setExporting(true);
    try {
      const res = await base44.functions.invoke("exportEnterpriseReportPDF", { assessment_id: id });
      const data = res?.data || res;
      if (data instanceof Blob) {
        const url = URL.createObjectURL(data);
        const a = document.createElement("a");
        a.href = url;
        a.download = `CAS-Enterprise-Report-${id}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      } else if (data?.file_url) {
        window.open(data.file_url, "_blank");
      }
    } catch (e) {
      setError(e.message || "PDF export failed");
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-full p-8 bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-indigo-400 animate-spin" />
      </div>
    );
  }

  if (error || !assessment) {
    return (
      <div className="min-h-full p-8 bg-slate-950">
        <div className="max-w-4xl mx-auto">
          <Button variant="ghost" onClick={() => navigate(-1)} className="mb-4 text-slate-300">
            <ArrowLeft className="w-4 h-4 mr-1" /> Back
          </Button>
          <div className="flex items-start gap-2 p-4 bg-red-900/30 border border-red-800 rounded-lg">
            <AlertCircle className="w-5 h-5 text-red-400 mt-0.5" />
            <p className="text-sm text-red-300">{error || "Assessment not available."}</p>
          </div>
        </div>
      </div>
    );
  }

  let result = null;
  try { result = assessment.enterprise_result ? JSON.parse(assessment.enterprise_result) : null; } catch { /* */ }

  let economicReport = null;
  try {
    economicReport = assessment.economic_impact_report
      ? JSON.parse(assessment.economic_impact_report)
      : null;
  } catch { /* */ }

  const handleExportEconomicPDF = async () => {
    try {
      const res = await base44.functions.invoke("exportEconomicImpactPDF", { assessment_id: id });
      const data = res?.data || res;
      if (data instanceof Blob) {
        const url = URL.createObjectURL(data);
        const a = document.createElement("a");
        a.href = url;
        a.download = `Economic-Impact-${assessment.organization_name || id}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      } else if (data?.file_url) {
        window.open(data.file_url, "_blank");
      }
    } catch (e) {
      setError(e.message || "PDF export failed");
    }
  };

  if (!result) {
    return (
      <div className="min-h-full p-8 bg-slate-950">
        <div className="max-w-4xl mx-auto">
          <Button variant="ghost" onClick={() => navigate(-1)} className="mb-4 text-slate-300">
            <ArrowLeft className="w-4 h-4 mr-1" /> Back
          </Button>
          <div className="p-6 bg-slate-900/50 border border-slate-800 rounded-lg">
            <p className="text-sm text-slate-400">
              This assessment has not been scored yet. Run the enterprise pipeline to generate a report.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const scores = {
    CAS_Score: result.CAS_Score,
    ASM_Score: result.ASM_Score,
    SIA_Score: result.SIA_Score,
  };
  const variables = result.Variables || {};
  const tier = result.Tier;
  const tierDef = TIER_DEFINITIONS[tier] || {};
  const composite = compositeNarrative(scores);
  const narratives = Object.entries(variables).map(([k, v]) => variableNarrative(k, v));
  const recs = recommendations(variables);
  const summary = executiveSummary({
    orgName: assessment.organization_name,
    systemName: assessment.system_product_name,
    scores,
    tier,
    reasoning: result.reasoning,
  });

  return (
    <div className="min-h-full p-6 md:p-8 bg-slate-950">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800">
          <Button variant="ghost" onClick={() => navigate(-1)} className="text-slate-300">
            <ArrowLeft className="w-4 h-4 mr-1" /> Back
          </Button>
          <Button
            onClick={handleExportPDF}
            disabled={exporting}
            className="bg-indigo-600 hover:bg-indigo-700 text-white"
          >
            {exporting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
            Export PDF Report
          </Button>
        </div>

        {/* Cover */}
        <div className="bg-slate-900/50 border border-slate-800 rounded-lg p-6">
          <div className="flex items-start gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-indigo-600/20 border border-indigo-600/40 flex items-center justify-center flex-shrink-0">
              <Building2 className="w-5 h-5 text-indigo-400" />
            </div>
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-wide text-slate-500 mb-1">
                C.A.S. Enterprise Detailed Report
              </p>
              <h1 className="text-xl font-bold text-slate-100 truncate">
                {assessment.organization_name}
              </h1>
              <p className="text-sm text-slate-400 truncate">{assessment.system_product_name}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
            <Metric label="CAS" value={scores.CAS_Score} accent="indigo" />
            <Metric label="ASM" value={scores.ASM_Score} accent="violet" />
            <Metric label="SIA" value={scores.SIA_Score} accent="emerald" />
            <div className="flex flex-col">
              <p className="text-[10px] uppercase text-slate-500 mb-1">Tier</p>
              {tier ? (
                <Badge className={`${TIER_COLORS[tier] || "bg-slate-200 text-slate-800"} border self-start text-xs`}>
                  {tier}
                </Badge>
              ) : (
                <span className="text-slate-600 text-sm">—</span>
              )}
              {tierDef.range && <p className="text-[10px] text-slate-500 mt-1">{tierDef.range}</p>}
            </div>
          </div>
        </div>

        {/* Executive summary */}
        <ReportSection title="Executive Summary">
          <p>{summary}</p>
          {assessment.enterprise_scored_at && (
            <p className="text-xs text-slate-500">
              Scored on {new Date(assessment.enterprise_scored_at).toLocaleString()}.
            </p>
          )}
        </ReportSection>

        {/* Composite scores */}
        <ReportSection title="Composite Scores Explained">
          <ScoreExplain title={`CAS — Composite Attentional Score (${composite.cas.value})`} body={composite.cas.description} />
          <ScoreExplain title={`ASM — Attentional Stewardship Measure (${composite.asm.value})`} body={composite.asm.description} />
          <ScoreExplain title={`SIA — Societal Impact Assessment (${composite.sia.value})`} body={composite.sia.description} />
          <p className="text-xs text-slate-500">
            Lower scores indicate better attentional and equity outcomes. The CAS is the headline metric used for
            certification tiering.
          </p>
        </ReportSection>

        {/* Tier explanation */}
        {tierDef.description && (
          <ReportSection title={`Certification Tier — ${tierDef.label}`}>
            <p>{tierDef.description}</p>
            <p className="text-xs text-slate-500">Tier range: {tierDef.range}</p>
          </ReportSection>
        )}

        {/* Variable breakdown */}
        <ReportSection title="Variable-by-Variable Findings">
          <p className="text-xs text-slate-400">
            Each variable below measures a distinct dimension of attentional and equity impact. Scores are
            normalized 0–1; lower is better.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-2">
            {narratives.map((n) => (
              <VariableReportCard key={n.key} narrative={n} />
            ))}
          </div>
        </ReportSection>

        {/* Reasoning */}
        {result.reasoning && (
          <ReportSection title="Analytical Reasoning">
            <p className="whitespace-pre-wrap">{result.reasoning}</p>
            {result.anchor_applied && result.anchor_applied !== "none" && (
              <p className="text-xs text-slate-500">Calibration anchor applied: {result.anchor_applied}</p>
            )}
          </ReportSection>
        )}

        {/* Economic Impact Analysis (if present) */}
        {economicReport && (
          <ReportSection
            title="Economic Impact Analysis"
            action={
              <Button
                size="sm"
                onClick={handleExportEconomicPDF}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
              >
                <Download className="w-3 h-3 mr-1" /> Export Analysis PDF
              </Button>
            }
          >
            <EconomicImpactReportView report={economicReport} />
          </ReportSection>
        )}

        {/* Recommendations */}
        <ReportSection title="Recommendations">
          <ul className="space-y-3 list-none pl-0">
            {recs.map((r) => (
              <li key={r.key} className="border-l-2 border-indigo-600/60 pl-3">
                <p className="text-sm font-semibold text-slate-100">{r.name}</p>
                <p className="text-sm text-slate-300">{r.recommendation}</p>
              </li>
            ))}
          </ul>
        </ReportSection>

        {/* Methodology */}
        <ReportSection title="Methodology &amp; Metric Glossary">
          <p className="text-xs text-slate-400">
            The C.A.S. Enterprise scoring engine evaluates a system across five normalized variables, blended into
            two composite measures (ASM, SIA) and a single headline score (CAS). Each variable is defined below.
          </p>
          {Object.entries(METRIC_DEFINITIONS).map(([key, def]) => (
            <div key={key} className="border-t border-slate-800 pt-3 mt-3 first:border-t-0 first:pt-0 first:mt-0">
              <p className="text-sm font-semibold text-slate-100">{def.name}</p>
              <p className="text-xs text-slate-400">{def.long}</p>
            </div>
          ))}
        </ReportSection>

        <p className="text-[10px] text-slate-600 text-center pt-2">
          Report ID: {assessment.id} · Generated by C.A.S. Enterprise Platform Beta V1.0
        </p>
      </div>
    </div>
  );
}

function Metric({ label, value }) {
  return (
    <div>
      <p className="text-[10px] uppercase text-slate-500 mb-1">{label}</p>
      <p className="text-2xl font-bold text-slate-100 tabular-nums">{value ?? "—"}</p>
    </div>
  );
}

function ScoreExplain({ title, body }) {
  return (
    <div>
      <p className="text-sm font-semibold text-slate-100">{title}</p>
      <p className="text-sm text-slate-300">{body}</p>
    </div>
  );
}