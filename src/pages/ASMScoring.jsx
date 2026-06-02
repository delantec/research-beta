import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import { Play, Save, RotateCcw, Info, Globe, Plus, BarChart2, ShieldCheck } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import PlatformScoringCard from "@/components/asm/PlatformScoringCard";
import WebsiteScoringCard from "@/components/asm/WebsiteScoringCard";
import ManualPlatformImport, { CustomPlatformCard } from "@/components/asm/ManualPlatformImport";
import AssessmentPlatformCard from "@/components/asm/AssessmentPlatformCard";
import ASMAnalytics from "@/components/asm/ASMAnalytics";
import ASMDiagnosticPanel from "@/components/asm/ASMDiagnosticPanel";
import { generateRandomPlatformValues, getZeroPlatformValues, calculateAPI, runCASSimulation } from "@/lib/casASM";

const ACTIVE_PLATFORMS = ["X", "Instagram", "TikTok", "Reddit", "YouTube", "Facebook", "Threads", "Bluesky", "Twitch"];

const buildRandomState = () =>
  Object.fromEntries(ACTIVE_PLATFORMS.map((p) => [p, { ...generateRandomPlatformValues(p), platform: p }]));

export default function ASMScoring() {
  const { toast } = useToast();
  const [platformValues, setPlatformValues] = useState(buildRandomState);
  const [cycles, setCycles] = useState(5);
  const [simulationResults, setSimulationResults] = useState(null);
  const [saving, setSaving] = useState(false);
  const [snapshotLabel, setSnapshotLabel] = useState("");
  const [websiteRecords, setWebsiteRecords] = useState([]);
  const [customRecords, setCustomRecords] = useState([]);
  const [websiteSimResults, setWebsiteSimResults] = useState({});
  const [assessmentImports, setAssessmentImports] = useState([]);
  const [allScores, setAllScores] = useState([]);
  const [assessmentSignals, setAssessmentSignals] = useState({}); // keyed by assessment_id

  const loadData = async () => {
    try {
      const [allRecords, scores, casScores, siaRecords] = await Promise.all([
        base44.entities.SocialPressureInput.list(),
        base44.entities.ASMScore.list("-created_date", 200),
        base44.entities.Score.list("-created_date", 500),
        base44.entities.SIARecord.list("-created_date", 200),
      ]);
      const records = allRecords || [];
      setWebsiteRecords(records.filter((r) => r.platform === "Website" && r.snapshot_label !== "manual-import" && r.snapshot_label !== "assessment-import"));
      setCustomRecords(records.filter((r) => r.snapshot_label === "manual-import"));
      const imports = records.filter((r) => r.snapshot_label === "assessment-import");
      setAssessmentImports(imports);
      setAllScores(scores || []);

      // Build signals map keyed by assessment_id
      const signals = {};
      imports.forEach((record) => {
        const aId = record.assessment_id;
        if (!aId) return;

        // Get CAS form scores for this assessment
        const formScores = (casScores || []).filter((s) => s.assessment_id === aId);
        const aeaScore = formScores.find((s) => s.form_type === "AEA");
        const aisScore = formScores.find((s) => s.form_type === "AIS");
        const spiScore = formScores.find((s) => s.form_type === "SPI");

        // Count triggered SIA flags from SIARecord
        const siaRecord = (siaRecords || []).find((s) => s.assessment_id === aId);
        let aioCount = null, ddioCount = null, rsioCount = null;
        if (siaRecord) {
          try {
            const aio = siaRecord.aio_findings ? JSON.parse(siaRecord.aio_findings) : null;
            const triggers = aio?.triggers || (Array.isArray(aio) ? aio : []);
            aioCount = triggers.filter((t) => t.triggered).length;
          } catch {}
          try {
            const ddio = siaRecord.ddio_flags ? JSON.parse(siaRecord.ddio_flags) : [];
            ddioCount = (Array.isArray(ddio) ? ddio : []).filter((f) => f.triggered).length;
          } catch {}
          try {
            const rsio = siaRecord.rsio_flags ? JSON.parse(siaRecord.rsio_flags) : [];
            rsioCount = (Array.isArray(rsio) ? rsio : []).filter((f) => f.triggered).length;
          } catch {}
        }

        const signalsDetected = (aioCount !== null || ddioCount !== null || rsioCount !== null)
          ? (aioCount ?? 0) + (ddioCount ?? 0) + (rsioCount ?? 0)
          : null;

        signals[aId] = {
          aio_signals: aioCount,
          ddio_signals: ddioCount,
          rsio_signals: rsioCount,
          signals_detected: signalsDetected,
        };
      });
      setAssessmentSignals(signals);
    } catch (e) {
      console.error("Failed to load data", e);
    }
  };

  useEffect(() => { loadData(); }, []);

  const handlePlatformChange = (platform, values) => {
    setPlatformValues((prev) => ({ ...prev, [platform]: { ...values, platform } }));
    setSimulationResults(null);
  };

  const handleRunSimulation = () => {
    const freshValues = buildRandomState();
    setPlatformValues(freshValues);
    const inputs = Object.values(freshValues);
    const results = runCASSimulation(inputs, cycles);
    setSimulationResults(results);
    toast({ title: "ASM Models complete", description: `${cycles} cycles across ${inputs.length} platforms.` });
  };

  const handleReset = () => {
    setPlatformValues(Object.fromEntries(ACTIVE_PLATFORMS.map((p) => [p, { ...getZeroPlatformValues(), platform: p }])));
    setSimulationResults(null);
  };

  const handleSave = async () => {
    if (!simulationResults) return;
    setSaving(true);
    const label = snapshotLabel || new Date().toISOString().slice(0, 16);
    try {
      await Promise.all(
        Object.values(platformValues).map((v) =>
          base44.entities.SocialPressureInput.create({
            ...v,
            attention_pressure_index: calculateAPI(v),
            snapshot_label: label,
          })
        )
      );
      await Promise.all(
        simulationResults.map(({ platform, cycles: c }) => {
          const last = c[c.length - 1];
          return base44.entities.ASMScore.create({
            platform,
            snapshot_label: label,
            safeguard_activation_frequency: last.safeguard_activation_frequency,
            attention_load_volatility: last.attention_load_volatility,
            recovery_score: last.recovery_score,
            asm_behaviors: JSON.stringify(last.behaviors),
            asm_score: last.asm_score,
            attention_pressure_index: last.api,
            cas_cycle: last.cycle,
          });
        })
      );
      toast({ title: "Snapshot saved", description: `Saved as "${label}"` });
      setSnapshotLabel("");
      loadData();
    } catch (e) {
      toast({ title: "Save failed", description: e.message, variant: "destructive" });
    }
    setSaving(false);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <ShieldCheck className="w-6 h-6 text-indigo-500" />
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">ASM Scoring</h1>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Attention Safeguard Model · Platform Pressure Inputs · Evaluation Reports
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant="outline" className="text-xs">
            <Info className="w-3 h-3 mr-1" />
            Diagnostic scoring only
          </Badge>
          <Button variant="outline" size="sm" onClick={handleReset}>
            <RotateCcw className="w-4 h-4 mr-1" /> Reset
          </Button>
          <Button size="sm" onClick={handleRunSimulation} className="bg-indigo-600 hover:bg-indigo-700 text-white">
            <Play className="w-4 h-4 mr-1" /> Run ASM Models
          </Button>
          {simulationResults && (
            <Button size="sm" variant="outline" onClick={handleSave} disabled={saving}>
              <Save className="w-4 h-4 mr-1" /> {saving ? "Saving..." : "Save Snapshot"}
            </Button>
          )}
        </div>
      </div>

      {/* Info notice */}
      <div className="bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 rounded-xl p-3 flex items-start gap-3">
        <Info className="w-4 h-4 text-indigo-600 mt-0.5 flex-shrink-0" />
        <p className="text-xs text-indigo-700 dark:text-indigo-300">
          Platforms are modeled as <strong>external C.A.S. pressure inputs</strong>. API scores emerge from nonlinear C.A.S. dynamics.
          Running ASM Models on a card generates a full evaluation report that can be linked to an assessment.
        </p>
      </div>

      <Tabs defaultValue="inputs">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="inputs">Platform Inputs</TabsTrigger>
          <TabsTrigger value="websites">
            <Globe className="w-3 h-3 mr-1" />
            Websites
            {websiteRecords.length > 0 && (
              <span className="ml-1 bg-indigo-600 text-white text-xs rounded-full px-1.5 py-0.5 leading-none">
                {websiteRecords.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="custom">
            <Plus className="w-3 h-3 mr-1" />
            Custom
            {customRecords.length > 0 && (
              <span className="ml-1 bg-emerald-600 text-white text-xs rounded-full px-1.5 py-0.5 leading-none">
                {customRecords.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="assessment-imports">
            <Info className="w-3 h-3 mr-1" />
            From Assessments
            {assessmentImports.length > 0 && (
              <span className="ml-1 bg-amber-500 text-white text-xs rounded-full px-1.5 py-0.5 leading-none">
                {assessmentImports.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="diagnostics">Diagnostics</TabsTrigger>
          <TabsTrigger value="analytics">
            <BarChart2 className="w-3 h-3 mr-1" />
            Analytics
          </TabsTrigger>
        </TabsList>

        {/* Platform Inputs Tab */}
        <TabsContent value="inputs" className="mt-4">
          <div className="flex items-center gap-3 mb-4">
            <span className="text-sm text-slate-600 dark:text-slate-400">C.A.S. Cycles:</span>
            {[3, 5, 8, 10].map((n) => (
              <button
                key={n}
                onClick={() => setCycles(n)}
                className={`px-3 py-1 rounded-lg text-sm font-medium border transition-colors ${
                  cycles === n
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-600 hover:border-indigo-400"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {ACTIVE_PLATFORMS.map((platform) => {
              const simResult = simulationResults?.find((r) => r.platform === platform);
              const lastCycle = simResult?.cycles?.slice(-1)[0];
              return (
                <PlatformScoringCard
                  key={platform}
                  platform={platform}
                  values={platformValues[platform]}
                  onChange={(v) => handlePlatformChange(platform, v)}
                  asmScore={lastCycle?.asm_score}
                  asmBehaviors={lastCycle?.behaviors ?? []}
                  simResult={simResult}
                  onReportSaved={loadData}
                />
              );
            })}
          </div>
          {simulationResults && (
            <div className="flex items-center gap-2 pt-4">
              <input
                className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-1.5 text-sm bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 w-64"
                placeholder="Snapshot label (optional)"
                value={snapshotLabel}
                onChange={(e) => setSnapshotLabel(e.target.value)}
              />
              <span className="text-xs text-slate-400">Add a label before saving snapshot</span>
            </div>
          )}
        </TabsContent>

        {/* Websites Tab */}
        <TabsContent value="websites" className="mt-4">
          {websiteRecords.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center text-slate-400 dark:text-slate-500">
              <Globe className="w-10 h-10 mb-3 opacity-30" />
              <p className="text-sm font-medium">No website data yet.</p>
              <p className="text-xs mt-1">Run the Website Crawler on an Assessment — the site will appear here automatically.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {websiteRecords.map((record) => (
                <WebsiteScoringCard
                  key={record.id}
                  record={record}
                  onSimulationComplete={loadData}
                  onSimulationResults={(results) => setWebsiteSimResults(prev => ({ ...prev, [record.id]: results }))}
                />
              ))}
            </div>
          )}
        </TabsContent>

        {/* Custom Platforms Tab */}
        <TabsContent value="custom" className="mt-4">
          <div className="space-y-4">
            <ManualPlatformImport onImported={loadData} />
            {customRecords.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center text-slate-400 dark:text-slate-500">
                <Plus className="w-10 h-10 mb-3 opacity-30" />
                <p className="text-sm font-medium">No custom platforms yet.</p>
                <p className="text-xs mt-1">Add any platform, portal, or website above to generate a full ASM + SIA panel.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {customRecords.map((record) => (
                  <CustomPlatformCard key={record.id} record={record} onSaved={loadData} />
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        {/* From Assessments Tab */}
        <TabsContent value="assessment-imports" className="mt-4">
          {assessmentImports.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center text-slate-400 dark:text-slate-500">
              <Info className="w-10 h-10 mb-3 opacity-30" />
              <p className="text-sm font-medium">No platforms imported from assessments yet.</p>
              <p className="text-xs mt-1">When all C.A.S. scores are saved for a social platform assessment, it appears here automatically.</p>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2">
                Auto-imported when all C.A.S. scores were saved for a recognized social platform assessment.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {assessmentImports.map((record) => (
                   <AssessmentPlatformCard
                     key={record.id}
                     record={record}
                     onSaved={loadData}
                     platformInputValues={platformValues}
                     signalData={assessmentSignals[record.assessment_id]}
                   />
                ))}
              </div>
            </div>
          )}
        </TabsContent>

        {/* Diagnostics Tab */}
        <TabsContent value="diagnostics" className="mt-4">
          <ASMDiagnosticPanel simulationResults={simulationResults} />
        </TabsContent>

        {/* Analytics Tab */}
        <TabsContent value="analytics" className="mt-4">
          <ASMAnalytics scores={allScores} />
        </TabsContent>
      </Tabs>
    </div>
  );
}