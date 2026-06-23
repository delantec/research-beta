import React, { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import AssessmentPlatformCard from "./AssessmentPlatformCard";

export default function AssessmentASMPanel({ assessment, allScores, siaRecord }) {
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);

  const signalData = (() => {
    if (!siaRecord) return null;
    let aioCount = null, ddioCount = null, rsioCount = null;
    try {
      const aio = siaRecord.aio_findings ? JSON.parse(siaRecord.aio_findings) : null;
      const triggers = aio?.triggers || (Array.isArray(aio) ? aio : []);
      aioCount = triggers.filter((t) => t.triggered).length;
    } catch {}
    try {
      const ddio = siaRecord.ddio_flags ? JSON.parse(siaRecord.ddio_flags) : [];
      ddioCount = (Array.isArray(ddio) ? ddio : []).filter((f) => f.triggered).length;
    } catch {}
    try {
      const rsio = siaRecord.rsio_flags ? JSON.parse(siaRecord.rsio_flags) : [];
      rsioCount = (Array.isArray(rsio) ? rsio : []).filter((f) => f.triggered).length;
    } catch {}
    return {
      aio_signals: aioCount,
      ddio_signals: ddioCount,
      rsio_signals: rsioCount,
      signals_detected: (aioCount ?? 0) + (ddioCount ?? 0) + (rsioCount ?? 0),
    };
  })();

  const loadRecord = useCallback(async () => {
    setLoading(true);
    try {
      const records = await base44.entities.SocialPressureInput.filter({ assessment_id: assessment.id });
      const existing = records.find((r) => r.snapshot_label === "assessment-import");
      setRecord(existing || null);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [assessment.id]);

  const handleImport = useCallback(async () => {
    setImporting(true);
    try {
      await base44.functions.invoke("autoImportToSocialPressure", { assessmentId: assessment.id });
      await loadRecord();
    } catch (e) {
      console.error(e);
    } finally {
      setImporting(false);
    }
  }, [assessment.id, loadRecord]);

  // On mount: always re-import to pick up latest scores, then load the card
  useEffect(() => {
    handleImport();
  }, [assessment.id]);

  if (loading || importing) {
    return (
      <div className="flex items-center justify-center py-16 gap-2 text-slate-400">
        <Loader2 className="w-5 h-5 animate-spin" />
        <span className="text-sm">{importing ? "Syncing assessment data into ASM…" : "Loading…"}</span>
      </div>
    );
  }

  if (!record) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3 text-slate-400">
        <p className="text-sm">No ASM record found for this assessment.</p>
        <Button size="sm" variant="outline" onClick={handleImport} disabled={importing}>
          <RefreshCw className="w-4 h-4 mr-1" /> Retry Import
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          ASM data is synced from this assessment. Re-sync after scoring to update metrics.
        </p>
        <Button size="sm" variant="outline" onClick={handleImport} disabled={importing}>
          {importing ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : <RefreshCw className="w-3.5 h-3.5 mr-1" />}
          Re-sync
        </Button>
      </div>
      <AssessmentPlatformCard
        record={record}
        onSaved={loadRecord}
        platformInputValues={{}}
        signalData={signalData}
      />
    </div>
  );
}