import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";
import { Play, AlertCircle, CheckCircle, Loader } from "lucide-react";

const API_FUNCTIONS = [
  { id: "tiktok", label: "TikTok CAS Assessment", fn: "runCAS_API_Assessment", description: "Run CAS analysis on TikTok platform" },
  { id: "dsa", label: "DSA Risk Assessment", fn: "runDSARiskAssessment", description: "Run DSA risk snapshot assessment" },
  { id: "website", label: "Website Algorithm Detection", fn: "analyzeWebsiteAlgorithm", description: "Analyze website for algorithmic patterns" },
];

export default function APIRunnerPanel({ selectedRun }) {
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState(null);
  const [selectedAPI, setSelectedAPI] = useState("tiktok");
  const { toast } = useToast();

  const handleRunAPI = async () => {
    if (!selectedRun) {
      toast({ title: "Error", description: "Select a run first", variant: "destructive" });
      return;
    }

    setRunning(true);
    try {
      const api = API_FUNCTIONS.find((a) => a.id === selectedAPI);
      
      // Invoke the appropriate API function
      const res = await base44.functions.invoke(api.fn, {
        run_id: selectedRun.id,
        target_identifier: selectedRun.target_identifier,
        target_category: selectedRun.target_category,
      });

      // Validate scoring
      const scores = res.data?.asm_scores || res.data?.final_asm_score;
      const isValid = scores && (
        (Array.isArray(scores) && scores.length > 0) ||
        (typeof scores === "number" && scores >= 0 && scores <= 100)
      );

      setResults({
        api: api.label,
        success: !!res.data,
        scoringValid: isValid,
        data: res.data,
        message: isValid ? "✓ Scores validated" : "⚠ Scoring incomplete",
      });

      toast({
        title: isValid ? "API Executed Successfully" : "API Executed — Review Scores",
        description: isValid ? `${api.label} completed with valid scores.` : `${api.label} completed but scoring needs review.`,
        variant: isValid ? "default" : "destructive",
      });
    } catch (err) {
      setResults({
        api: API_FUNCTIONS.find((a) => a.id === selectedAPI)?.label,
        success: false,
        scoringValid: false,
        error: err.message,
        message: "✗ API execution failed",
      });
      toast({ title: "API Error", description: err.message, variant: "destructive" });
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-slate-100 dark:bg-slate-800/40 rounded-xl p-4 border border-slate-200 dark:border-slate-700/50 space-y-3">
        <h3 className="text-xs font-bold text-slate-700 dark:text-slate-400 uppercase tracking-wider">Select API</h3>
        <div className="grid grid-cols-1 gap-2">
          {API_FUNCTIONS.map((api) => (
            <button
              key={api.id}
              onClick={() => setSelectedAPI(api.id)}
              className={`p-3 rounded-lg text-left transition-all border ${
                selectedAPI === api.id
                  ? "bg-indigo-600 text-white border-indigo-500"
                  : "bg-white dark:bg-slate-900/40 text-slate-900 dark:text-slate-300 border-slate-200 dark:border-slate-700/50 hover:border-indigo-300"
              }`}
            >
              <div className="font-semibold text-sm">{api.label}</div>
              <div className="text-xs opacity-75">{api.description}</div>
            </button>
          ))}
        </div>
      </div>

      <Button
        onClick={handleRunAPI}
        disabled={running || !selectedRun}
        className="w-full bg-emerald-600 hover:bg-emerald-500 text-white"
      >
        {running ? (
          <>
            <Loader className="w-4 h-4 mr-2 animate-spin" /> Running...
          </>
        ) : (
          <>
            <Play className="w-4 h-4 mr-2" /> Execute API
          </>
        )}
      </Button>

      {results && (
        <div className={`rounded-xl p-4 border ${
          results.success
            ? "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-500/30"
            : "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-500/30"
        }`}>
          <div className="flex items-start gap-3">
            <div className="mt-0.5">
              {results.success ? (
                <CheckCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <h4 className={`font-semibold text-sm ${
                results.success
                  ? "text-emerald-900 dark:text-emerald-300"
                  : "text-red-900 dark:text-red-300"
              }`}>
                {results.api}
              </h4>
              <p className={`text-xs mt-1 ${
                results.success
                  ? "text-emerald-700 dark:text-emerald-400"
                  : "text-red-700 dark:text-red-400"
              }`}>
                {results.message}
              </p>
              {results.scoringValid && (
                <div className="mt-2 text-xs text-emerald-600 dark:text-emerald-400 font-mono bg-emerald-100/50 dark:bg-emerald-900/30 p-2 rounded">
                  Score: {typeof results.data?.final_asm_score === "number" ? results.data.final_asm_score.toFixed(2) : "—"}
                </div>
              )}
              {results.error && (
                <div className="mt-2 text-xs text-red-600 dark:text-red-400 font-mono bg-red-100/50 dark:bg-red-900/30 p-2 rounded overflow-auto max-h-24">
                  {results.error}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}