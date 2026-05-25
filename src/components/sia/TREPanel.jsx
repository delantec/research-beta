import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { AlertTriangle, Wrench, CheckCircle2, Lock } from "lucide-react";

// Collect all triggered findings and produce TRE entries
function collectFindings(aioFindings, ddioFlags, rsioFlags) {
  const findings = [];
  (aioFindings?.triggers || []).forEach((t) => {
    findings.push({
      id: `hpa-aio-${t.id}`,
      source: "AIO",
      flag_id: t.id,
      label: t.label,
      hpa: t.hpa_override || t.hpa,
    });
  });
  (ddioFlags || []).forEach((f) => {
    findings.push({
      id: `hpa-ddio-${f.id}`,
      source: "DDIO",
      flag_id: f.id,
      label: f.label,
      hpa: f.hpa_override || f.hpa,
    });
  });
  (rsioFlags || []).forEach((f) => {
    findings.push({
      id: `hpa-rsio-${f.id}`,
      source: "RSIO",
      flag_id: f.id,
      label: f.label,
      hpa: f.hpa_override || f.hpa,
    });
  });
  return findings;
}

const SOURCE_COLORS = {
  AIO: "bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300",
  DDIO: "bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300",
  RSIO: "bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300",
};

export default function TREPanel({ aioFindings, ddioFlags, rsioFlags, fixes, onChange }) {
  const findings = collectFindings(aioFindings, ddioFlags, rsioFlags);

  const [localFixes, setLocalFixes] = useState(() => {
    const map = {};
    (fixes || []).forEach((f) => { map[f.finding_id] = f; });
    return map;
  });

  const setFixField = (findingId, level, value) => {
    setLocalFixes((prev) => {
      const entry = prev[findingId] || { finding_id: findingId, l1: "", l2: "", l3: "" };
      const next = { ...prev, [findingId]: { ...entry, [level]: value } };
      onChange(Object.values(next));
      return next;
    });
  };

  const isComplete = (findingId) => {
    const f = localFixes[findingId];
    return f && f.l1?.trim().length > 5 && f.l2?.trim().length > 5 && f.l3?.trim().length > 5;
  };

  if (findings.length === 0) {
    return (
      <div className="p-6 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-center">
        <Lock className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
        <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">TRE Requires HPA Findings</p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          No AIO, DDIO, or RSIO flags have been triggered yet. TRE cannot run without valid HPA entries.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="p-4 bg-teal-50 dark:bg-teal-900/20 border border-teal-200 dark:border-teal-800 rounded-xl text-sm text-teal-800 dark:text-teal-200">
        <p className="font-bold mb-1">TRE — Targeted Remediation Engine</p>
        <p>For every HPA-validated harm, provide institutional fixes at all three levels. Fixes must be structural and system-level — never user-level or behavioral.</p>
      </div>

      <div className="grid grid-cols-3 gap-3 text-center">
        {[
          { key: "l1", label: "TRE-L1", sub: "Immediate Design Fix", color: "text-teal-600 dark:text-teal-400", bg: "bg-teal-50 dark:bg-teal-900/20 border-teal-200 dark:border-teal-700" },
          { key: "l2", label: "TRE-L2", sub: "Structural Redesign", color: "text-blue-600 dark:text-blue-400", bg: "bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-700" },
          { key: "l3", label: "TRE-L3", sub: "Governance & Policy", color: "text-purple-600 dark:text-purple-400", bg: "bg-purple-50 dark:bg-purple-900/20 border-purple-200 dark:border-purple-700" },
        ].map((l) => (
          <div key={l.key} className={`p-2 rounded-lg border text-xs ${l.bg}`}>
            <p className={`font-bold ${l.color}`}>{l.label}</p>
            <p className="text-slate-600 dark:text-slate-400">{l.sub}</p>
          </div>
        ))}
      </div>

      {findings.map((finding) => {
        const fx = localFixes[finding.id] || {};
        const complete = isComplete(finding.id);
        return (
          <Card key={finding.id} className={`border-2 ${complete ? "border-teal-300 dark:border-teal-600" : "border-slate-200 dark:border-slate-700"}`}>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${SOURCE_COLORS[finding.source]}`}>{finding.source}</span>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">{finding.flag_id}</span>
                <CardTitle className="text-sm flex-1">{finding.label}</CardTitle>
                {complete && <CheckCircle2 className="w-4 h-4 text-teal-500 flex-shrink-0" />}
              </div>
              {finding.hpa && (
                <div className="mt-2 p-2 bg-slate-50 dark:bg-slate-800 rounded text-xs space-y-0.5">
                  <p><span className="font-semibold">Design Feature:</span> {finding.hpa.design_feature}</p>
                  <p><span className="font-semibold">Structural Vulnerability:</span> {finding.hpa.structural_vulnerability}</p>
                  <p><span className="font-semibold">Likely Harm:</span> {finding.hpa.likely_harm_outcome}</p>
                </div>
              )}
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-teal-700 dark:text-teal-300">TRE-L1 — Immediate Design Fix <span className="text-red-500">*</span></Label>
                <Textarea rows={2} placeholder="Low-cost interaction change (e.g., remove urgency language, add state persistence)..." value={fx.l1 || ""} onChange={(e) => setFixField(finding.id, "l1", e.target.value)} className="text-xs" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-blue-700 dark:text-blue-300">TRE-L2 — Structural Redesign <span className="text-red-500">*</span></Label>
                <Textarea rows={2} placeholder="Workflow or architecture change (e.g., asynchronous pathways, simplified information hierarchies)..." value={fx.l2 || ""} onChange={(e) => setFixField(finding.id, "l2", e.target.value)} className="text-xs" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-purple-700 dark:text-purple-300">TRE-L3 — Governance & Policy Remedy <span className="text-red-500">*</span></Label>
                <Textarea rows={2} placeholder="Institutional accountability mechanism (e.g., grace period mandates, equity-review mandates)..." value={fx.l3 || ""} onChange={(e) => setFixField(finding.id, "l3", e.target.value)} className="text-xs" />
              </div>
              {!complete && (
                <p className="text-xs text-amber-500 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" /> All three fix levels are required.
                </p>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}