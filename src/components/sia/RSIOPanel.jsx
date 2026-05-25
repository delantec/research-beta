import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { CheckCircle2, Circle, AlertTriangle, ShieldAlert } from "lucide-react";
import { RSIO_FLAGS } from "@/lib/siaRegistry";

export default function RSIOPanel({ flags, onChange }) {
  const [triggered, setTriggered] = useState(() => {
    const map = {};
    (flags || []).forEach((f) => { map[f.id] = f; });
    return map;
  });
  const [hpaOverrides, setHpaOverrides] = useState(() => {
    const map = {};
    (flags || []).forEach((f) => { if (f.hpa_override) map[f.id] = f.hpa_override; });
    return map;
  });

  const toggleFlag = (flag) => {
    setTriggered((prev) => {
      const next = { ...prev };
      if (next[flag.id]) {
        delete next[flag.id];
      } else {
        next[flag.id] = { ...flag, triggered: true };
      }
      emit(next, hpaOverrides);
      return next;
    });
  };

  const setHpaField = (flagId, field, value) => {
    setHpaOverrides((prev) => {
      const next = { ...prev, [flagId]: { ...(prev[flagId] || {}), [field]: value } };
      emit(triggered, next);
      return next;
    });
  };

  const emit = (trg, hpa) => {
    onChange(Object.values(trg).map((f) => ({ ...f, hpa_override: hpa[f.id] || null })));
  };

  return (
    <div className="space-y-5">
      <div className="p-4 bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 rounded-xl text-sm text-rose-800 dark:text-rose-200">
        <p className="font-bold mb-1">RSIO — Racialized Structural Impact Overlay</p>
        <p>
          RSIO is race-aware, not race-assigning. It identifies design patterns that sociology shows disproportionately burden racially marginalized populations.
          <strong> You never identify race. You identify racialized conditions.</strong>
        </p>
      </div>

      <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
        <ShieldAlert className="w-4 h-4 flex-shrink-0 mt-0.5" />
        <span>
          <strong>Correct output language:</strong> "This system exhibits racialized structural attention risk due to bureaucratic density and penalty-weighted compliance." — 
          <strong> Never:</strong> "This harms [specific racial group] users."
        </span>
      </div>

      {RSIO_FLAGS.map((flag) => {
        const isTriggered = !!triggered[flag.id];
        const hpa = hpaOverrides[flag.id] || {};
        return (
          <Card key={flag.id} className={`border-2 transition-all ${isTriggered ? "border-rose-400 dark:border-rose-600 bg-rose-50 dark:bg-rose-900/10" : "border-slate-200 dark:border-slate-700"}`}>
            <CardHeader className="pb-2">
              <div className="flex items-start gap-3">
                <button onClick={() => toggleFlag(flag)} className="mt-1 flex-shrink-0">
                  {isTriggered
                    ? <CheckCircle2 className="w-5 h-5 text-rose-500" />
                    : <Circle className="w-5 h-5 text-slate-400" />
                  }
                </button>
                <div>
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-xs font-bold text-rose-600 dark:text-rose-400 font-mono">{flag.id}</span>
                    <CardTitle className="text-sm">{flag.label}</CardTitle>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{flag.trigger}</p>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="ml-8 space-y-3">
                <div className="space-y-1">
                  {flag.evidence_questions.map((q, i) => (
                    <p key={i} className="text-xs text-slate-600 dark:text-slate-400 flex gap-1.5">
                      <span className="text-slate-400 flex-shrink-0">Q{i+1}.</span> {q}
                    </p>
                  ))}
                </div>
                <div className="p-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs text-slate-500 dark:text-slate-400 italic">
                  Sociological Mechanism: {flag.sociological_mechanism}
                </div>
                <div className="p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs space-y-1">
                  <p className="font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide mb-1">HPA</p>
                  <p><span className="font-semibold text-slate-700 dark:text-slate-200">Design Feature:</span> {flag.hpa.design_feature}</p>
                  <p><span className="font-semibold text-slate-700 dark:text-slate-200">Structural Vulnerability:</span> {flag.hpa.structural_vulnerability}</p>
                  <p><span className="font-semibold text-slate-700 dark:text-slate-200">Likely Harm Outcome:</span> {flag.hpa.likely_harm_outcome}</p>
                </div>
                {isTriggered && (
                  <div className="p-3 bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-700 rounded-lg space-y-2">
                    <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">Assessor HPA Notes (optional override — system properties only, no demographic inference)</p>
                    <Textarea rows={2} placeholder="Specific design feature observed in this system (reference system properties only)..." value={hpa.design_feature || ""} onChange={(e) => setHpaField(flag.id, "design_feature", e.target.value)} className="text-xs" />
                    <Textarea rows={2} placeholder="Structural vulnerability specific to this system's deployment context..." value={hpa.structural_vulnerability || ""} onChange={(e) => setHpaField(flag.id, "structural_vulnerability", e.target.value)} className="text-xs" />
                    <Textarea rows={2} placeholder="Likely harm outcome (institutional language only, no demographic assignment)..." value={hpa.likely_harm_outcome || ""} onChange={(e) => setHpaField(flag.id, "likely_harm_outcome", e.target.value)} className="text-xs" />
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}

      {Object.keys(triggered).length === 0 && (
        <div className="flex items-center gap-2 p-3 bg-slate-50 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-500">
          <AlertTriangle className="w-4 h-4" /> No RSIO flags triggered. Review each flag's trigger conditions against the system's design.
        </div>
      )}
    </div>
  );
}