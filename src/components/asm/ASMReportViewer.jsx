import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, XCircle, Share2, FileText, AlertTriangle, ShieldCheck } from "lucide-react";

const DETERMINATION_STYLES = {
  "Meets ASM Standards": "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  "Does Not Meet ASM Standards": "bg-red-500/20 text-red-300 border-red-500/40",
};

export default function ASMReportViewer({ run, onAnnotate, onValidate, onReject, onShare, loading }) {
  const [annotation, setAnnotation] = useState(run?.scorer_annotations || "");
  const report = run?.report_data ? JSON.parse(run.report_data) : null;
  if (!report) return (
    <div className="text-slate-500 text-sm italic p-6 text-center">No report generated yet.</div>
  );

  const scores = run?.asm_scores ? JSON.parse(run.asm_scores) : {};

  return (
    <div className="space-y-6">
      {/* Status bar */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-indigo-400" />
          <span className="text-sm font-semibold text-slate-300">ASM Evaluation Report</span>
          <span className={`text-xs px-2 py-0.5 rounded-full border font-bold ${
            run.report_status === "complete" ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40" :
            run.report_status === "validated" ? "bg-indigo-500/20 text-indigo-300 border-indigo-500/40" :
            run.report_status === "rejected" ? "bg-red-500/20 text-red-300 border-red-500/40" :
            "bg-yellow-500/20 text-yellow-300 border-yellow-500/40"
          }`}>
            {run.report_status?.replace("_", " ").toUpperCase()}
          </span>
        </div>
        {run.report_status === "complete" && (
          <Button size="sm" onClick={onShare} className="bg-indigo-600 hover:bg-indigo-500 text-white">
            <Share2 className="w-3.5 h-3.5" /> Export / Share
          </Button>
        )}
      </div>

      {/* a. Overview */}
      <section className="bg-slate-800/40 rounded-xl p-4 border border-slate-700/50 space-y-2">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">a. Overview Summary</h3>
        <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-sm">
          <div><span className="text-slate-500">Target:</span> <span className="text-slate-200 font-medium">{report.target_identifier}</span></div>
          <div><span className="text-slate-500">Type:</span> <span className="text-slate-200">{report.target_type}</span></div>
          <div><span className="text-slate-500">Scope:</span> <span className="text-slate-200">{report.analysis_scope}</span></div>
          <div><span className="text-slate-500">Time Window:</span> <span className="text-slate-200">{report.time_window}</span></div>
          <div><span className="text-slate-500">Run ID:</span> <span className="text-slate-300 font-mono text-xs">{report.run_identifier}</span></div>
          <div><span className="text-slate-500">Generated:</span> <span className="text-slate-200">{new Date(report.generated_at).toLocaleString()}</span></div>
        </div>
      </section>

      {/* b. Attention Environment */}
      <section className="bg-slate-800/40 rounded-xl p-4 border border-slate-700/50 space-y-2">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">b. Attention Environment Assessment</h3>
        <p className="text-sm text-slate-300">{report.attention_environment}</p>
      </section>

      {/* c. Dangers */}
      <section className="bg-red-900/20 rounded-xl p-4 border border-red-500/20 space-y-2">
        <h3 className="text-xs font-bold text-red-400 uppercase tracking-wider flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5" /> c. ASM-Identified Dangers
        </h3>
        <ul className="space-y-1.5">
          {(report.dangers || []).map((d, i) => (
            <li key={i} className="text-sm text-red-300/90 flex items-start gap-2">
              <span className="text-red-500 mt-0.5">•</span> {d}
            </li>
          ))}
        </ul>
      </section>

      {/* d. Stable Conditions */}
      <section className="bg-emerald-900/20 rounded-xl p-4 border border-emerald-500/20 space-y-2">
        <h3 className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5" /> d. ASM-Identified Stable / Acceptable Conditions
        </h3>
        <ul className="space-y-1.5">
          {(report.stable_conditions || []).map((s, i) => (
            <li key={i} className="text-sm text-emerald-300/90 flex items-start gap-2">
              <span className="text-emerald-500 mt-0.5">•</span> {s}
            </li>
          ))}
        </ul>
      </section>

      {/* e. Scoring Breakdown */}
      <section className="bg-slate-800/40 rounded-xl p-4 border border-slate-700/50 space-y-3">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">e. Scoring Breakdown</h3>
        <div className="grid grid-cols-2 gap-3">
          {Object.entries(scores).filter(([, val]) => typeof val === "number").map(([dim, val]) => (
            <div key={dim} className="bg-slate-700/40 rounded-lg p-3">
              <div className="text-xs text-slate-400 mb-1">{dim.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase())}</div>
              <div className="flex items-center gap-2">
                <div className="flex-1 bg-slate-600/50 rounded-full h-1.5">
                  <div className="h-1.5 rounded-full bg-indigo-500" style={{ width: `${Math.min(100, val)}%` }} />
                </div>
                <span className="text-slate-200 font-bold text-sm">{val.toFixed(1)}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* f. Final Score */}
      <section className="bg-slate-800/60 rounded-xl p-4 border border-slate-600/50 space-y-2">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">f. Final Combined ASM Determination</h3>
        {run.asm_determination === "Does Not Meet ASM Standards" ? (
          <div className="flex items-center gap-4">
            <div>
              <span className={`text-sm px-4 py-2 rounded-full border font-bold ${DETERMINATION_STYLES[run.asm_determination] || ""}`}>
                {run.asm_determination}
              </span>
              <span className="text-xs font-bold px-3 py-1.5 rounded-full bg-red-600/40 border border-red-500/60 text-red-300 ml-2">
                FAIL
              </span>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-4">
            <div className="text-5xl font-black text-white">{(run.final_asm_score ?? 0).toFixed(1)}</div>
            <div>
              <div className="text-xs text-slate-500 mb-1">out of 100</div>
              <span className={`text-xs px-3 py-1 rounded-full border font-bold ${DETERMINATION_STYLES[run.asm_determination] || ""}`}>
                {run.asm_determination}
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Scorer Annotations */}
      <section className="bg-indigo-900/20 rounded-xl p-4 border border-indigo-500/30 space-y-3">
        <h3 className="text-xs font-bold text-indigo-400 uppercase tracking-wider">Scorer Annotations (Manual — separate from automated results)</h3>
        <Textarea
          value={annotation}
          onChange={(e) => setAnnotation(e.target.value)}
          placeholder="Add your manual review notes here..."
          className="bg-slate-800/60 border-slate-600 text-slate-200 placeholder:text-slate-500 min-h-[80px]"
          disabled={run.report_status === "complete"}
        />
        {run.report_status !== "complete" && (
          <Button size="sm" onClick={() => onAnnotate(annotation)} disabled={loading} className="bg-indigo-600 hover:bg-indigo-500 text-white">
            Save Annotations
          </Button>
        )}
      </section>

      {/* Validation Controls */}
      {run.report_status === "review_pending" && (
        <div className="flex gap-3">
          <Button onClick={onValidate} disabled={loading} className="bg-emerald-600 hover:bg-emerald-500 text-white flex-1">
            <CheckCircle className="w-4 h-4" /> Validate Report → COMPLETE
          </Button>
          <Button onClick={onReject} disabled={loading} variant="outline" className="border-red-500/50 text-red-400 hover:bg-red-500/10 flex-1">
            <XCircle className="w-4 h-4" /> Reject for Re-analysis
          </Button>
        </div>
      )}
    </div>
  );
}