import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { FileText, Loader2, RefreshCw, ShieldCheck, Map, AlertTriangle, ChevronDown, ChevronUp, Users } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

function DocSection({ title, icon, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
      <button
        className="w-full flex items-center justify-between px-4 py-3 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
        onClick={() => setOpen((o) => !o)}
      >
        <div className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200 text-sm">
          {icon}{title}
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
      </button>
      {open && <div className="p-4 space-y-3 bg-white dark:bg-slate-900">{children}</div>}
    </div>
  );
}

function InfoBlock({ label, value }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">{label}</p>
      <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">{value || "—"}</p>
    </div>
  );
}

function RecommendationList({ items }) {
  if (!items || items.length === 0) return <p className="text-sm text-slate-500 dark:text-slate-400 italic">No recommendations.</p>;
  return (
    <ul className="space-y-1.5">
      {items.map((item, i) => (
        <li key={i} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-200">
          <span className="w-5 h-5 flex-shrink-0 bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 rounded-full text-xs font-bold flex items-center justify-center mt-0.5">{i + 1}</span>
          {item}
        </li>
      ))}
    </ul>
  );
}

export default function OutputDocumentsPanel({ assessment, onRefresh }) {
  const [generating, setGenerating] = useState(false);
  const { toast } = useToast();

  const docs = assessment.output_documents ? JSON.parse(assessment.output_documents) : null;
  const allScored = assessment.status !== "draft" && assessment.status !== "intake_complete";

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      await base44.functions.invoke("generateOutputDocuments", { assessment_id: assessment.id });
      toast({ title: "Documents generated", description: "Compliance Report, Certification Statement, and Improvement Roadmap are ready." });
      onRefresh?.();
    } catch (err) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Generate button */}
      <div className="flex items-center justify-between gap-4 p-4 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl">
        <div className="flex items-center gap-3">
          <FileText className="w-5 h-5 text-indigo-600" />
          <div>
            <p className="font-semibold text-slate-800 dark:text-slate-100 text-sm">Output Documents</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {docs
                ? `Generated: ${new Date(docs.generated_at).toLocaleString()}`
                : "Generate Compliance Report, Certification Statement & Improvement Roadmap"}
            </p>
          </div>
        </div>
        <Button
          onClick={handleGenerate}
          disabled={generating}
          size="sm"
          className="bg-indigo-600 hover:bg-indigo-700 text-white"
        >
          {generating ? (
            <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Generating…</>
          ) : docs ? (
            <><RefreshCw className="w-4 h-4 mr-2" /> Regenerate</>
          ) : (
            <><FileText className="w-4 h-4 mr-2" /> Generate Documents</>
          )}
        </Button>
      </div>

      {docs && (
        <div className="space-y-3">
          {/* Compliance Report */}
          <DocSection
            title="CAS Compliance Report"
            icon={<FileText className="w-4 h-4 text-indigo-600" />}
            defaultOpen={true}
          >
            <InfoBlock label="Summary" value={docs.compliance_report?.summary} />
            <InfoBlock label="Scope Limits" value={docs.compliance_report?.scope_limits} />
            <InfoBlock label="Findings" value={docs.compliance_report?.findings} />
            {docs.compliance_report?.sia_section && (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">Sociological Impact Assessment (SIA)</p>
                <div className="p-3 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 rounded-lg text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                  {docs.compliance_report.sia_section}
                </div>
              </div>
            )}
            <InfoBlock label="Validity" value={docs.compliance_report?.validity} />
            <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg text-xs text-amber-800 dark:text-amber-300 font-medium">
              {docs.compliance_report?.ethics_disclaimer}
            </div>
          </DocSection>

          {/* Certification Statement */}
          <DocSection
            title="CAS Certification Statement"
            icon={<ShieldCheck className="w-4 h-4 text-emerald-600" />}
          >
            {assessment.status === "certified" ? (
              <>
                <div className="p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl">
                  <p className="text-sm text-emerald-800 dark:text-emerald-300 font-medium leading-relaxed">{docs.certification_statement?.body}</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <InfoBlock label="Valid From" value={docs.certification_statement?.valid_from} />
                  <InfoBlock label="Valid Until" value={docs.certification_statement?.valid_until} />
                </div>
                <InfoBlock label="Scope Limits" value={docs.certification_statement?.scope_limits} />
                <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg text-xs text-amber-800 dark:text-amber-300 font-medium">
                  {docs.certification_statement?.ethics_disclaimer}
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2 p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-500 dark:text-slate-400">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                Certification statement is only issued after CAS Authority approval.
              </div>
            )}
          </DocSection>

          {/* Improvement Roadmap */}
          <DocSection
            title="CAS Improvement Roadmap"
            icon={<Map className="w-4 h-4 text-purple-600" />}
          >
            {docs.improvement_roadmap?.overview && (
              <InfoBlock label="Overview" value={docs.improvement_roadmap.overview} />
            )}
            <div className="space-y-3">
              <div>
                <p className="text-xs font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wide mb-2">AEA — Attention Exposure</p>
                <RecommendationList items={docs.improvement_roadmap?.aea_recommendations} />
              </div>
              <div>
                <p className="text-xs font-bold text-violet-700 dark:text-violet-400 uppercase tracking-wide mb-2">AIS — Attention Inequity</p>
                <RecommendationList items={docs.improvement_roadmap?.ais_recommendations} />
              </div>
              <div>
                <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wide mb-2">SPI — Safeguard & Protection</p>
                <RecommendationList items={docs.improvement_roadmap?.spi_recommendations} />
              </div>
              {docs.improvement_roadmap?.sia_recommendations?.length > 0 && (
                <div>
                  <p className="text-xs font-bold text-indigo-700 dark:text-indigo-400 uppercase tracking-wide mb-2">SIA — Sociological Impact</p>
                  <RecommendationList items={docs.improvement_roadmap.sia_recommendations} />
                </div>
              )}
            </div>
            <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg text-xs text-amber-800 dark:text-amber-300 font-medium">
              {docs.improvement_roadmap?.ethics_disclaimer}
            </div>
            <InfoBlock label="Validity" value={docs.improvement_roadmap?.validity} />
          </DocSection>
        </div>
      )}

      {!docs && (
        <div className="flex items-center gap-2 p-4 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-500 dark:text-slate-400">
          <FileText className="w-4 h-4 flex-shrink-0" />
          Click "Generate Documents" to auto-create the Compliance Report, Certification Statement, and Improvement Roadmap.
        </div>
      )}
    </div>
  );
}