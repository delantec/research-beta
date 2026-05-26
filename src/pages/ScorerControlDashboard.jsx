import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/use-toast";
import { Plus, Shield, History, FileText, RefreshCw, Bell, BarChart2 } from "lucide-react";
import ASMRunForm from "@/components/asm/ASMRunForm";
import ScorerStateControls from "@/components/asm/ScorerStateControls";
import ASMReportViewer from "@/components/asm/ASMReportViewer";
import ASMRunHistory from "@/components/asm/ASMRunHistory";
import PredictiveAlerting from "@/components/asm/PredictiveAlerting";
import ComparativeAnalytics from "@/components/asm/ComparativeAnalytics";
import NarrativePanel from "@/components/shared/NarrativePanel";

const EMPTY_FORM = {
  run_identifier: "",
  target_identifier: "",
  target_category: "",
  target_type: "",
  analysis_scope: "",
  time_window: "",
  signal_resolution: "",
  sensitivity_parameters: "",
};

export default function ScorerControlDashboard() {
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [selectedRun, setSelectedRun] = useState(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState("new");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: runs = [], refetch } = useQuery({
    queryKey: ["asm-runs"],
    queryFn: () => base44.entities.ASMRun.list("-created_date", 50),
  });

  // Sync selectedRun with fresh data from list
  useEffect(() => {
    if (selectedRun) {
      const fresh = runs.find((r) => r.id === selectedRun.id);
      if (fresh) setSelectedRun(fresh);
    }
  }, [runs]);

  const invoke = async (action, extra = {}) => {
    setLoading(true);
    try {
      const res = await base44.functions.invoke("asmRunController", {
        action,
        run_id: selectedRun?.id,
        run_data: formData,
        ...extra,
      });
      await refetch();
      const fresh = (await base44.entities.ASMRun.filter({ id: res.data.run.id }))[0];
      setSelectedRun(fresh || res.data.run);
      return res.data.run;
    } catch (err) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    const run = await invoke("create");
    if (run) {
      toast({ title: "Run Created", description: `Run ${run.run_identifier} initialized in IDLE state.` });
      setTab("control");
    }
  };

  const handleStart = async () => {
    const action = selectedRun?.status === "PAUSED" ? "resume" : "start";
    
    // If starting (not resuming), try to fetch signals from a linked assessment
    let signals = {};
    if (action === "start" && formData.assessment_id) {
      try {
        let assessment = null;
        const assessmentId = formData.assessment_id.trim();
        
        // Try as UUID first
        try {
          assessment = await base44.entities.Assessment.get(assessmentId);
        } catch {
          // If UUID fails, try to find by sequential_id via filter
          try {
            if (!isNaN(assessmentId)) {
              const assessments = await base44.entities.Assessment.filter({
                sequential_id: parseInt(assessmentId),
              });
              assessment = assessments.length > 0 ? assessments[0] : null;
            }
          } catch {
            assessment = null;
          }
        }
        
        if (!assessment) {
          toast({ title: "Assessment Not Found", description: `Could not find assessment "${assessmentId}"`, variant: "destructive" });
          return;
        }
        
        // Fetch signals from SocialPressureInput linked to this assessment
        try {
          const socialInputs = await base44.entities.SocialPressureInput.filter({
            assessment_id: assessment.id,
          });
          if (socialInputs.length > 0) {
            const input = socialInputs[0];
            signals = {
              content_frequency: input.content_frequency || 0,
              algorithmic_amplification: input.algorithmic_amplification || 0,
              emotional_salience: input.emotional_salience || 0,
              engagement_velocity: input.engagement_velocity || 0,
              feedback_intensity: input.feedback_intensity || 0,
            };
          }
        } catch (sigErr) {
          console.warn("No signals found for assessment, proceeding without:", sigErr.message);
        }
      } catch (err) {
        console.error("Error loading assessment:", err.message);
        toast({ title: "Error", description: `Failed to load assessment: ${err.message}`, variant: "destructive" });
        return;
      }
    }
    
    const run = await invoke(action, { signals: Object.keys(signals).length > 0 ? signals : undefined });
    if (run) toast({ title: "Run Started", description: `Observation ACTIVE for ${run.target_identifier}.` });
  };

  const handlePause = async () => {
    const run = await invoke("pause");
    if (run) toast({ title: "Run Paused", description: "Observation suspended. State preserved." });
  };

  const handleTerminate = async () => {
    const run = await invoke("terminate");
    if (run) {
      toast({ title: "Run Terminated", description: "ASM report generated — awaiting Scorer review." });
      setTab("report");
    }
  };

  const handleAnnotate = async (annotation) => {
    await invoke("annotate", { annotation });
    toast({ title: "Annotations Saved" });
  };

  const handleValidate = async () => {
    await invoke("validate");
    toast({ title: "Report Validated", description: "Report is now COMPLETE and ready to share." });
  };

  const handleReject = async () => {
    await invoke("reject");
    toast({ title: "Report Rejected", description: "Run returned to IDLE for re-analysis." });
    setTab("control");
  };

  const handleShare = async () => {
    await invoke("share");
    toast({ title: "Report Shared", description: "This report has been marked as externally shared." });
  };

  const handleDelete = async (run) => {
    if (!window.confirm(`Delete run "${run.run_identifier}"? This cannot be undone.`)) return;
    setLoading(true);
    try {
      await base44.entities.ASMRun.delete(run.id);
      if (selectedRun?.id === run.id) {
        setSelectedRun(null);
        setFormData(EMPTY_FORM);
        setTab("new");
      }
      await refetch();
      toast({ title: "Run Deleted", description: `Run ${run.run_identifier} has been removed.` });
    } catch (err) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const canStart =
    !!formData.target_identifier &&
    !!formData.target_category &&
    !!formData.target_type &&
    !!formData.analysis_scope &&
    !!formData.time_window &&
    !!formData.signal_resolution;

  const isRunEditable = !selectedRun || selectedRun.status === "IDLE" || selectedRun.status === "TERMINATED";

  return (
    <div className="min-h-screen p-4 md:p-6">
      <div className="max-w-7xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-indigo-600 to-purple-700 rounded-xl flex items-center justify-center">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-100">ASM Scorer Control Dashboard</h1>
              <p className="text-xs text-slate-500">Attention Safeguard Model — Observation & Evaluation Program</p>
            </div>
          </div>
          <Button
            onClick={() => { setSelectedRun(null); setFormData(EMPTY_FORM); setTab("new"); }}
            className="bg-indigo-600 hover:bg-indigo-500 text-white"
          >
            <Plus className="w-4 h-4" /> New Observation Run
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* LEFT: Run History */}
          <div className="lg:col-span-1">
            <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/50 rounded-2xl p-4">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-300 flex items-center gap-2">
                  <History className="w-4 h-4 text-indigo-400" /> Observation Runs
                </h2>
                <Button size="icon" variant="ghost" onClick={() => refetch()} className="h-7 w-7 text-slate-400 dark:text-slate-400">
                  <RefreshCw className="w-3.5 h-3.5" />
                </Button>
              </div>
              <ASMRunHistory
                runs={runs}
                selectedRunId={selectedRun?.id}
                onSelect={(run) => { setSelectedRun(run); setFormData(run); setTab("control"); }}
                onDelete={handleDelete}
              />
            </div>
          </div>

          {/* RIGHT: Main Panel */}
          <div className="lg:col-span-2">
            <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/50 rounded-2xl p-5">
              <Tabs value={tab} onValueChange={setTab}>
                <TabsList className="bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/50 mb-5">
                  <TabsTrigger value="new" className="data-[state=active]:bg-indigo-600 data-[state=active]:text-white text-slate-700 dark:text-slate-400 text-xs">
                    New Run
                  </TabsTrigger>
                  <TabsTrigger value="control" className="data-[state=active]:bg-indigo-600 data-[state=active]:text-white text-slate-700 dark:text-slate-400 text-xs" disabled={!selectedRun}>
                    Scorer Control
                  </TabsTrigger>
                  <TabsTrigger value="report" className="data-[state=active]:bg-indigo-600 data-[state=active]:text-white text-slate-700 dark:text-slate-400 text-xs" disabled={!selectedRun?.report_data}>
                    <FileText className="w-3.5 h-3.5 mr-1" /> Evaluation Report
                  </TabsTrigger>
                  <TabsTrigger value="alerts" className="data-[state=active]:bg-indigo-600 data-[state=active]:text-white text-slate-700 dark:text-slate-400 text-xs">
                    <Bell className="w-3.5 h-3.5 mr-1" /> Alerts
                  </TabsTrigger>
                  <TabsTrigger value="analytics" className="data-[state=active]:bg-indigo-600 data-[state=active]:text-white text-slate-700 dark:text-slate-400 text-xs">
                    <BarChart2 className="w-3.5 h-3.5 mr-1" /> Analytics
                  </TabsTrigger>
                </TabsList>

                {/* NEW RUN TAB */}
                <TabsContent value="new" className="space-y-5">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-300">Configure Observation Run</h3>
                  <ASMRunForm formData={formData} onChange={setFormData} disabled={false} />
                  <Button
                    onClick={handleCreate}
                    disabled={loading || !formData.target_identifier || !formData.target_category || !formData.target_type}
                    className="w-full bg-indigo-600 hover:bg-indigo-500 text-white"
                  >
                    Initialize Run (IDLE)
                  </Button>
                </TabsContent>

                {/* CONTROL TAB */}
                <TabsContent value="control" className="space-y-5">
                  {selectedRun ? (
                    <>
                      {/* State machine controls */}
                      <div className="bg-slate-100 dark:bg-slate-800/40 rounded-xl p-4 border border-slate-200 dark:border-slate-700/50 space-y-4">
                        <h3 className="text-xs font-bold text-slate-700 dark:text-slate-400 uppercase tracking-wider">Scorer State Controls</h3>
                        <ScorerStateControls
                          status={selectedRun.status}
                          onStart={handleStart}
                          onPause={handlePause}
                          onTerminate={handleTerminate}
                          loading={loading}
                          canStart={canStart || selectedRun.status === "PAUSED"}
                        />
                      </div>

                      {/* Run config (read/edit if IDLE or TERMINATED) */}
                      <div className="bg-slate-100 dark:bg-slate-800/40 rounded-xl p-4 border border-slate-200 dark:border-slate-700/50 space-y-3">
                        <h3 className="text-xs font-bold text-slate-700 dark:text-slate-400 uppercase tracking-wider">Run Configuration</h3>
                        <ASMRunForm
                          formData={formData}
                          onChange={setFormData}
                          disabled={!isRunEditable}
                        />
                      </div>

                      {/* Live signals if ACTIVE */}
                      {selectedRun.status === "ACTIVE" && selectedRun.collected_signals && (
                        <div className="bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-500/30 rounded-xl p-4 space-y-3">
                          <h3 className="text-xs font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">Live Ingested Signals</h3>
                          <div className="grid grid-cols-2 gap-2">
                            {Object.entries(JSON.parse(selectedRun.collected_signals)).map(([k, v]) => (
                              <div key={k} className="bg-slate-100 dark:bg-slate-800/50 rounded-lg p-2.5">
                                <div className="text-[10px] text-slate-600 dark:text-slate-500 mb-0.5">{k.replace(/_/g, " ")}</div>
                                <div className="text-slate-900 dark:text-slate-200 font-bold text-sm">{typeof v === "number" ? v.toFixed(2) : v}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="text-center text-slate-600 dark:text-slate-500 py-12 italic text-sm">
                      Select a run from the history panel or create a new one.
                    </div>
                  )}
                </TabsContent>

                {/* REPORT TAB */}
                <TabsContent value="report">
                  {selectedRun?.report_data && (
                    <NarrativePanel title="Understanding Your ASM Evaluation Report">
                      <p>This report summarises the Attention Safeguard Model (ASM) observation run you just terminated. It tells you how well the target system supports healthy attention regulation versus driving compulsive or overloaded engagement.</p>
                      <p><strong>Final ASM Score (0–100, higher = better):</strong> A score above 70 indicates the system exhibits strong attention-protective behaviours. Scores below 40 suggest the platform is placing users at risk of attentional collapse or forced engagement loops.</p>
                      <p><strong>ASM Determination:</strong> "Meets ASM Standards" means the platform's design supports recovery, autonomy, and safeguard activation. "Does Not Meet" indicates significant structural risk requiring remediation before certification.</p>
                      <p><strong>Collected Signals:</strong> The five raw signals (content frequency, algorithmic amplification, emotional salience, engagement velocity, feedback intensity) are the primary inputs. Review these to understand which specific platform mechanisms are driving risk.</p>
                      <p><strong>Next steps:</strong> Use the Annotate field to add your professional observations before validating. If scores seem inconsistent with qualitative evidence, reject the report to return the run for re-analysis.</p>
                    </NarrativePanel>
                  )}
                  {selectedRun?.report_data ? (
                    <ASMReportViewer
                      run={selectedRun}
                      onAnnotate={handleAnnotate}
                      onValidate={handleValidate}
                      onReject={handleReject}
                      onShare={handleShare}
                      loading={loading}
                    />
                  ) : (
                    <div className="text-center text-slate-600 dark:text-slate-500 py-12 italic text-sm">
                      No report yet. Terminate a run to generate the ASM Evaluation Report.
                    </div>
                  )}
                </TabsContent>

                {/* PREDICTIVE ALERTING TAB */}
                <TabsContent value="alerts">
                  <PredictiveAlerting runs={runs} />
                </TabsContent>

                {/* COMPARATIVE ANALYTICS TAB */}
                <TabsContent value="analytics">
                  <ComparativeAnalytics runs={runs} />
                </TabsContent>
              </Tabs>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}