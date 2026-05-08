import React, { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Save, Loader2, CheckCircle2, FileText } from "lucide-react";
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
  const [aioFindings, setAioFindings] = useState(() => existingRecord?.aio_findings ? JSON.parse(existingRecord.aio_findings) : null);
  const [ddioFlags, setDdioFlags] = useState(() => existingRecord?.ddio_flags ? JSON.parse(existingRecord.ddio_flags) : []);
  const [rsioFlags, setRsioFlags] = useState(() => existingRecord?.rsio_flags ? JSON.parse(existingRecord.rsio_flags) : []);
  const [treFixes, setTreFixes] = useState(() => existingRecord?.tre_fixes ? JSON.parse(existingRecord.tre_fixes) : []);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("aer");
  const initialized = useRef(false);
  const { toast } = useToast();

  useEffect(() => {
    if (existingRecord && !initialized.current) {
      initialized.current = true;
      setRecord(existingRecord);
      setMode(existingRecord.mode);
      if (existingRecord.aer_entries) setAerEntries(JSON.parse(existingRecord.aer_entries));
      if (existingRecord.aio_findings) setAioFindings(JSON.parse(existingRecord.aio_findings));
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
        aio_findings: JSON.stringify(aioFindings),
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

  // Not yet activated
  if (!mode) {
    return <SIAActivation onSelect={handleModeSelect} />;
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
      {/* Mode badge */}
      <div className={`flex items-center justify-between p-3 rounded-xl border ${isExemptMode ? "bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-700" : "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-700"}`}>
        <div className="flex items-center gap-2">
          <CheckCircle2 className={`w-4 h-4 ${isExemptMode ? "text-amber-500" : "text-emerald-500"}`} />
          <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            {isExemptMode ? "Mode B — SIA Exempted (AER Required)" : `Mode A — SIA Active · ${totalFlags} flag${totalFlags !== 1 ? "s" : ""} triggered`}
          </span>
        </div>
        <div className="flex gap-2">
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
            findings={aioFindings}
            onChange={setAioFindings}
          />
        </TabsContent>

        {/* DDIO */}
        <TabsContent value="ddio" className="mt-4">
          <DDIOPanel
            flags={ddioFlags}
            onChange={setDdioFlags}
          />
        </TabsContent>

        {/* RSIO */}
        <TabsContent value="rsio" className="mt-4">
          <RSIOPanel
            flags={rsioFlags}
            onChange={setRsioFlags}
          />
        </TabsContent>

        {/* TRE */}
        <TabsContent value="tre" className="mt-4">
          <TREPanel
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
              aio_findings: JSON.stringify(aioFindings),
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