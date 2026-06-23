import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import {
  FileText, Loader2, RefreshCw, ShieldCheck, Map, AlertTriangle,
  ChevronDown, ChevronUp, Users, FileSearch, BarChart2, Award,
  Flag, Wrench, ShieldAlert, Activity
} from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import ScoringBreakdown from "@/components/cas/ScoringBreakdown";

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
  if (!value) return null;
  return (
    <div className="space-y-1">
      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">{label}</p>
      <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">{value}</p>
    </div>
  );
}

function ScorePill({ label, value, color }) {
  return (
    <div className={`flex flex-col items-center px-4 py-3 rounded-xl border ${color}`}>
      <span className="text-2xl font-bold">{value ?? '—'}</span>
      <span className="text-xs font-semibold mt-0.5">{label}</span>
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

function HarmCard({ id, label, hpa, color }) {
  const colorMap = {
    violet: "bg-violet-50 dark:bg-violet-900/20 border-violet-200 dark:border-violet-700",
    orange: "bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-700",
    rose: "bg-rose-50 dark:bg-rose-900/20 border-rose-200 dark:border-rose-700",
  };
  return (
    <div className={`p-3 border rounded-lg text-xs space-y-1 ${colorMap[color]}`}>
      <div className="flex items-center gap-2 font-bold">
        <span className="font-mono">{id}</span>
        <span className="font-semibold text-slate-700 dark:text-slate-200">{label}</span>
      </div>
      {hpa && (
        <div className="space-y-0.5 text-slate-600 dark:text-slate-300">
          {hpa.design_feature && <p><span className="font-semibold">Design Feature:</span> {hpa.design_feature}</p>}
          {hpa.structural_vulnerability && <p><span className="font-semibold">Structural Vulnerability:</span> {hpa.structural_vulnerability}</p>}
          {hpa.likely_harm_outcome && <p><span className="font-semibold">Likely Harm:</span> {hpa.likely_harm_outcome}</p>}
        </div>
      )}
    </div>
  );
}

export default function OutputDocumentsPanel({ assessment, onRefresh }) {
  const [generating, setGenerating] = useState(false);
  const [docs, setDocs] = useState(null);
  const [raw, setRaw] = useState(null);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const { toast } = useToast();

  // Parse stored output_documents and fetch remote URLs if needed
  useEffect(() => {
    const stored = assessment.output_documents;
    if (!stored) { setDocs(null); setRaw(null); return; }
    let meta;
    try { meta = JSON.parse(stored); } catch { return; }

    if (meta._docs_url) {
      // Remote file format
      setLoadingDocs(true);
      fetch(meta._docs_url).then((r) => r.json()).then((full) => {
        setDocs(full ? { ...full, generated_at: meta.generated_at } : null);
        setRaw(full?._raw || null);
        setLoadingDocs(false);
      }).catch(() => { setDocs(meta); setLoadingDocs(false); });
    } else {
      // Inline format
      setDocs(meta);
      setRaw(meta?._raw || null);
    }
  }, [assessment.output_documents]);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      await base44.functions.invoke("generateOutputDocuments", { assessment_id: assessment.id });
      toast({ title: "Documents generated", description: "Full assessment report with all sections is ready." });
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
            <p className="font-semibold text-slate-800 dark:text-slate-100 text-sm">Full Assessment Report</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {loadingDocs
                ? "Loading report data…"
                : docs
                ? `Generated: ${new Date(docs.generated_at).toLocaleString()}`
                : "Includes Preliminary, Scoring, Certification, SIA, ASM Scorer, and Output Documents"}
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
            <><FileText className="w-4 h-4 mr-2" /> Generate Report</>
          )}
        </Button>
      </div>

      {docs && (
        <div className="space-y-3">

          {/* ── PRELIMINARY REPORT ── */}
          {raw?.preliminary_report && (
            <DocSection
              title="Preliminary Assessment Report"
              icon={<FileSearch className="w-4 h-4 text-indigo-500" />}
              defaultOpen={false}
            >
              <div className="p-3 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 rounded-lg">
                <p className="text-xs text-indigo-500 dark:text-indigo-400">Generated: {new Date(raw.preliminary_report.generated_at).toLocaleString()} · {raw.preliminary_report.pages_scanned} pages scanned</p>
                <p className="text-sm text-indigo-900 dark:text-indigo-200 font-semibold mt-1">{raw.preliminary_report.title}</p>
              </div>
              <InfoBlock label="Executive Summary" value={raw.preliminary_report.executive_summary} />
              <InfoBlock label="Generated Findings" value={docs.compliance_report?.preliminary_findings} />
              {(raw.preliminary_report.attention_exposure_signals?.length > 0 || raw.preliminary_report.attention_equity_signals?.length > 0 || raw.preliminary_report.safeguard_signals?.length > 0) && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">Detected Signals</p>
                  {raw.preliminary_report.attention_exposure_signals?.map((s, i) => (
                    <div key={i} className="p-2 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-lg text-xs">
                      <span className="font-semibold text-amber-700 dark:text-amber-300">AEA:</span> {s.signal} — {s.description}
                    </div>
                  ))}
                  {raw.preliminary_report.attention_equity_signals?.map((s, i) => (
                    <div key={i} className="p-2 bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700 rounded-lg text-xs">
                      <span className="font-semibold text-violet-700 dark:text-violet-300">AIS:</span> {s.signal} — {s.description}
                    </div>
                  ))}
                  {raw.preliminary_report.safeguard_signals?.map((s, i) => (
                    <div key={i} className="p-2 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-700 rounded-lg text-xs">
                      <span className="font-semibold text-emerald-700 dark:text-emerald-300">SPI:</span> {s.signal} — {s.description}
                    </div>
                  ))}
                </div>
              )}
              {raw.preliminary_report.next_steps && (
                <InfoBlock label="Next Steps" value={raw.preliminary_report.next_steps} />
              )}
            </DocSection>
          )}

          {/* ── SCORING ── */}
          <DocSection
            title="Assessment Scoring (AEA / AIS / SPI)"
            icon={<BarChart2 className="w-4 h-4 text-violet-600" />}
            defaultOpen={false}
          >
            {raw?.scores ? (
              <>
                <div className="grid grid-cols-3 gap-3">
                  <ScorePill
                    label="AEA"
                    value={raw.scores.aea?.total}
                    color="bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-700 text-amber-700 dark:text-amber-300"
                  />
                  <ScorePill
                    label="AIS"
                    value={raw.scores.ais?.total}
                    color="bg-violet-50 dark:bg-violet-900/20 border-violet-200 dark:border-violet-700 text-violet-700 dark:text-violet-300"
                  />
                  <ScorePill
                    label="SPI"
                    value={raw.scores.spi?.total}
                    color="bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300"
                  />
                </div>
                <div className="space-y-1 text-xs text-slate-500 dark:text-slate-400">
                  {raw.scores.aea && <p>AEA Assessor: {raw.scores.aea.assessor_email} · {raw.scores.aea.saved_at ? new Date(raw.scores.aea.saved_at).toLocaleDateString() : 'N/A'}</p>}
                  {raw.scores.ais && <p>AIS Assessor: {raw.scores.ais.assessor_email} · {raw.scores.ais.saved_at ? new Date(raw.scores.ais.saved_at).toLocaleDateString() : 'N/A'}{raw.scores.ais.highest_burden_group ? ` · Highest Burden Group: ${raw.scores.ais.highest_burden_group}` : ''}</p>}
                  {raw.scores.spi && <p>SPI Assessor: {raw.scores.spi.assessor_email} · {raw.scores.spi.saved_at ? new Date(raw.scores.spi.saved_at).toLocaleDateString() : 'N/A'}</p>}
                </div>

                {/* Detailed indicator-level breakdown explaining how & why each score was reached */}
                <ScoringBreakdown assessmentId={assessment.id} rawScores={raw.scores} />

                <InfoBlock label="Scores Summary" value={docs.compliance_report?.scores_summary} />
              </>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400 italic">No scores recorded for this assessment.</p>
            )}
          </DocSection>

          {/* ── CERTIFICATION ── */}
          <DocSection
            title="C.A.S. Certification"
            icon={<Award className="w-4 h-4 text-emerald-600" />}
            defaultOpen={false}
          >
            {raw?.certification ? (
              <>
                <div className={`p-3 rounded-xl border text-sm font-semibold ${
                  raw.certification.status === 'certified'
                    ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}>
                  Status: {raw.certification.status?.replace(/_/g, ' ').toUpperCase()} · Authority Decision: {raw.certification.authority_decision?.toUpperCase()}
                </div>
                {raw.certification.certification_issued_at && (
                  <div className="grid grid-cols-2 gap-3">
                    <InfoBlock label="Valid From" value={raw.certification.valid_from} />
                    <InfoBlock label="Valid Until" value={raw.certification.valid_until} />
                  </div>
                )}
                <InfoBlock label="License Status" value={raw.certification.license_status?.toUpperCase()} />
                {raw.certification.authority_notes && (
                  <InfoBlock label="Authority Notes" value={raw.certification.authority_notes} />
                )}
                {/* Certification Statement */}
                {docs.certification_statement && raw.certification.status === 'certified' && (
                  <div className="p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl space-y-2">
                    <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wide">Formal Certification Statement</p>
                    <p className="text-sm text-emerald-800 dark:text-emerald-200 leading-relaxed">{docs.certification_statement?.body}</p>
                    <div className="p-2 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-lg text-xs text-amber-700 dark:text-amber-300">
                      {docs.certification_statement?.ethics_disclaimer}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="flex items-center gap-2 p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-500 dark:text-slate-400">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                Certification details not yet available.
              </div>
            )}
          </DocSection>

          {/* ── SIA REPORT ── */}
          <DocSection
            title="Sociological Impact Assessment (SIA) Report"
            icon={<Users className="w-4 h-4 text-indigo-600" />}
            defaultOpen={false}
          >
            {raw?.sia ? (
              <>
                <div className="flex items-center gap-3 p-3 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 rounded-xl">
                  <div className="flex-1">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${raw.sia.mode === 'A_include' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                      {raw.sia.mode === 'A_include' ? 'Mode A — Included' : 'Mode B — Exempted'}
                    </span>
                    <span className={`ml-2 text-xs font-bold px-2 py-0.5 rounded-full ${raw.sia.status === 'complete' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                      {raw.sia.status === 'complete' ? 'Complete' : 'In Progress'}
                    </span>
                    {raw.sia.completed_at && <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">Finalized: {new Date(raw.sia.completed_at).toLocaleDateString()}</span>}
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                  {[
                    { label: "AIO Triggers", value: raw.sia.aio_triggers?.length ?? 0, color: "text-violet-600 bg-violet-50 dark:bg-violet-900/20 border-violet-200 dark:border-violet-700" },
                    { label: "DDIO Flags", value: raw.sia.ddio_flags?.length ?? 0, color: "text-orange-600 bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-700" },
                    { label: "RSIO Flags", value: raw.sia.rsio_flags?.length ?? 0, color: "text-rose-600 bg-rose-50 dark:bg-rose-900/20 border-rose-200 dark:border-rose-700" },
                    { label: "TRE Fixes", value: raw.sia.tre_fixes?.length ?? 0, color: "text-teal-600 bg-teal-50 dark:bg-teal-900/20 border-teal-200 dark:border-teal-700" },
                  ].map((s) => (
                    <div key={s.label} className={`flex flex-col items-center p-3 rounded-xl border text-center ${s.color}`}>
                      <span className="text-xl font-bold">{s.value}</span>
                      <span className="text-xs font-semibold mt-0.5">{s.label}</span>
                    </div>
                  ))}
                </div>

                {raw.sia.aio_triggers?.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-violet-700 dark:text-violet-400 uppercase tracking-wide flex items-center gap-1">
                      <Users className="w-3 h-3" /> AIO — Age Impact Triggers
                      {raw.sia.aio_primary_cohort && <span className="ml-2 font-normal text-violet-500">Primary Cohort: {raw.sia.aio_primary_cohort}</span>}
                    </p>
                    {raw.sia.aio_triggers.map((t, i) => (
                      <HarmCard key={i} id={t.id} label={t.label} hpa={t.hpa_override || t.hpa} color="violet" />
                    ))}
                  </div>
                )}

                {raw.sia.ddio_flags?.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-orange-700 dark:text-orange-400 uppercase tracking-wide flex items-center gap-1">
                      <Flag className="w-3 h-3" /> DDIO — Digital Divide Flags
                    </p>
                    {raw.sia.ddio_flags.map((f, i) => (
                      <HarmCard key={i} id={f.id} label={f.label} hpa={f.hpa_override || f.hpa} color="orange" />
                    ))}
                  </div>
                )}

                {raw.sia.rsio_flags?.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-rose-700 dark:text-rose-400 uppercase tracking-wide flex items-center gap-1">
                      <ShieldAlert className="w-3 h-3" /> RSIO — Racialized Structural Risk
                    </p>
                    {raw.sia.rsio_flags.map((f, i) => (
                      <HarmCard key={i} id={f.id} label={f.label} hpa={f.hpa_override || f.hpa} color="rose" />
                    ))}
                  </div>
                )}

                {raw.sia.tre_fixes?.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-teal-700 dark:text-teal-400 uppercase tracking-wide flex items-center gap-1">
                      <Wrench className="w-3 h-3" /> TRE — Required Institutional Fixes
                    </p>
                    {raw.sia.tre_fixes.map((fix, i) => (
                      <div key={i} className="p-3 bg-teal-50 dark:bg-teal-900/20 border border-teal-200 dark:border-teal-700 rounded-lg text-xs space-y-1.5">
                        <p className="font-mono text-teal-700 dark:text-teal-300 font-bold">{fix.finding_id}</p>
                        {fix.l1 && <p><span className="font-bold text-teal-600">L1 (Design):</span> {fix.l1}</p>}
                        {fix.l2 && <p><span className="font-bold text-blue-600">L2 (Structural):</span> {fix.l2}</p>}
                        {fix.l3 && <p><span className="font-bold text-purple-600">L3 (Governance):</span> {fix.l3}</p>}
                      </div>
                    ))}
                  </div>
                )}

                <InfoBlock label="SIA Narrative (from Compliance Report)" value={docs.compliance_report?.sia_section} />
              </>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400 italic">No SIA conducted for this assessment.</p>
            )}
          </DocSection>

          {/* ── ASM SCORER ── */}
          <DocSection
            title="ASM Scorer Results"
            icon={<Activity className="w-4 h-4 text-purple-600" />}
            defaultOpen={false}
          >
            {raw?.asm_runs?.length > 0 ? (
              <>
                {raw.asm_runs.map((run, i) => (
                  <div key={i} className="p-4 bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-700 rounded-xl space-y-3">
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div>
                        <p className="font-mono text-xs text-purple-600 dark:text-purple-400">{run.run_identifier}</p>
                        <p className="font-semibold text-sm text-slate-800 dark:text-slate-100">{run.target_identifier}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{run.target_type} · Category {run.target_category}</p>
                      </div>
                      <div className="text-right">
                        {run.final_asm_score != null && (
                          <div className="text-2xl font-bold text-purple-700 dark:text-purple-300">{run.final_asm_score}<span className="text-sm font-normal">/100</span></div>
                        )}
                        {run.asm_determination && (
                          <p className="text-xs font-semibold text-purple-600 dark:text-purple-400">{run.asm_determination}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2 flex-wrap text-xs">
                      <span className="px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 font-semibold">{run.status}</span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">Report: {run.report_status}</span>
                    </div>
                    {run.scorer_annotations && (
                      <div className="p-2 bg-white dark:bg-slate-800 border border-purple-100 dark:border-purple-800 rounded-lg text-xs text-slate-700 dark:text-slate-200">
                        <span className="font-bold text-purple-600 dark:text-purple-400">Scorer Annotations:</span> {run.scorer_annotations}
                      </div>
                    )}
                    {run.started_at && (
                      <p className="text-xs text-slate-400 dark:text-slate-500">
                        Started: {new Date(run.started_at).toLocaleString()}
                        {run.terminated_at && ` · Terminated: ${new Date(run.terminated_at).toLocaleString()}`}
                      </p>
                    )}
                  </div>
                ))}
                <InfoBlock label="ASM Narrative (from Compliance Report)" value={docs.compliance_report?.asm_section} />
              </>
            ) : raw?.asm_scores?.length > 0 ? (
              <>
                {raw.asm_scores.map((a, i) => (
                  <div key={i} className="p-4 bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-700 rounded-xl space-y-3">
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div>
                        <p className="font-semibold text-sm text-slate-800 dark:text-slate-100">{a.snapshot_label || a.platform}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Platform: {a.platform}</p>
                      </div>
                      <div className="text-right">
                        <div className="text-2xl font-bold text-purple-700 dark:text-purple-300">{a.asm_score != null ? Number(a.asm_score).toFixed(2) : '—'}<span className="text-sm font-normal">/100</span></div>
                        <p className="text-xs font-semibold text-purple-600 dark:text-purple-400">ASM Score (higher = better)</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                      {[
                        { label: "Attention Pressure", value: a.attention_pressure_index },
                        { label: "Safeguard Activation", value: a.safeguard_activation_frequency },
                        { label: "Load Volatility", value: a.attention_load_volatility },
                        { label: "Recovery", value: a.recovery_score },
                      ].map((m) => (
                        <div key={m.label} className="flex flex-col items-center p-2 rounded-lg border border-purple-100 dark:border-purple-800 bg-white dark:bg-slate-800 text-center">
                          <span className="text-base font-bold text-purple-700 dark:text-purple-300">{m.value != null ? Number(m.value).toFixed(2) : '—'}</span>
                          <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5 leading-tight">{m.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
                <InfoBlock label="ASM Narrative (from Compliance Report)" value={docs.compliance_report?.asm_section} />
              </>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400 italic">No ASM Scorer runs linked to this assessment target.</p>
            )}
          </DocSection>

          {/* ── COMPLIANCE REPORT ── */}
          <DocSection
            title="C.A.S. Compliance Report"
            icon={<FileText className="w-4 h-4 text-indigo-600" />}
            defaultOpen={true}
          >
            <InfoBlock label="Summary" value={docs.compliance_report?.summary} />
            <InfoBlock label="Scope Limits" value={docs.compliance_report?.scope_limits} />
            <InfoBlock label="Findings" value={docs.compliance_report?.findings} />
            {docs.compliance_report?.sia_section && (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">SIA Narrative</p>
                <div className="p-3 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 rounded-lg text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                  {docs.compliance_report.sia_section}
                </div>
              </div>
            )}
            {docs.compliance_report?.asm_section && (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">ASM Narrative</p>
                <div className="p-3 bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-lg text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                  {docs.compliance_report.asm_section}
                </div>
              </div>
            )}
            <InfoBlock label="Validity" value={docs.compliance_report?.validity} />
            {docs.compliance_report?.ethics_disclaimer && (
              <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg text-xs text-amber-800 dark:text-amber-300 font-medium">
                {docs.compliance_report.ethics_disclaimer}
              </div>
            )}
          </DocSection>

          {/* ── IMPROVEMENT ROADMAP ── */}
          <DocSection
            title="C.A.S. Improvement Roadmap"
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
              {docs.improvement_roadmap?.asm_recommendations?.length > 0 && (
                <div>
                  <p className="text-xs font-bold text-purple-700 dark:text-purple-400 uppercase tracking-wide mb-2">ASM — Attention Safeguard Model</p>
                  <RecommendationList items={docs.improvement_roadmap.asm_recommendations} />
                </div>
              )}
            </div>
            {docs.improvement_roadmap?.ethics_disclaimer && (
              <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg text-xs text-amber-800 dark:text-amber-300 font-medium">
                {docs.improvement_roadmap.ethics_disclaimer}
              </div>
            )}
            <InfoBlock label="Validity" value={docs.improvement_roadmap?.validity} />
          </DocSection>

        </div>
      )}

      {loadingDocs && (
        <div className="flex items-center gap-2 p-4 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-500 dark:text-slate-400">
          <Loader2 className="w-4 h-4 flex-shrink-0 animate-spin" />
          Loading report sections…
        </div>
      )}
      {!docs && !loadingDocs && (
        <div className="flex items-center gap-2 p-4 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-500 dark:text-slate-400">
          <FileText className="w-4 h-4 flex-shrink-0" />
          Click "Generate Report" to create the full assessment report including all sections: Preliminary, Scoring, Certification, SIA, ASM Scorer, Compliance Report, and Improvement Roadmap.
        </div>
      )}
    </div>
  );
}