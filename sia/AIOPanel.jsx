import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CheckCircle2, Circle, AlertTriangle, Users } from "lucide-react";
import { AIO_TRIGGERS, AIO_COHORTS } from "@/lib/siaRegistry";

export default function AIOPanel({ findings, onChange }) {
  const [primaryCohort, setPrimaryCohort] = useState(findings?.primary_cohort || "");
  const [triggered, setTriggered] = useState(() => {
    const map = {};
    (findings?.triggers || []).forEach((t) => { map[t.id] = t; });
    return map;
  });

  const [hpaOverrides, setHpaOverrides] = useState(() => {
    const map = {};
    (findings?.triggers || []).forEach((t) => { if (t.hpa_override) map[t.id] = t.hpa_override; });
    return map;
  });

  const toggleTrigger = (trigger) => {
    setTriggered((prev) => {
      const next = { ...prev };
      if (next[trigger.id]) {
        delete next[trigger.id];
      } else {
        next[trigger.id] = { ...trigger, triggered: true };
      }
      emit(next, hpaOverrides, primaryCohort);
      return next;
    });
  };

  const setHpaField = (triggerId, field, value) => {
    setHpaOverrides((prev) => {
      const next = { ...prev, [triggerId]: { ...(prev[triggerId] || {}), [field]: value } };
      emit(triggered, next, primaryCohort);
      return next;
    });
  };

  const emit = (trg, hpa, cohort) => {
    onChange({
      primary_cohort: cohort,
      triggers: Object.values(trg).map((t) => ({
        ...t,
        hpa_override: hpa[t.id] || null,
      })),
    });
  };

  const handleCohort = (v) => {
    setPrimaryCohort(v);
    emit(triggered, hpaOverrides, v);
  };

  const triggeredList = Object.keys(triggered);

  return (
    <div className="space-y-5">
      <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl text-sm text-blue-800 dark:text-blue-200">
        <p className="font-bold mb-1">AIO — Age Impact Overlay</p>
        <p>AIO identifies age-based harm risks created by system design assumptions — not user age. For each trigger, review evidence questions and activate if applicable.</p>
      </div>

      {/* Primary Cohort */}
      {triggeredList.length > 1 && (
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Primary Impacted Cohort (if one dominates)</Label>
          <Select value={primaryCohort} onValueChange={handleCohort}>
            <SelectTrigger className="w-64"><SelectValue placeholder="Select primary cohort..." /></SelectTrigger>
            <SelectContent>
              {AIO_COHORTS.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.label} ({c.range})</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {AIO_TRIGGERS.map((trigger) => {
        const isTriggered = !!triggered[trigger.id];
        const hpa = hpaOverrides[trigger.id] || {};
        return (
          <Card key={trigger.id} className={`border-2 transition-all ${isTriggered ? "border-violet-400 dark:border-violet-600 bg-violet-50 dark:bg-violet-900/10" : "border-slate-200 dark:border-slate-700"}`}>
            <CardHeader className="pb-2">
              <div className="flex items-start gap-3">
                <button onClick={() => toggleTrigger(trigger)} className="mt-1 flex-shrink-0">
                  {isTriggered
                    ? <CheckCircle2 className="w-5 h-5 text-violet-600" />
                    : <Circle className="w-5 h-5 text-slate-400" />
                  }
                </button>
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className="text-xs font-bold text-violet-600 dark:text-violet-400 font-mono">{trigger.id}</span>
                    <CardTitle className="text-sm text-slate-800 dark:text-slate-100">{trigger.label}</CardTitle>
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    {trigger.cohorts.map((c) => {
                      const cohort = AIO_COHORTS.find((x) => x.id === c);
                      return <Badge key={c} className="text-xs bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300"><Users className="w-3 h-3 mr-1" />{cohort?.label} ({cohort?.range})</Badge>;
                    })}
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="ml-8 space-y-3">
                {/* Evidence questions */}
                <div className="space-y-1">
                  {trigger.evidence_questions.map((q, i) => (
                    <p key={i} className="text-xs text-slate-600 dark:text-slate-400 flex items-start gap-1.5">
                      <span className="text-slate-400 flex-shrink-0">Q{i + 1}.</span> {q}
                    </p>
                  ))}
                </div>
                {/* Default HPA */}
                <div className="p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs space-y-1">
                  <p className="font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide text-xs mb-1">Default HPA</p>
                  <p><span className="font-semibold text-slate-700 dark:text-slate-200">Design Feature:</span> {trigger.hpa.design_feature}</p>
                  <p><span className="font-semibold text-slate-700 dark:text-slate-200">Structural Vulnerability:</span> {trigger.hpa.structural_vulnerability}</p>
                  <p><span className="font-semibold text-slate-700 dark:text-slate-200">Likely Harm Outcome:</span> {trigger.hpa.likely_harm_outcome}</p>
                </div>
                {/* If triggered, allow HPA override notes */}
                {isTriggered && (
                  <div className="p-3 bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700 rounded-lg space-y-2">
                    <p className="text-xs font-semibold text-violet-700 dark:text-violet-300">Assessor HPA Notes (optional override)</p>
                    <Textarea rows={2} placeholder="Design feature specific to this system..." value={hpa.design_feature || ""} onChange={(e) => setHpaField(trigger.id, "design_feature", e.target.value)} className="text-xs" />
                    <Textarea rows={2} placeholder="Structural vulnerability observed..." value={hpa.structural_vulnerability || ""} onChange={(e) => setHpaField(trigger.id, "structural_vulnerability", e.target.value)} className="text-xs" />
                    <Textarea rows={2} placeholder="Likely harm outcome for this system..." value={hpa.likely_harm_outcome || ""} onChange={(e) => setHpaField(trigger.id, "likely_harm_outcome", e.target.value)} className="text-xs" />
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}

      {triggeredList.length === 0 && (
        <div className="flex items-center gap-2 p-3 bg-slate-50 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-500">
          <AlertTriangle className="w-4 h-4" /> No AIO triggers selected. Activate triggers that apply to this system's design.
        </div>
      )}
    </div>
  );
}