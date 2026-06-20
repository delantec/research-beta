import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Play, RefreshCw, AlertCircle, CheckCircle2, ChevronDown, ChevronUp, Download, Eye as EyeIcon, FileText } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import CASScoreDisplay from "@/components/tiktok/CASScoreDisplay";

export default function CASAPIAssessment() {
  const [user, setUser] = React.useState(null);
  const [apiUrl, setApiUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [platformLabel, setPlatformLabel] = useState("Custom API");
  const [running, setRunning] = useState(false);
  const [lastResult, setLastResult] = useState(null);
  const [error, setError] = useState(null);
  const [expandedStep, setExpandedStep] = useState(1);
  const [exporting, setExporting] = useState(false);
  const currentStep = lastResult ? 3 : running ? 2 : 1;
  const { toast } = useToast();

  React.useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {});
  }, []);

  const handleRunAssessment = async () => {
    if (!apiUrl) {
      toast({ title: "API URL required", description: "Enter the API endpoint URL for your platform.", variant: "destructive" });
      return;
    }
    setRunning(true);
    setError(null);
    setLastResult(null);
    try {
      const res = await base44.functions.invoke("runCAS_API_Assessment", {
        url: apiUrl,
        platform: platformLabel,
        apiKey: apiKey || undefined,
      });
      setLastResult(res.data);
      setExpandedStep(3);
    } catch (err) {
      setError(err?.response?.data?.error || err.message || "Assessment failed");
    } finally {
      setRunning(false);
    }
  };

  const handleExportPDF = async () => {
    if (!lastResult) return;
    setExporting(true);
    try {
      const res = await base44.functions.invoke("exportAssessmentPDF", { assessmentId: lastResult.assessment_id || "api-assessment" });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${platformLabel}_C.A.S._Assessment_${Date.now()}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export failed:', err);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      {/* Left Sidebar */}
      <div className="w-64 border-r border-slate-800 bg-slate-900/70 p-6 flex flex-col overflow-y-auto">
        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-4">Navigation</p>
        <nav className="space-y-1 flex-1 text-sm">
          {[
            { icon: "📊", label: "Dashboard", url: "/cas-dashboard" },
            { icon: "➕", label: "New Assessment", url: "/new-assessment" },
            { icon: "📋", label: "Assessments", url: "/assessments" },
            { icon: "📡", label: "ASM Scoring", url: "/asm-scoring" },
            { icon: "📥", label: "Export Center", url: "/export" },
            { icon: "🔍", label: "Algorithm Detection", url: "/algorithm-detection" },
            { icon: "📊", label: "SIA Dashboard", url: "/sia-dashboard" },
            { icon: "🇪🇺", label: "DSA Risk Module", url: "/dsa-risk" },
            { icon: "⚖️", label: "Comparison Dashboard", url: "/comparison" },
          ].map((item) => (
            <a key={item.url} href={item.url} className="text-xs text-slate-400 py-2 px-3 rounded hover:bg-slate-800/50 transition-colors flex items-center gap-2">
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </a>
          ))}
          <div className="text-xs text-indigo-300 py-2 px-3 rounded bg-indigo-900/40 font-semibold border border-indigo-600/40 flex items-center gap-2 mt-2">
            <span>🌐</span>
            <span>C.A.S. API</span>
          </div>
        </nav>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="border-b border-slate-800 px-8 py-6 bg-slate-900/30">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-4">Progress Indicator</p>
          <div className="flex items-center justify-between gap-4">
            {[
              { num: 1, emoji: "🎨", label: "API Setup" },
              { num: 2, emoji: "⚙️", label: "Pipeline Execution" },
              { num: 3, emoji: "✓", label: "Review Results" },
              { num: 4, emoji: "📄", label: "Export Report" }
            ].map((step, idx) => {
              const isActive = currentStep === step.num;
              const isDone = currentStep > step.num;
              return (
                <div key={step.num} className="flex items-center flex-1">
                  <div className="flex flex-col items-center gap-2 relative z-10">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-base border-2 transition-all duration-300
                      ${isDone ? "bg-emerald-600 border-emerald-600 text-white"
                        : isActive ? "bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-500/40"
                        : "bg-slate-800 border-slate-700 text-slate-500"}`}>
                      {isDone ? "✓" : step.emoji}
                    </div>
                    <div className="text-center whitespace-nowrap">
                      <p className={`text-xs font-semibold ${isActive ? "text-indigo-300" : isDone ? "text-emerald-400" : "text-slate-500"}`}>{step.label}</p>
                    </div>
                  </div>
                  {idx < 3 && (
                    <div className={`h-0.5 flex-1 mx-3 transition-all duration-500 ${isDone ? "bg-emerald-600" : isActive ? "bg-indigo-600" : "bg-slate-800"}`} />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Header */}
        <div className="border-b border-slate-800 px-8 py-5 flex items-center justify-between bg-slate-900/50 gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <div className="w-8 h-8 bg-indigo-600 text-white rounded-lg flex items-center justify-center font-black text-xs">API</div>
              <h1 className="text-xl font-bold">C.A.S. API Assessment</h1>
            </div>
            <p className="text-sm text-slate-400 ml-11">Connect any platform API for C.A.S. scoring</p>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-8 py-6 space-y-4">
          {/* Step 1: API Setup */}
          <div className="border border-slate-700 rounded-lg overflow-hidden bg-slate-900/40">
            <button
              onClick={() => setExpandedStep(expandedStep === 1 ? 0 : 1)}
              className="w-full flex items-center justify-between px-6 py-4 bg-slate-800/40 hover:bg-slate-800/60 transition-colors border-b border-slate-700"
            >
              <div className="flex items-center gap-3 text-left flex-1">
                <span className="text-xl font-bold text-indigo-500">1</span>
                <h2 className="text-base font-semibold">API Configuration</h2>
              </div>
              {expandedStep === 1 ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
            </button>
            {expandedStep === 1 && (
              <div className="px-6 py-6 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <Label className="text-sm font-semibold text-slate-200">Platform Label</Label>
                    <Input
                      placeholder="e.g. My Research API"
                      value={platformLabel}
                      onChange={e => setPlatformLabel(e.target.value)}
                      className="bg-slate-800 border-slate-600 text-slate-200"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-semibold text-slate-200">API Endpoint URL</Label>
                    <Input
                      placeholder="https://api.yourplatform.com/v1/data"
                      value={apiUrl}
                      onChange={e => setApiUrl(e.target.value)}
                      className="bg-slate-800 border-slate-600 text-slate-200"
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <Label className="text-sm font-semibold text-slate-200">API Key (optional)</Label>
                    <Input
                      type="password"
                      placeholder="Enter your API key for authentication"
                      value={apiKey}
                      onChange={e => setApiKey(e.target.value)}
                      className="bg-slate-800 border-slate-600 text-slate-200"
                    />
                    <p className="text-xs text-slate-400">If your API requires a key, paste it here. It will be passed as a Bearer token.</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Step 2: Pipeline */}
          <div className="border border-slate-700 rounded-lg overflow-hidden bg-slate-900/40">
            <button
              onClick={() => setExpandedStep(expandedStep === 2 ? 0 : 2)}
              className="w-full flex items-center justify-between px-6 py-4 bg-slate-800/40 hover:bg-slate-800/60 transition-colors border-b border-slate-700"
            >
              <div className="flex items-center gap-3 text-left flex-1">
                <span className="text-xl font-bold text-slate-500">2</span>
                <h2 className="text-base font-semibold">Pipeline Overview</h2>
              </div>
              {expandedStep === 2 ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
            </button>
            {expandedStep === 2 && (
              <div className="px-6 py-6 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { num: 1, icon: "🔑", label: "API Authentication", desc: "Authenticates using your API key" },
                    { num: 2, icon: "☁️", label: "Data Fetch", desc: "Queries your platform endpoint" },
                    { num: 3, icon: "💾", label: "Signal Processing", desc: "Extracts CAS-relevant signals" },
                    { num: 4, icon: "⚙️", label: "ASM Processing", desc: "Computes attention pressure metrics" },
                    { num: 5, icon: "📊", label: "CAS Scoring", desc: "Normalizes and calculates scores" },
                    { num: 6, icon: "📁", label: "Report Generation", desc: "Stores final assessment" },
                  ].map(s => (
                    <div key={s.num} className="flex items-start gap-3 p-3 bg-slate-800/30 rounded border border-slate-700">
                      <div className="w-8 h-8 rounded-full bg-indigo-500/20 flex items-center justify-center text-base flex-shrink-0">{s.icon}</div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-100">{s.label}</p>
                        <p className="text-xs text-slate-400 mt-0.5">{s.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Step 3: Run */}
          <div className="border border-slate-700 rounded-lg overflow-hidden bg-slate-900/40">
            <button
              onClick={() => setExpandedStep(expandedStep === 3 ? 0 : 3)}
              className="w-full flex items-center justify-between px-6 py-4 bg-slate-800/40 hover:bg-slate-800/60 transition-colors border-b border-slate-700"
            >
              <div className="flex items-center gap-3 text-left flex-1">
                <span className="text-xl font-bold text-slate-500">3</span>
                <h2 className="text-base font-semibold">Run & Review Results</h2>
              </div>
              {expandedStep === 3 ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
            </button>
            {expandedStep === 3 && (
              <div className="px-6 py-6 space-y-6">
                {error ? (
                  <div className="border border-red-700/50 bg-red-900/20 rounded-lg p-4 flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-red-300">{error}</p>
                  </div>
                ) : !lastResult ? (
                  <div className="border border-indigo-700/50 bg-indigo-900/20 rounded-lg p-6 text-center">
                    <p className="text-slate-200 font-medium mb-4">API configured. Ready to run assessment:</p>
                    <Button onClick={handleRunAssessment} disabled={running} className="bg-indigo-600 hover:bg-indigo-700 gap-2">
                      {running ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                      {running ? "Running..." : "Run C.A.S. Assessment"}
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-4 bg-emerald-900/20 border border-emerald-700/50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <CheckCircle2 className="w-5 h-5 text-emerald-500 flex-shrink-0" />
                        <p className="text-sm text-emerald-300">Assessment completed successfully</p>
                      </div>
                      <Button onClick={handleExportPDF} disabled={exporting} className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2">
                        {exporting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                        {exporting ? "Exporting..." : "Export PDF"}
                      </Button>
                    </div>
                    {lastResult.cas_scores && (
                      <CASScoreDisplay
                        report={lastResult.cas_scores}
                        asmAnalysis={lastResult.asm_analysis}
                        siaResults={lastResult.sia_results}
                      />
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}