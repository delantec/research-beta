import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Play, Globe, Loader2, Trash2 } from "lucide-react";
import { calculateAPI, API_RISK_LEVEL, ASM_REGULATION_LEVEL, BEHAVIOR_LABELS, runCASSimulation } from "@/lib/casASM";
import { useToast } from "@/components/ui/use-toast";
import SIAPanelFindings from "@/components/sia/SIAPanelFindings";
import { getContentFrequencyColor, getAPIColor } from "@/lib/colorUtils";

export default function WebsitePressureCard({ record, onSimulationComplete, onSimulationResults }) {
  const { toast } = useToast();
  const [values, setValues] = useState({
    content_frequency: record.content_frequency,
    algorithmic_amplification: record.algorithmic_amplification,
    emotional_salience: record.emotional_salience,
    engagement_velocity: record.engagement_velocity,
    feedback_intensity: record.feedback_intensity,
    platform: "Website",
  });
  const [simulationResults, setSimulationResults] = useState(null);
  const [running, setRunning] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [cycles] = useState(5);

  const lastSimCycle = simulationResults?.[0]?.cycles?.slice(-1)[0];
  const currentAsmScore = lastSimCycle?.asm_score;

  const api = calculateAPI(values);
  const risk = API_RISK_LEVEL(api);

  const metrics = (() => {
    try { return record.crawler_metrics ? JSON.parse(record.crawler_metrics) : null; } catch { return null; }
  })();

  const handleChange = (field, val) => {
    setValues((prev) => ({ ...prev, [field]: val[0] ?? val }));
    setSimulationResults(null);
  };

  const handleRunSimulation = async () => {
    setRunning(true);
    const results = runCASSimulation([values], cycles);
    setSimulationResults(results);
    onSimulationResults?.(results);

    // Save ASM score
    try {
      const last = results[0].cycles[results[0].cycles.length - 1];
      await base44.entities.ASMScore.create({
        platform: "Website",
        assessment_id: record.assessment_id,
        snapshot_label: record.website_label || record.website_url,
        safeguard_activation_frequency: last.safeguard_activation_frequency,
        attention_load_volatility: last.attention_load_volatility,
        recovery_score: last.recovery_score,
        asm_behaviors: JSON.stringify(last.behaviors),
        asm_score: last.asm_score,
        attention_pressure_index: last.api,
        cas_cycle: last.cycle,
      });
      toast({ title: "CAS Simulation complete", description: `ASM score: ${last.asm_score}` });
      onSimulationComplete?.();
    } catch (e) {
      toast({ title: "Simulation error", description: e.message, variant: "destructive" });
    }
    setRunning(false);
  };

  const handleDelete = async () => {
    if (!window.confirm(`Delete "${record.website_label || 'Website'}"?`)) return;
    setDeleting(true);
    try {
      await base44.entities.SocialPressureInput.delete(record.id);
      toast({ title: "Deleted", description: `${record.website_label || 'Website'} removed.` });
      onSimulationComplete?.();
    } catch (e) {
      toast({ title: "Delete failed", description: e.message, variant: "destructive" });
    }
    setDeleting(false);
  };

  return (
    <div className={`rounded-xl border p-4 ${risk.bg} transition-all duration-300 space-y-4`}>
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Globe className="w-5 h-5 text-indigo-500 flex-shrink-0" />
          <div className="min-w-0">
            <p className="font-bold text-slate-800 dark:text-slate-100 text-sm truncate">
              {record.website_label || "Website"}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{record.website_url}</p>
          </div>
        </div>
        <div className="text-right flex-shrink-0">
          <div className={`text-2xl font-bold ${risk.color}`}>{api}</div>
          <Badge className={`text-xs ${risk.color} bg-transparent border-current`}>{risk.label}</Badge>
        </div>
      </div>

      {/* API bar */}
      <div>
        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1 uppercase tracking-wider">
          Attention Pressure Index (API)
        </div>
        <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2">
          <div
            className={`h-2 rounded-full transition-all duration-500 ${getAPIColor(api).bar}`}
            style={{ width: `${api}%` }}
          />
        </div>
      </div>

      {/* Crawler-derived metrics */}
      {metrics && (
        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            { label: "Pages", value: metrics.pages_crawled },
            { label: "Signals", value: metrics.total_signals },
            { label: "AEA / AIS / SPI", value: `${metrics.aea_signals}/${metrics.ais_signals}/${metrics.spi_signals}` },
          ].map(({ label, value }) => (
            <div key={label} className="bg-white/60 dark:bg-slate-800/60 rounded-lg p-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Sliders */}
      <div className="space-y-3">
        {[
            { key: "content_frequency", label: "Content Frequency", max: 100, unit: "/hr" },
            { key: "algorithmic_amplification", label: "Algorithmic Amplification", max: 10 },
            { key: "emotional_salience", label: "Emotional Salience", max: 10 },
            { key: "engagement_velocity", label: "Engagement Velocity", max: 10 },
            { key: "feedback_intensity", label: "Feedback Intensity", max: 10 },
          ].map(({ key, label, max, unit }) => {
            const isFreq = key === "content_frequency";
            const color = isFreq ? getContentFrequencyColor(values[key]) : null;
            return (
            <div key={key}>
              <div className={`flex justify-between text-xs mb-1 ${color ? color.color : "text-slate-600 dark:text-slate-400"}`}>
                <span>{label}</span>
                <span className="font-semibold">{values[key]}{unit || ""}</span>
              </div>
            <Slider
              value={[values[key]]}
              min={0}
              max={max}
              step={0.5}
              onValueChange={(v) => handleChange(key, v)}
              className="w-full"
            />
            </div>
            );
            })}
            </div>

      {/* Run simulation and delete buttons */}
      <div className="flex gap-2">
        <Button
          size="sm"
          className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white"
          onClick={handleRunSimulation}
          disabled={running}
        >
          {running ? (
            <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Running…</>
          ) : (
            <><Play className="w-4 h-4 mr-2" /> Run CAS Simulation</>
          )}
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="text-red-600 hover:text-red-700 hover:border-red-300 border-red-200"
          onClick={handleDelete}
          disabled={deleting}
          title="Delete this website record"
        >
          {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
        </Button>
      </div>

      <SIAPanelFindings
        platform="Website"
        apiScore={api}
        asmScore={currentAsmScore}
        behaviors={lastSimCycle?.behaviors ?? []}
        crawlerMetrics={metrics}
        assessmentId={record.assessment_id}
      />

      {/* Inline simulation result summary */}
      {simulationResults && (() => {
        const last = simulationResults[0]?.cycles?.slice(-1)[0];
        if (!last) return null;
        const asmLevel = ASM_REGULATION_LEVEL(last.asm_score);
        return (
          <div className="bg-white/70 dark:bg-slate-800/70 rounded-xl p-3 space-y-2 border border-slate-200 dark:border-slate-700">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Simulation Result</p>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <div className={`text-lg font-bold ${API_RISK_LEVEL(last.api).color}`}>{last.api}</div>
                <div className="text-xs text-slate-400">API</div>
              </div>
              <div>
                <div className={`text-lg font-bold ${asmLevel.color}`}>{last.asm_score}</div>
                <div className="text-xs text-slate-400">ASM</div>
              </div>
              <div>
                <div className="text-lg font-bold text-slate-700 dark:text-slate-200">{last.recovery_score}</div>
                <div className="text-xs text-slate-400">Recovery</div>
              </div>
            </div>
            <Badge className={`text-xs w-full justify-center ${asmLevel.color} bg-transparent border-current`}>
              {asmLevel.label}
            </Badge>
            {last.behaviors.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {last.behaviors.map((b) => (
                  <span key={b} className="text-xs bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-full">
                    {BEHAVIOR_LABELS[b]}
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}