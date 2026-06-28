import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { CheckCircle, XCircle, AlertTriangle, ShieldCheck, Loader2, ChevronDown, ChevronUp, Sparkles } from "lucide-react";

export default function PaperCheckerPanel({ paperId, onPassedChange }) {
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [showPassed, setShowPassed] = useState(false);

  const runCheck = async () => {
    setRunning(true);
    setResult(null);
    setError(null);
    setProgress(0);

    // Animate progress bar while waiting for the function
    let p = 0;
    const interval = setInterval(() => {
      p = Math.min(p + Math.random() * 8, 88);
      setProgress(Math.round(p));
    }, 300);

    try {
      const res = await base44.functions.invoke("checkResearchPaper", { researchPaperId: paperId });
      clearInterval(interval);
      setProgress(100);
      if (res.data?.error) throw new Error(res.data.error);
      setResult(res.data);
      if (onPassedChange) onPassedChange(res.data.passedPublication);
    } catch (err) {
      clearInterval(interval);
      setProgress(0);
      setError(err.message);
    } finally {
      setRunning(false);
    }
  };

  const scoreColor = result
    ? result.score >= 85 ? "text-emerald-400" : result.score >= 60 ? "text-amber-400" : "text-red-400"
    : "text-slate-400";

  const scoreBg = result
    ? result.score >= 85 ? "bg-emerald-900/30 border-emerald-700/40" : result.score >= 60 ? "bg-amber-900/30 border-amber-700/40" : "bg-red-900/30 border-red-700/40"
    : "bg-slate-800 border-slate-700";

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-indigo-400" />
          <span className="text-sm font-semibold text-slate-200">APA Compliance Check</span>
        </div>
        <Button
          size="sm"
          onClick={runCheck}
          disabled={running || !paperId}
          className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs gap-1.5"
        >
          {running ? <Loader2 className="w-3 h-3 animate-spin" /> : <ShieldCheck className="w-3 h-3" />}
          {running ? "Checking…" : "Run Check"}
        </Button>
      </div>

      <div className="p-5 space-y-4">
        {/* Progress Bar */}
        {(running || progress > 0) && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">
                {running ? "Analyzing APA compliance…" : "Check complete"}
              </span>
              <span className="text-xs text-slate-400 font-mono">{progress}%</span>
            </div>
            <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${progress}%`,
                  background: progress === 100
                    ? (result?.passedPublication ? '#10b981' : '#f59e0b')
                    : '#6366f1'
                }}
              />
            </div>
            {running && (
              <div className="grid grid-cols-2 gap-1 mt-2">
                {[
                  "Checking title page…",
                  "Validating abstract…",
                  "Scanning citations…",
                  "Cross-referencing…",
                  "Checking sections…",
                  "Analyzing writing quality…",
                ].map((step, i) => (
                  <div key={i} className={`text-xs flex items-center gap-1 transition-opacity duration-500 ${progress > i * 14 ? 'text-indigo-300 opacity-100' : 'text-slate-600 opacity-40'}`}>
                    {progress > (i + 1) * 14
                      ? <CheckCircle className="w-2.5 h-2.5 text-emerald-400 flex-shrink-0" />
                      : <div className="w-2.5 h-2.5 rounded-full border border-slate-600 flex-shrink-0" />}
                    {step}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="flex items-center gap-2 p-3 bg-red-900/20 border border-red-700/40 rounded-lg">
            <XCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
            <p className="text-xs text-red-300">{error}</p>
          </div>
        )}

        {/* Results */}
        {result && !running && (
          <div className="space-y-4">
            {/* Score Card */}
            <div className={`flex items-center gap-4 p-4 rounded-xl border ${scoreBg}`}>
              <div className="text-center">
                <p className={`text-3xl font-bold font-mono ${scoreColor}`}>{result.score}%</p>
                <p className="text-xs text-slate-400 mt-0.5">APA Score</p>
              </div>
              <div className="flex-1">
                <p className={`text-sm font-semibold ${result.passedPublication ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {result.passedPublication ? '✓ Ready for Publication' : '⚠ Corrections Required'}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  {result.checksPassedCount}/{result.totalChecks} checks passed ·{' '}
                  {result.issues.length} error{result.issues.length !== 1 ? 's' : ''} ·{' '}
                  {result.warnings.length} warning{result.warnings.length !== 1 ? 's' : ''}
                </p>
                {result.stats && (
                  <p className="text-xs text-slate-500 mt-0.5">
                    {result.stats.totalWords} words · {result.stats.inTextCitationsFound} citations · {result.stats.referencesFound} references
                  </p>
                )}
              </div>
            </div>

            {/* Errors */}
            {result.issues.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-red-400 uppercase tracking-wide">Errors (must fix before publishing)</p>
                {result.issues.map((issue, i) => (
                  <div key={i} className="flex gap-2 p-3 bg-red-900/10 border border-red-800/30 rounded-lg">
                    <XCircle className="w-3.5 h-3.5 text-red-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-semibold text-red-300">{issue.section}</p>
                      <p className="text-xs text-slate-300 mt-0.5">{issue.message}</p>
                      {issue.details?.length > 0 && (
                        <ul className="mt-1 space-y-0.5">
                          {issue.details.map((d, j) => (
                            <li key={j} className="text-xs text-slate-500 font-mono pl-2 border-l border-red-800/40">{d}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Warnings */}
            {result.warnings.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-amber-400 uppercase tracking-wide">Warnings (recommended fixes)</p>
                {result.warnings.map((w, i) => (
                  <div key={i} className="flex gap-2 p-3 bg-amber-900/10 border border-amber-800/30 rounded-lg">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-semibold text-amber-300">{w.section}</p>
                      <p className="text-xs text-slate-300 mt-0.5">{w.message}</p>
                      {w.details?.length > 0 && (
                        <ul className="mt-1 space-y-0.5">
                          {w.details.map((d, j) => (
                            <li key={j} className="text-xs text-slate-500 font-mono pl-2 border-l border-amber-800/40">{d}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* AI Writing Quality */}
            {result.qualityFeedback?.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-indigo-400 uppercase tracking-wide flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3" /> Writing Quality Observations
                </p>
                {result.qualityFeedback.map((obs, i) => (
                  <div key={i} className="flex gap-2 p-3 bg-indigo-900/10 border border-indigo-800/30 rounded-lg">
                    <span className="text-indigo-400 font-bold text-xs flex-shrink-0">{i + 1}.</span>
                    <p className="text-xs text-slate-300">{obs}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Passed checks (collapsible) */}
            {result.passed.length > 0 && (
              <div>
                <button
                  onClick={() => setShowPassed(p => !p)}
                  className="flex items-center gap-1.5 text-xs text-emerald-400 hover:text-emerald-300 transition-colors"
                >
                  {showPassed ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  {result.passed.length} checks passed
                </button>
                {showPassed && (
                  <div className="mt-2 space-y-1">
                    {result.passed.map((p, i) => (
                      <div key={i} className="flex items-center gap-2 text-xs text-slate-400">
                        <CheckCircle className="w-3 h-3 text-emerald-500 flex-shrink-0" />
                        {p}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Empty state */}
        {!running && !result && !error && (
          <p className="text-xs text-slate-500 text-center py-3">
            {paperId ? "Run a check to validate APA 7th Edition compliance before publishing." : "Save your paper first, then run the compliance check."}
          </p>
        )}
      </div>
    </div>
  );
}