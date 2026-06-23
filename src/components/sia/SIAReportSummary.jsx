import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, MinusCircle, Users, Flag, ShieldAlert, Wrench, FileText } from "lucide-react";

// Severity weights for SIA impact scoring
const SEVERITY_WEIGHTS = { critical: 100, high: 75, severe: 75, moderate: 45, low: 20 };

function getSeverityFromHPA(hpa) {
  if (!hpa) return "low";
  const text = JSON.stringify(hpa).toLowerCase();
  if (text.includes("critical") || text.includes("severe")) return "critical";
  if (text.includes("high")) return "high";
  if (text.includes("moderate")) return "moderate";
  return "low";
}

function computeSIAScore(aioTriggers, ddio, rsio, mode) {
  if (mode === "B_exempt") return null; // Exempt mode has no SIA score
  const allFlags = [
    ...aioTriggers.map(t => ({ hpa: t.hpa_override || t.hpa, confirmed: t.confirmed !== false })),
    ...ddio.map(f => ({ hpa: f.hpa_override || f.hpa, confirmed: f.confirmed !== false })),
    ...rsio.map(f => ({ hpa: f.hpa_override || f.hpa, confirmed: f.confirmed !== false })),
  ];
  if (allFlags.length === 0) return 0;
  const confirmedFlags = allFlags.filter(f => f.confirmed);
  if (confirmedFlags.length === 0) return 0;
  const total = confirmedFlags.reduce((sum, f) => sum + (SEVERITY_WEIGHTS[getSeverityFromHPA(f.hpa)] || 20), 0);
  const maxPossible = confirmedFlags.length * 100;
  return Math.min(100, Math.round((total / maxPossible) * 100));
}

function getSIAClassification(score) {
  if (score === null) return null;
  if (score >= 75) return { label: "Critical Risk", color: "text-red-600 dark:text-red-400", bg: "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-700" };
  if (score >= 50) return { label: "High Risk", color: "text-orange-600 dark:text-orange-400", bg: "bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-700" };
  if (score >= 25) return { label: "Moderate Risk", color: "text-yellow-600 dark:text-yellow-400", bg: "bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-700" };
  return { label: "Low Risk", color: "text-emerald-600 dark:text-emerald-400", bg: "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-700" };
}

export default function SIAReportSummary({ siaRecord }) {
  if (!siaRecord) return null;

  const mode = siaRecord.mode;
  const aer = siaRecord.aer_entries ? JSON.parse(siaRecord.aer_entries) : [];
  const aio = siaRecord.aio_findings ? JSON.parse(siaRecord.aio_findings) : null;
  const ddio = siaRecord.ddio_flags ? JSON.parse(siaRecord.ddio_flags) : [];
  const rsio = siaRecord.rsio_flags ? JSON.parse(siaRecord.rsio_flags) : [];
  const hpa = siaRecord.hpa_entries ? JSON.parse(siaRecord.hpa_entries) : [];
  const tre = siaRecord.tre_fixes ? JSON.parse(siaRecord.tre_fixes) : [];

  const aioTriggers = aio?.triggers || [];
  const totalFlags = aioTriggers.length + ddio.length + rsio.length;

  const siaScore = computeSIAScore(aioTriggers, ddio, rsio, mode);
  const siaClass = getSIAClassification(siaScore);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3 p-4 bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-indigo-900/30 dark:to-purple-900/30 border border-indigo-100 dark:border-indigo-800 rounded-xl">
        <div className="flex-1">
          <h2 className="text-base font-bold text-indigo-900 dark:text-indigo-200">SIA Report Summary</h2>
          <p className="text-xs text-indigo-600 dark:text-indigo-400">Sociological Impact Assessment — appended to CAS report</p>
        </div>
        <Badge className={mode === "A_include" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300" : "bg-amber-100 text-amber-700"}>
          {mode === "A_include" ? "Mode A — Included" : "Mode B — Exempted"}
        </Badge>
      </div>

      {/* SIA Score */}
      {siaScore !== null && siaClass && (
        <div className={`p-4 rounded-xl border ${siaClass.bg} flex items-center justify-between`}>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider opacity-70 mb-0.5">SIA Impact Score</p>
            <p className={`text-4xl font-bold ${siaClass.color}`}>{siaScore} <span className="text-base font-medium opacity-60">/100</span></p>
            <p className={`text-sm font-bold mt-1 ${siaClass.color}`}>{siaClass.label}</p>
            <p className="text-xs opacity-60 mt-0.5">Based on {aioTriggers.length + ddio.length + rsio.length} confirmed sociological flags across AIO, DDIO, and RSIO</p>
          </div>
          <Badge className={`text-sm px-3 py-1 ${siaClass.color} bg-transparent border-current`}>{siaClass.label}</Badge>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "AIO Triggers", value: aioTriggers.length, icon: Users, color: "text-violet-600" },
          { label: "DDIO Flags", value: ddio.length, icon: Flag, color: "text-orange-600" },
          { label: "RSIO Flags", value: rsio.length, icon: ShieldAlert, color: "text-rose-600" },
          { label: "TRE Fixes", value: tre.length * 3, icon: Wrench, color: "text-teal-600" },
        ].map((stat) => (
          <Card key={stat.label} className="border border-slate-200 dark:border-slate-700">
            <CardContent className="pt-4 pb-4 text-center">
              <stat.icon className={`w-5 h-5 mx-auto mb-1 ${stat.color}`} />
              <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{stat.value}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{stat.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* AER Section */}
      {aer.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
            <MinusCircle className="w-4 h-4 text-amber-500" /> AER Exemption Records ({aer.length})
          </h3>
          {aer.map((entry, i) => (
            <div key={i} className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-lg text-xs space-y-1">
              <div className="flex gap-2 flex-wrap">
                <span className="font-bold text-amber-700 dark:text-amber-300">{entry.scope}</span>
                <span className="text-amber-600 dark:text-amber-400">{entry.category}</span>
              </div>
              <p className="text-slate-700 dark:text-slate-200">{entry.justification}</p>
              <p className="text-slate-500 dark:text-slate-400">Evidence: {entry.evidence_reference}</p>
            </div>
          ))}
        </div>
      )}

      {/* AIO Findings */}
      {aioTriggers.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
            <Users className="w-4 h-4 text-violet-500" /> AIO — Age Impact Findings
          </h3>
          {aio?.primary_cohort && (
            <p className="text-xs text-violet-600 dark:text-violet-300 font-semibold">Primary Impacted Cohort: {aio.primary_cohort}</p>
          )}
          {aioTriggers.map((t, i) => (
            <HarmCard key={i} source="AIO" id={t.id} label={t.label} hpa={t.hpa_override || t.hpa} color="violet" />
          ))}
        </div>
      )}

      {/* DDIO Flags */}
      {ddio.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
            <Flag className="w-4 h-4 text-orange-500" /> DDIO — Digital Divide Flags
          </h3>
          {ddio.map((f, i) => (
            <HarmCard key={i} source="DDIO" id={f.id} label={f.label} hpa={f.hpa_override || f.hpa} color="orange" />
          ))}
        </div>
      )}

      {/* RSIO Flags */}
      {rsio.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-500" /> RSIO — Racialized Structural Risk Flags
          </h3>
          {rsio.map((f, i) => (
            <HarmCard key={i} source="RSIO" id={f.id} label={f.label} hpa={f.hpa_override || f.hpa} color="rose" />
          ))}
        </div>
      )}

      {/* TRE Fixes */}
      {tre.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
            <Wrench className="w-4 h-4 text-teal-500" /> TRE — Required Institutional Fixes
          </h3>
          {tre.map((fix, i) => (
            <div key={i} className="p-3 bg-teal-50 dark:bg-teal-900/20 border border-teal-200 dark:border-teal-700 rounded-lg text-xs space-y-1.5">
              <p className="font-mono text-teal-700 dark:text-teal-300 font-bold text-xs">{fix.finding_id}</p>
              {fix.l1 && <p><span className="font-bold text-teal-600">L1 (Design):</span> {fix.l1}</p>}
              {fix.l2 && <p><span className="font-bold text-blue-600">L2 (Structural):</span> {fix.l2}</p>}
              {fix.l3 && <p><span className="font-bold text-purple-600">L3 (Governance):</span> {fix.l3}</p>}
            </div>
          ))}
        </div>
      )}

      <div className="p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-500 dark:text-slate-400">
        <FileText className="w-3.5 h-3.5 inline mr-1" />
        SIA findings are appended to the final CAS report. CAS certification tier is unaffected by SIA results.
      </div>
    </div>
  );
}

function HarmCard({ source, id, label, hpa, color }) {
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
          <p><span className="font-semibold">Design Feature:</span> {hpa.design_feature}</p>
          <p><span className="font-semibold">Structural Vulnerability:</span> {hpa.structural_vulnerability}</p>
          <p><span className="font-semibold">Likely Harm:</span> {hpa.likely_harm_outcome}</p>
        </div>
      )}
    </div>
  );
}