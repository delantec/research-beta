import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import { Play, Save, RotateCcw, Info, Globe, Plus } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import PlatformPressureCard from "@/components/asm/PlatformPressureCard";
import ASMDiagnosticPanel from "@/components/asm/ASMDiagnosticPanel";
import WebsitePressureCard from "@/components/asm/WebsitePressureCard";
import WebsiteASMReport from "@/components/asm/WebsiteASMReport";
import ManualPlatformImport, { CustomPlatformCard } from "@/components/asm/ManualPlatformImport";
import AssessmentPlatformCard from "@/components/asm/AssessmentPlatformCard";
import { generateRandomPlatformValues, getZeroPlatformValues, calculateAPI, runCASSimulation } from "@/lib/casASM";

const ACTIVE_PLATFORMS = ["X", "Instagram", "TikTok", "Reddit", "YouTube", "Facebook", "Threads", "Bluesky", "Twitch"];

const buildRandomState = () =>
  Object.fromEntries(ACTIVE_PLATFORMS.map((p) => [p, { ...generateRandomPlatformValues(p), platform: p }]));

export default function SocialPressureDashboard() {
  const { toast } = useToast();
  const [platformValues, setPlatformValues] = useState(buildRandomState);
  const [cycles, setCycles] = useState(5);
  const [simulationResults, setSimulationResults] = useState(null);
  const [saving, setSaving] = useState(false);
  const [snapshotLabel, setSnapshotLabel] = useState("");
  const [websiteRecords, setWebsiteRecords] = useState([]);
  const [customRecords, setCustomRecords] = useState([]);
  const [websiteSimResults, setWebsiteSimResults] = useState({}); // keyed by record.id
  const [assessmentImports, setAssessmentImports] = useState([]);

  const loadWebsiteRecords = async () => {
    try {
      const allRecords = await base44.entities.SocialPressureInput.list();
      const records = allRecords || [];
      // Website crawler records (not manual, not assessment import)
      setWebsiteRecords(records.filter((r) => r.platform === "Website" && r.snapshot_label !== "manual-import" && r.snapshot_label !== "assessment-import"));
      // Manually added custom platforms
      setCustomRecords(records.filter((r) => r.snapshot_label === "manual-import"));
      // Auto-imported from assessments (social platforms only)
      setAssessmentImports(records.filter((r) => r.snapshot_label === "assessment-import"));
    } catch (e) {
      console.error("Failed to load records", e);
    }
  };

  useEffect(() => {
    loadWebsiteRecords();
  }, []);

  const handlePlatformChange = (platform, values) => {
    setPlatformValues((prev) => ({ ...prev, [platform]: { ...values, platform } }));
    setSimulationResults(null); // reset on change
  };

  const handleRunSimulation = () => {
    const freshValues = buildRandomState();
    setPlatformValues(freshValues);
    const inputs = Object.values(freshValues);
    const results = runCASSimulation(inputs, cycles);
    setSimulationResults(results);
    toast({ title: "CAS Simulation complete", description: `${cycles} cycles across ${inputs.length} platforms.` });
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
      // Save pressure inputs
      await Promise.all(
        Object.values(platformValues).map((v) =>
          base44.entities.SocialPressureInput.create({
            ...v,
            attention_pressure_index: calculateAPI(v),
            snapshot_label: label,
          })
        )
      );
      // Save ASM scores (last cycle per platform)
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
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Social Media Pressure Inputs
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            CAS external subsystems · Attention Pressure Index · ASM Diagnostic Scoring
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant="outline" className="text-xs">
            <Info className="w-3 h-3 mr-1" />
            ASM scores are diagnostic only
          </Badge>
          <Button variant="outline" size="sm" onClick={handleReset}>
            <RotateCcw className="w-4 h-4 mr-1" /> Reset
          </Button>
          <Button size="sm" onClick={handleRunSimulation} className="bg-indigo-600 hover:bg-indigo-700 text-white">
            <Play className="w-4 h-4 mr-1" /> Run CAS Simulation
          </Button>
          {simulationResults && (
            <Button size="sm" variant="outline" onClick={handleSave} disabled={saving}>
              <Save className="w-4 h-4 mr-1" /> {saving ? "Saving..." : "Save Snapshot"}
            </Button>
          )}
        </div>
      </div>

      {/* CAS Properties notice */}
      <div className="bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 rounded-xl p-3 flex items-start gap-3">
        <Info className="w-4 h-4 text-indigo-600 mt-0.5 flex-shrink-0" />
        <p className="text-xs text-indigo-700 dark:text-indigo-300">
          Social media platforms are modeled as <strong>external CAS pressure inputs</strong> — not behavioral overrides.
          API scores emerge from nonlinear CAS dynamics (content frequency × algorithmic amplification × emotional salience + feedback coupling).
          ASM scores reflect successful attention regulation, not engagement activity. Scores do not modify existing CAS agents or rules.
        </p>
      </div>

      <Tabs defaultValue="inputs">
        <TabsList>
          <TabsTrigger value="inputs">Platform Pressure Inputs</TabsTrigger>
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
            Custom Platforms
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
          <TabsTrigger value="diagnostics">ASM Diagnostics</TabsTrigger>
        </TabsList>

        <TabsContent value="websites" className="mt-4">
          {websiteRecords.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center text-slate-400 dark:text-slate-500">
              <Globe className="w-10 h-10 mb-3 opacity-30" />
              <p className="text-sm font-medium">No website data yet.</p>
              <p className="text-xs mt-1">Go to an Assessment, run the Website Crawler, and the site will appear here automatically.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {websiteRecords.map((record) => (
                <WebsitePressureCard
                  key={record.id}
                  record={record}
                  onSimulationComplete={loadWebsiteRecords}
                  onSimulationResults={(results) => setWebsiteSimResults(prev => ({ ...prev, [record.id]: results }))}
                />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="inputs" className="mt-4">
          {/* Cycles selector */}
          <div className="flex items-center gap-3 mb-4">
            <span className="text-sm text-slate-600 dark:text-slate-400">CAS Simulation Cycles:</span>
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
                <PlatformPressureCard
                  key={platform}
                  platform={platform}
                  values={platformValues[platform]}
                  onChange={(v) => handlePlatformChange(platform, v)}
                  asmScore={lastCycle?.asm_score}
                  asmBehaviors={lastCycle?.behaviors ?? []}
                  crawlerMetrics={{}}
                  onSIAChange={() => {}}
                />
              );
            })}
          </div>
        </TabsContent>

        {/* Custom / manually imported platforms */}
        <TabsContent value="custom" className="mt-4">
          <div className="space-y-4">
            <ManualPlatformImport onImported={loadWebsiteRecords} />
            {customRecords.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center text-slate-400 dark:text-slate-500">
                <Plus className="w-10 h-10 mb-3 opacity-30" />
                <p className="text-sm font-medium">No custom platforms yet.</p>
                <p className="text-xs mt-1">Add any platform, portal, or website above to generate a full ASM + SIA panel.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {customRecords.map((record) => (
                  <CustomPlatformCard key={record.id} record={record} onSaved={loadWebsiteRecords} />
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        {/* Assessment-imported platform records */}
        <TabsContent value="assessment-imports" className="mt-4">
          {assessmentImports.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center text-slate-400 dark:text-slate-500">
              <Info className="w-10 h-10 mb-3 opacity-30" />
              <p className="text-sm font-medium">No social platforms imported from assessments yet.</p>
              <p className="text-xs mt-1">When all three scores (AEA, AIS, SPI) are saved on an assessment for a recognized social media platform, it will automatically appear here.</p>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2">
                These records were automatically imported when all CAS scores were saved for a recognized social media platform assessment.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {assessmentImports.map((record) => (
                  <AssessmentPlatformCard key={record.id} record={record} onSaved={loadWebsiteRecords} />
                ))}
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="diagnostics" className="mt-4">
          {/* Show website ASM reports if any simulations have been run on websites */}
          {Object.keys(websiteSimResults).length > 0 ? (
            <div className="space-y-8">
              {Object.entries(websiteSimResults).map(([recordId, results]) => {
                const record = websiteRecords.find(r => r.id === recordId);
                return (
                  <WebsiteASMReport key={recordId} simulationResults={results} record={record} />
                );
              })}
            </div>
          ) : (
            <ASMDiagnosticPanel simulationResults={simulationResults} />
          )}
        </TabsContent>
      </Tabs>

      {/* Save label */}
      {simulationResults && (
        <div className="flex items-center gap-2 pt-2">
          <input
            className="border border-slate-300 dark:border-slate-600 rounded-lg px-3 py-1.5 text-sm bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 w-64"
            placeholder="Snapshot label (optional)"
            value={snapshotLabel}
            onChange={(e) => setSnapshotLabel(e.target.value)}
          />
          <span className="text-xs text-slate-400">Add a label before saving</span>
        </div>
      )}
    </div>
  );
}