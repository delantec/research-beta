import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Play, Loader2, Trash2, FileSearch, Link2 } from "lucide-react";
import { calculateAPI, API_RISK_LEVEL, ASM_REGULATION_LEVEL, BEHAVIOR_LABELS, runCASSimulation } from "@/lib/casASM";
import { useToast } from "@/components/ui/use-toast";
import SIAPanelFindings from "@/components/sia/SIAPanelFindings";
import { getContentFrequencyColor, getAPIColor, getMetricColor } from "@/lib/colorUtils";
import ASMDetailedReport from "@/components/asm/ASMDetailedReport";

const PLATFORM_ICONS = {
  X: "𝕏", Instagram: "📸", TikTok: "🎵", Reddit: "🤖",
  YouTube: "▶️", Facebook: "👥", Threads: "🧵", Bluesky: "🦋", Twitch: "📺",
};

export default function AssessmentPlatformCard({ record, onSaved, platformInputValues, signalData }) {
  const { toast } = useToast();
  const [running, setRunning] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [simulationResults, setSimulationResults] = useState(null);
  const [liveSignals, setLiveSignals] = useState(null);

  const metrics = (() => {
    try { return record.crawler_metrics ? JSON.parse(record.crawler_metrics) : null; } catch { return null; }
  })();

  // Use Platform Inputs values if available for this platform, otherwise fall back to record values
  const matchedInput = platformInputValues?.[record.platform];
  const values = {
    content_frequency: matchedInput?.content_frequency ?? record.content_frequency,
    algorithmic_amplification: matchedInput?.algorithmic_amplification ?? record.algorithmic_amplification,
    emotional_salience: matchedInput?.emotional_salience ?? record.emotional_salience,
    engagement_velocity: matchedInput?.engagement_velocity ?? record.engagement_velocity,
    feedback_intensity: matchedInput?.feedback_intensity ?? record.feedback_intensity,
    platform: record.platform,
  };

  const api = calculateAPI(values);
  const risk = API_RISK_LEVEL(api);
  const lastSimCycle = simulationResults?.[0]?.cycles?.slice(-1)[0];

  const handleRunSimulation = async () => {
    setRunning(true);
    const results = runCASSimulation([values], 5);
    setSimulationResults(results);
    try {
      const last = results[0].cycles[results[0].cycles.length - 1];
      await base44.entities.ASMScore.create({
        platform: record.platform,
        assessment_id: record.assessment_id,
        snapshot_label: record.website_label || record.platform,
        safeguard_activation_frequency: last.safeguard_activation_frequency,
        attention_load_volatility: last.attention_load_volatility,
        recovery_score: last.recovery_score,
        asm_behaviors: JSON.stringify(last.behaviors),
        asm_score: last.asm_score,
        attention_pressure_index: last.api,
        cas_cycle: last.cycle,
      });
      toast({ title: "ASM Models complete", description: `ASM score: ${last.asm_score}` });
      onSaved?.();
    } catch (e) {
      toast({ title: "Simulation error", description: e.message, variant: "destructive" });
    }
    setRunning(false);
  };

  const handleDelete = async () => {
    if (!window.confirm(`Remove "${record.website_label || record.platform}" from Social Pressure?`)) return;
    setDeleting(true);
    try {
      await base44.entities.SocialPressureInput.delete(record.id);
      toast({ title: "Removed", description: `${record.website_label || record.platform} removed.` });
      onSaved?.();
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
          <span className="text-xl flex-shrink-0">{PLATFORM_ICONS[record.platform] || "🌐"}</span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <p className="font-bold text-slate-800 dark:text-slate-100 text-sm truncate">
                {record.website_label || record.platform}
              </p>
              <Badge className="text-xs bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 border-0">
                <FileSearch className="w-2.5 h-2.5 mr-1" /> Assessment Import
              </Badge>
            </div>
            {record.website_url && (
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{record.website_url}</p>
            )}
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

      {/* Assessment data: pages, signals, AEA/AIS/SPI scores */}
      {metrics && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2 text-center">
            <div className="bg-white/60 dark:bg-slate-800/60 rounded-lg p-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">Pages Crawled</p>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{metrics.pages_crawled ?? "—"}</p>
            </div>
            <div className="bg-white/60 dark:bg-slate-800/60 rounded-lg p-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">Signals Detected</p>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                {liveSignals != null
                  ? (liveSignals.aio + liveSignals.ddio + liveSignals.rsio)
                  : (signalData?.signals_detected ?? metrics.total_signals ?? "—")}
              </p>
            </div>
          </div>

          {/* AIO / DDIO / RSIO signal breakdown */}
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              { label: "AIO Signals", value: liveSignals?.aio ?? signalData?.aio_signals, color: "text-violet-700 dark:text-violet-400" },
              { label: "DDIO Signals", value: liveSignals?.ddio ?? signalData?.ddio_signals, color: "text-orange-700 dark:text-orange-400" },
              { label: "RSIO Signals", value: liveSignals?.rsio ?? signalData?.rsio_signals, color: "text-rose-700 dark:text-rose-400" },
            ].map(({ label, value, color }) => (
              <div key={label} className="bg-white/60 dark:bg-slate-800/60 rounded-lg p-2">
                <p className={`text-xs font-semibold ${color}`}>{label}</p>
                <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{value ?? "—"}</p>
              </div>
            ))}
          </div>

          {/* AEA / AIS / SPI form scores */}
          {(metrics.aea_score != null || metrics.ais_score != null || metrics.spi_score != null) && (
            <div className="bg-white/60 dark:bg-slate-800/60 rounded-lg p-3 space-y-1.5">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">CAS Scores</p>
              <div className="grid grid-cols-3 gap-2 text-center">
                {[
                  { label: "AEA", value: metrics.aea_score, color: "text-amber-700 dark:text-amber-400" },
                  { label: "AIS", value: metrics.ais_score, color: "text-violet-700 dark:text-violet-400" },
                  { label: "SPI", value: metrics.spi_score, color: "text-emerald-700 dark:text-emerald-400" },
                ].map(({ label, value, color }) => (
                  <div key={label}>
                    <p className={`text-xs font-semibold ${color}`}>{label}</p>
                    <p className="text-lg font-bold text-slate-800 dark:text-slate-100">{value ?? "—"}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Assessment link */}
          {metrics.assessment_id && (
            <a
              href={`/assessment/${metrics.assessment_id}`}
              className="flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              <Link2 className="w-3 h-3" /> View Assessment
            </a>
          )}
        </div>
      )}

      {/* Sliders (read-only display) */}
      <div className="space-y-3">
        {[
          { key: "content_frequency", label: "Content Frequency", max: 100, unit: "/hr" },
          { key: "algorithmic_amplification", label: "Algorithmic Amplification", max: 10 },
          { key: "emotional_salience", label: "Emotional Salience", max: 10 },
          { key: "engagement_velocity", label: "Engagement Velocity", max: 10 },
          { key: "feedback_intensity", label: "Feedback Intensity", max: 10 },
        ].map(({ key, label, max, unit }) => {
          const rawVal = values[key];
          const isCritical = max === 10 && rawVal > 10;
          const color = key === "content_frequency"
            ? getContentFrequencyColor(rawVal)
            : getMetricColor(Math.min(rawVal, max));
          const barPct = Math.min((rawVal / max) * 100, 100);
          return (
            <div key={key}>
              <div className={`flex justify-between text-xs mb-1 ${isCritical ? "text-red-600 dark:text-red-400" : color.color}`}>
                <span>{label}</span>
                <span className="font-semibold">{rawVal}{unit || ""}</span>
              </div>
              <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2">
                <div
                  className={`h-2 rounded-full transition-all duration-500 ${isCritical ? "bg-red-500" : color.bar || "bg-indigo-500"}`}
                  style={{ width: `${barPct}%` }}
                />
              </div>
              {isCritical && (
                <p className="text-xs font-bold text-red-500 mt-0.5">CRITICAL</p>
              )}
            </div>
          );
        })}
      </div>

      {/* Action buttons */}
      <div className="flex gap-2">
        <Button
          size="sm"
          className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white"
          onClick={handleRunSimulation}
          disabled={running}
        >
          {running ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Running…</> : <><Play className="w-4 h-4 mr-2" /> Run ASM Models</>}
        </Button>
        <Button
          size="sm" variant="outline"
          className="text-red-600 hover:text-red-700 hover:border-red-300 border-red-200"
          onClick={handleDelete} disabled={deleting}
          title="Remove this record"
        >
          {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
        </Button>
      </div>

      {/* Detailed Score Report */}
      <ASMDetailedReport record={record} simulationResult={lastSimCycle} />

      {/* SIA findings */}
      <SIAPanelFindings
        platform={record.platform}
        apiScore={api}
        asmScore={lastSimCycle?.asm_score}
        behaviors={lastSimCycle?.behaviors ?? []}
        crawlerMetrics={metrics}
        assessmentId={record.assessment_id}
        onSIAScored={setLiveSignals}
      />

      {/* Simulation results */}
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
          </div>
        );
      })()}
    </div>
  );
}