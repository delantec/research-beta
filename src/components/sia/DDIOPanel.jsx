import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Circle, AlertTriangle } from "lucide-react";
import { DDIO_FLAGS } from "@/lib/siaRegistry";

const CATEGORY_COLORS = {
  "DD-1 (Access)": "bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300",
  "DD-2 (Skills)": "bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300",
  "DD-3 (Outcomes)": "bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300",
};

export default function DDIOPanel({ flags, onChange }) {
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

  const categories = ["DD-1 (Access)", "DD-2 (Skills)", "DD-3 (Outcomes)"];

  return (
    <div className="space-y-6">
      <div className="p-4 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-xl text-sm text-orange-800 dark:text-orange-200">
        <p className="font-bold mb-1">DDIO — Digital Divide Impact Overlay</p>
        <p>Identifies how digital systems reproduce inequality across Access (DD-1), Skills/Usability (DD-2), and Outcomes/Penalties (DD-3). Multiple flags may apply simultaneously.</p>
      </div>

      {categories.map((cat) => {
        const catFlags = DDIO_FLAGS.filter((f) => f.category === cat);
        return (
          <div key={cat} className="space-y-3">
            <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
              <Badge className={CATEGORY_COLORS[cat]}>{cat}</Badge>
            </h3>
            {catFlags.map((flag) => {
              const isTriggered = !!triggered[flag.id];
              const hpa = hpaOverrides[flag.id] || {};
              return (
                <Card key={flag.id} className={`border-2 transition-all ${isTriggered ? "border-orange-400 dark:border-orange-600 bg-orange-50 dark:bg-orange-900/10" : "border-slate-200 dark:border-slate-700"}`}>
                  <CardHeader className="pb-2">
                    <div className="flex items-start gap-3">
                      <button onClick={() => toggleFlag(flag)} className="mt-1 flex-shrink-0">
                        {isTriggered
                          ? <CheckCircle2 className="w-5 h-5 text-orange-500" />
                          : <Circle className="w-5 h-5 text-slate-400" />
                        }
                      </button>
                      <div>
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="text-xs font-bold text-orange-600 dark:text-orange-400 font-mono">{flag.id}</span>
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
                      <div className="p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs space-y-1">
                        <p className="font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide mb-1">HPA</p>
                        <p><span className="font-semibold text-slate-700 dark:text-slate-200">Design Feature:</span> {flag.hpa.design_feature}</p>
                        <p><span className="font-semibold text-slate-700 dark:text-slate-200">Structural Vulnerability:</span> {flag.hpa.structural_vulnerability}</p>
                        <p><span className="font-semibold text-slate-700 dark:text-slate-200">Likely Harm Outcome:</span> {flag.hpa.likely_harm_outcome}</p>
                      </div>
                      {isTriggered && (
                        <div className="p-3 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-700 rounded-lg space-y-2">
                          <p className="text-xs font-semibold text-orange-700 dark:text-orange-300">Assessor HPA Notes (optional override)</p>
                          <Textarea rows={2} placeholder="Design feature specific to this system..." value={hpa.design_feature || ""} onChange={(e) => setHpaField(flag.id, "design_feature", e.target.value)} className="text-xs" />
                          <Textarea rows={2} placeholder="Structural vulnerability observed..." value={hpa.structural_vulnerability || ""} onChange={(e) => setHpaField(flag.id, "structural_vulnerability", e.target.value)} className="text-xs" />
                          <Textarea rows={2} placeholder="Likely harm outcome for this system..." value={hpa.likely_harm_outcome || ""} onChange={(e) => setHpaField(flag.id, "likely_harm_outcome", e.target.value)} className="text-xs" />
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        );
      })}

      {Object.keys(triggered).length === 0 && (
        <div className="flex items-center gap-2 p-3 bg-slate-50 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-500">
          <AlertTriangle className="w-4 h-4" /> No DDIO flags triggered. Select all flags that apply — multiple may apply simultaneously.
        </div>
      )}
    </div>
  );
}