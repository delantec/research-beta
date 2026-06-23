import React, { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Save, Loader2, CheckCircle2, FileText, Sparkles, RefreshCw } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import SIAActivation from "./SIAActivation";
import AERPanel from "./AERPanel";
import AIOPanel from "./AIOPanel";
import DDIOPanel from "./DDIOPanel";
import RSIOPanel from "./RSIOPanel";
import TREPanel from "./TREPanel";
import SIAReportSummary from "./SIAReportSummary";

export default function SIAModule({ assessmentId, assessorEmail, existingRecord, onSaved }) {
  const [record, setRecord] = useState(existingRecord || null);
  const [mode, setMode] = useState(existingRecord?.mode || null);
  const [aerEntries, setAerEntries] = useState(() => existingRecord?.aer_entries ? JSON.parse(existingRecord.aer_entries) : []);
  const [aioFindings, setAioFindings] = useState(() => {
    if (!existingRecord?.aio_findings) return { primary_cohort: "", triggers: [] };
    try {
      const parsed = JSON.parse(existingRecord.aio_findings);
      // Handle legacy array format or null
      if (!parsed || Array.isArray(parsed)) return { primary_cohort: "", triggers: Array.isArray(parsed) ? parsed : [] };
      return parsed;
    } catch { return { primary_cohort: "", triggers: [] }; }
  });
  const [ddioFlags, setDdioFlags] = useState(() => existingRecord?.ddio_flags ? JSON.parse(existingRecord.ddio_flags) : []);
  const [rsioFlags, setRsioFlags] = useState(() => existingRecord?.rsio_flags ? JSON.parse(existingRecord.rsio_flags) : []);
  const [treFixes, setTreFixes] = useState(() => existingRecord?.tre_fixes ? JSON.parse(existingRecord.tre_fixes) : []);
  const [saving, setSaving] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [autoSummary, setAutoSummary] = useState(null);
  const [activeTab, setActiveTab] = useState("aer");
  const [analysisKey, setAnalysisKey] = useState(0);
  const initialized = useRef(false);
  const { toast } = useToast();

  const handleAutoAnalyze = async () => {
    setAnalyzing(true);
    setAutoSummary(null);
    try {
      const res = await base44.functions.invoke("autoSIAAnalysis", { assessment_id: assessmentId });
      const analysis = res.data?.analysis;
      if (!analysis) throw new Error("No analysis returned");

      // Normalize AI response — map trigger_id/flag_id → id so panels can read it
      const normalizeFlags = (arr) =>
        (arr || []).map((f) => ({ ...f, id: f.flag_id || f.trigger_id || f.id }));

      const normalizeAIO = (findings) => {
        if (!findings) return null;
        return {
          ...findings,
          triggers: (findings.triggers || []).map((t) => ({
            ...t,
            id: t.trigger_id || t.id,
            hpa: t.hpa || {},
          })),
        };
      };

      // Normalize TRE fixes — map hpa_ref to finding_id format panels expect
      // TREPanel uses IDs like: hpa-aio-AIO-A1, hpa-ddio-DD-1A, hpa-rsio-RSIO-R1
      const normalizeTRE = (fixes) =>
        (fixes || []).map((f) => {
          const ref = f.hpa_ref || f.finding_id || "";
          let findingId = f.finding_id;
          if (!findingId) {
            if (ref.startsWith("AIO-")) findingId = `hpa-aio-${ref}`;
            else if (ref.startsWith("DD-")) findingId = `hpa-ddio-${ref}`;
            else if (ref.startsWith("RSIO-")) findingId = `hpa-rsio-${ref}`;
            else findingId = `hpa-${ref}`;
          }
          return {
            finding_id: findingId,
            hpa_ref: ref,
            harm_summary: f.harm_summary,
            l1: f.l1_design_fix || f.l1 || "",
            l2: f.l2_structural_fix || f.l2 || "",
            l3: f.l3_governance_fix || f.l3 || "",
          };
        });

      // Apply results to state
      if (analysis.mode) setMode(analysis.mode);
      if (analysis.aer_entries) setAerEntries(normalizeFlags(analysis.aer_entries));
      if (analysis.aio_findings) setAioFindings(normalizeAIO(analysis.aio_findings));
      if (analysis.ddio_flags) setDdioFlags(normalizeFlags(analysis.ddio_flags));
      if (analysis.rsio_flags) setRsioFlags(normalizeFlags(analysis.rsio_flags));
      if (analysis.tre_fixes) setTreFixes(normalizeTRE(analysis.tre_fixes));
      if (analysis.summary) setAutoSummary(analysis.summary);

      // Increment key to force panels to remount with fresh props
      setAnalysisKey((k) => k + 1);

      // Auto-navigate to first relevant tab
      if (analysis.mode === "A_include") {
        setActiveTab("aio");
      } else {
        setActiveTab("aer");
      }

      toast({ title: "AI Analysis Complete", description: `SIA auto-completed — ${analysis.severity || "unknown"} severity. Review and save.` });
    } catch (err) {
      toast({ title: "Analysis failed", description: err.message, variant: "destructive" });
    } finally {
      setAnalyzing(false);
    }
  };

  useEffect(() => {
    if (existingRecord && !initialized.current) {
      initialized.current = true;
      setRecord(existingRecord);
      setMode(existingRecord.mode);
      if (existingRecord.aer_entries) setAerEntries(JSON.parse(existingRecord.aer_entries));
      if (existingRecord.aio_findings) {
        try {
          const parsed = JSON.parse(existingRecord.aio_findings);
          setAioFindings(!parsed || Array.isArray(parsed) ? { primary_cohort: "", triggers: Array.isArray(parsed) ? parsed : [] } : parsed);
        } catch { setAioFindings({ primary_cohort: "", triggers: [] }); }
      }
      if (existingRecord.ddio_flags) setDdioFlags(JSON.parse(existingRecord.ddio_flags));
      if (existingRecord.rsio_flags) setRsioFlags(JSON.parse(existingRecord.rsio_flags));
      if (existingRecord.tre_fixes) setTreFixes(JSON.parse(existingRecord.tre_fixes));
    }
  }, [existingRecord]);

  const handleModeSelect = (selectedMode) => {
    setMode(selectedMode);
    if (selectedMode === "A_include") {
      setActiveTab("aio");
    } else {
      setActiveTab("aer");
    }
  };

  const handleSave = async (finalize = false) => {
    setSaving(true);
    try {
      const payload = {
        assessment_id: assessmentId,
        assessor_email: assessorEmail,
        mode,
        aer_entries: JSON.stringify(aerEntries),
        aio_findings: JSON.stringify(aioFindings || { primary_cohort: "", triggers: [] }),
        ddio_flags: JSON.stringify(ddioFlags),
        rsio_flags: JSON.stringify(rsioFlags),
        tre_fixes: JSON.stringify(treFixes),
        status: finalize ? "complete" : "in_progress",
        completed_at: finalize ? new Date().toISOString() : null,
      };

      let saved;
      if (record?.id) {
        saved = await base44.entities.SIARecord.update(record.id, payload);
        setRecord({ ...record, ...payload });
      } else {
        saved = await base44.entities.SIARecord.create(payload);
        setRecord(saved);
      }

      await base44.functions.invoke("logAction", {
        action: finalize ? "finalized_sia" : "saved_sia_progress",
        entity_type: "SIARecord",
        entity_id: assessmentId,
        details: { mode, flags_total: (aioFindings?.triggers?.length || 0) + ddioFlags.length + rsioFlags.length },
      });

      toast({ title: finalize ? "SIA Finalized" : "SIA Progress Saved", description: finalize ? "SIA has been completed and appended to the CAS report." : "Progress saved." });
      onSaved?.();
    } catch (err) {
      toast({ title: "Save failed", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const isExemptMode = mode === "B_exempt";
  const canFinalize = mode && (isExemptMode ? aerEntries.length > 0 : true);

  // Not yet activated — show activation with AI option
  if (!mode) {
    return (
      <div className="space-y-4">
        {/* AI Auto-Analyze Banner */}
        <div className="p-4 rounded-xl border border-indigo-200 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-900/20">
          <div className="flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-indigo-600 dark:text-indigo-400 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-semibold text-indigo-800 dark:text-indigo-200">AI-Powered SIA Auto-Analysis</p>
              <p className="text-xs text-indigo-600 dark:text-indigo-400 mt-0.5">
                Automatically evaluate AIO, DDIO, RSIO, TRE, and AER sections using the permanent ASM/CAS framework documents. All scoring follows the official algorithm.
              </p>
              <Button
                className="mt-3 bg-indigo-600 hover:bg-indigo-700 text-white text-xs h-8 gap-1"
                size="sm"
                onClick={handleAutoAnalyze}
                disabled={analyzing}
              >
                {analyzing ? <><Loader2 className="w-3 h-3 animate-spin" /> Analyzing with AI...</> : <><Sparkles className="w-3 h-3" /> Auto-Analyze SIA</>}
              </Button>
            </div>
          </div>
        </div>
        <SIAActivation onSelect={handleModeSelect} />
      </div>
    );
  }

  const tabs = isExemptMode
    ? [{ value: "aer", label: "AER" }, { value: "report", label: "Report" }]
    : [
        { value: "aio", label: "AIO" },
        { value: "ddio", label: "DDIO" },
        { value: "rsio", label: "RSIO" },
        { value: "tre", label: "TRE" },
        { value: "aer", label: "AER" },
        { value: "report", label: "Report" },
      ];

  const totalFlags = (aioFindings?.triggers?.length || 0) + ddioFlags.length + rsioFlags.length;

  return (
    <div className="space-y-4">
      {/* AI Auto-Analyze Banner */}
      {autoSummary && (
        <div className="p-3 rounded-xl border border-indigo-200 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-900/20">
          <div className="flex items-start gap-2">
            <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-xs font-semibold text-indigo-800 dark:text-indigo-200">AI Analysis Summary</p>
              <p className="text-xs text-indigo-700 dark:text-indigo-300 mt-0.5">{autoSummary}</p>
            </div>
          </div>
        </div>
      )}

      {/* Mode badge */}
      <div className={`flex items-center justify-between p-3 rounded-xl border ${isExemptMode ? "bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-700" : "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-700"}`}>
        <div className="flex items-center gap-2">
          <CheckCircle2 className={`w-4 h-4 ${isExemptMode ? "text-amber-500" : "text-emerald-500"}`} />
          <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            {isExemptMode ? "Mode B — SIA Exempted (AER Required)" : `Mode A — SIA Active · ${totalFlags} flag${totalFlags !== 1 ? "s" : ""} triggered`}
          </span>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleAutoAnalyze} disabled={analyzing} className="text-indigo-600 border-indigo-300 hover:bg-indigo-50 dark:text-indigo-400 dark:border-indigo-600">
            {analyzing ? <><Loader2 className="w-3 h-3 animate-spin" /> Analyzing...</> : <><RefreshCw className="w-3 h-3" /> Re-Analyze</>}
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleSave(false)} disabled={saving}>
            {saving ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Save className="w-3 h-3 mr-1" />}
            Save
          </Button>
          <Button size="sm" onClick={() => handleSave(true)} disabled={saving || !canFinalize} className="bg-indigo-600 hover:bg-indigo-700 text-white">
            <FileText className="w-3 h-3 mr-1" /> Finalize SIA
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="bg-slate-100 dark:bg-slate-800 p-1 rounded-xl flex-wrap h-auto gap-1">
          {tabs.map((t) => (
            <TabsTrigger key={t.value} value={t.value} className="rounded-lg font-semibold text-xs px-3">
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* AIO */}
        <TabsContent value="aio" className="mt-4">
          <AIOPanel
            key={`aio-${analysisKey}`}
            findings={aioFindings}
            onChange={setAioFindings}
          />
        </TabsContent>

        {/* DDIO */}
        <TabsContent value="ddio" className="mt-4">
          <DDIOPanel
            key={`ddio-${analysisKey}`}
            flags={ddioFlags}
            onChange={setDdioFlags}
          />
        </TabsContent>

        {/* RSIO */}
        <TabsContent value="rsio" className="mt-4">
          <RSIOPanel
            key={`rsio-${analysisKey}`}
            flags={rsioFlags}
            onChange={setRsioFlags}
          />
        </TabsContent>

        {/* TRE */}
        <TabsContent value="tre" className="mt-4">
          <TREPanel
            key={`tre-${analysisKey}`}
            aioFindings={aioFindings}
            ddioFlags={ddioFlags}
            rsioFlags={rsioFlags}
            fixes={treFixes}
            onChange={setTreFixes}
          />
        </TabsContent>

        {/* AER */}
        <TabsContent value="aer" className="mt-4">
          <AERPanel
            entries={aerEntries}
            onChange={setAerEntries}
            exemptMode={isExemptMode}
          />
        </TabsContent>

        {/* Report Summary */}
        <TabsContent value="report" className="mt-4">
          <SIAReportSummary
            siaRecord={{
              mode,
              aer_entries: JSON.stringify(aerEntries),
              aio_findings: JSON.stringify(aioFindings || { primary_cohort: "", triggers: [] }),
              ddio_flags: JSON.stringify(ddioFlags),
              rsio_flags: JSON.stringify(rsioFlags),
              tre_fixes: JSON.stringify(treFixes),
            }}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}