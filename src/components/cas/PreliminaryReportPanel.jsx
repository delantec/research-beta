import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { FileSearch, Loader2, RefreshCw, AlertTriangle } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

const CAS_COLORS = { AEA: "bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300", AIS: "bg-violet-50 dark:bg-violet-900/20 border-violet-200 dark:border-violet-800 text-violet-800 dark:text-violet-300", SPI: "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300" };

export default function PreliminaryReportPanel({ assessment, onRefresh }) {
  const [generating, setGenerating] = useState(false);
  const { toast } = useToast();

  const report = assessment.preliminary_report ? JSON.parse(assessment.preliminary_report) : null;
  const hasSignals = !!assessment.detected_signals;

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      await base44.functions.invoke("generatePreliminaryReport", { assessment_id: assessment.id });
      toast({ title: "Report generated", description: "C.A.S. Preliminary Assessment document is ready." });
      onRefresh?.();
    } catch (err) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setGenerating(false);
    }
  };

  const SignalSection = ({ title, items, colorClass }) => {
    if (!items || items.length === 0) return null;
    return (
      <div className="space-y-2">
        <h4 className="text-sm font-bold text-slate-700 dark:text-slate-200">{title}</h4>
        {items.map((item, i) => (
          <div key={i} className={`p-3 border rounded-xl ${colorClass}`}>
            <p className="font-semibold text-sm">{item.signal}</p>
            <p className="text-sm mt-0.5">{item.description}</p>
            <p className="text-xs italic mt-1 font-semibold">{item.label}</p>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Generate button */}
      <div className="flex items-center justify-between gap-4 p-4 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl">
        <div className="flex items-center gap-3">
          <FileSearch className="w-5 h-5 text-indigo-600" />
          <div>
            <p className="font-semibold text-slate-800 dark:text-slate-100 text-sm">C.A.S. Preliminary Assessment</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {report
                ? `Generated: ${new Date(report.generated_at).toLocaleString()}`
                : hasSignals
                ? "Signals detected — ready to generate report"
                : "Run the website crawler first"}
            </p>
          </div>
        </div>
        <Button
          onClick={handleGenerate}
          disabled={generating || !hasSignals}
          size="sm"
          className="bg-indigo-600 hover:bg-indigo-700 text-white"
        >
          {generating ? (
            <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Generating…</>
          ) : report ? (
            <><RefreshCw className="w-4 h-4 mr-2" /> Regenerate</>
          ) : (
            <><FileSearch className="w-4 h-4 mr-2" /> Generate Report</>
          )}
        </Button>
      </div>

      {/* Report content */}
      {report && (
        <div className="space-y-5">
          {/* Header */}
          <div className="p-5 bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-indigo-900/30 dark:to-purple-900/30 border border-indigo-100 dark:border-indigo-800 rounded-xl">
            <h2 className="text-lg font-bold text-indigo-900 dark:text-indigo-200">{report.title}</h2>
            <p className="text-sm text-indigo-600 dark:text-indigo-400 mt-0.5">
              {report.website_url} · {report.pages_scanned === 0 || report.pages_scanned === undefined ? 'API' : `${report.pages_scanned} pages reviewed`}
            </p>
            <p className="text-xs text-indigo-400 dark:text-indigo-500 mt-1">Generated: {new Date(report.generated_at).toLocaleString()}</p>
          </div>

          {/* Executive summary */}
          {report.executive_summary && (
            <div className="p-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl">
              <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 mb-2">Executive Summary</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{report.executive_summary}</p>
            </div>
          )}

          <SignalSection title="Attention Exposure Signals (AEA)" items={report.attention_exposure_signals} colorClass={CAS_COLORS.AEA} />
          <SignalSection title="Attention Equity Signals (AIS)" items={report.attention_equity_signals} colorClass={CAS_COLORS.AIS} />
          <SignalSection title="Safeguard Signals (SPI)" items={report.safeguard_signals} colorClass={CAS_COLORS.SPI} />

          {/* Next steps */}
          {report.next_steps && (
            <div className="p-4 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl">
              <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 mb-1">Next Steps</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300">{report.next_steps}</p>
            </div>
          )}

          {/* Disclaimer */}
          <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-800 dark:text-amber-300 font-medium flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            {report.disclaimer || "This document does not constitute C.A.S. certification. Final determination requires accredited human review."}
          </div>
        </div>
      )}

      {!report && !hasSignals && (
        <div className="flex items-center gap-2 p-4 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-500 dark:text-slate-400">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          Please run the Website Crawler first to detect signals before generating this report.
        </div>
      )}
    </div>
  );
}