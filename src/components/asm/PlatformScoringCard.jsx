import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Play, FileText, ChevronDown, ChevronUp, Loader2, Link2 } from "lucide-react";
import { calculateAPI, API_RISK_LEVEL, ASM_REGULATION_LEVEL, BEHAVIOR_LABELS, runCASSimulation } from "@/lib/casASM";
import { useToast } from "@/components/ui/use-toast";
import SIAPanelFindings from "@/components/sia/SIAPanelFindings";
import { getAPIColor } from "@/lib/colorUtils";
import ASMEvaluationReport from "@/components/asm/ASMEvaluationReport";

const PLATFORM_ICONS = {
  X: "𝕏", Instagram: "📸", TikTok: "🎵", Reddit: "🤖",
  YouTube: "▶️", Facebook: "👥", Threads: "🧵", Bluesky: "🦋", Twitch: "📺",
};

export default function PlatformScoringCard({ platform, values, onChange, asmScore, asmBehaviors, onReportSaved }) {
  const { toast } = useToast();
  const [running, setRunning] = useState(false);
  const [simResult, setSimResult] = useState(null);
  const [showReport, setShowReport] = useState(false);
  const [assessments, setAssessments] = useState([]);
  const [linkingAssessmentId, setLinkingAssessmentId] = useState("");
  const [saving, setSaving] = useState(false);
  const [showAssessmentLink, setShowAssessmentLink] = useState(false);

  const api = calculateAPI(values);
  const risk = API_RISK_LEVEL(api);

  const handleRunModels = async () => {
    setRunning(true);
    const results = runCASSimulation([{ ...values, platform }], 5);
    setSimResult(results[0]);
    setShowReport(true);
    setRunning(false);
    toast({ title: "ASM Models complete", description: `${platform} scored.` });
  };

  const handleLinkToAssessment = async () => {
    if (!simResult || !linkingAssessmentId) return;
    setSaving(true);
    try {
      const last = simResult.cycles[simResult.cycles.length - 1];
      const reportPayload = {
        platform,
        run_timestamp: new Date().toISOString(),
        api_score: last.api,
        asm_score: last.asm_score,
        regulation_level: ASM_REGULATION_LEVEL(last.asm_score).label,
        safeguard_activation_frequency: last.safeguard_activation_frequency,
        attention_load_volatility: last.attention_load_volatility,
        recovery_score: last.recovery_score,
        behaviors: last.behaviors,
        cycles: simResult.cycles,
      };
      // Save as ASMScore linked to assessment
      await base44.entities.ASMScore.create({
        platform,
        assessment_id: linkingAssessmentId,
        snapshot_label: `ASM Scoring — ${platform} — ${new Date().toLocaleDateString()}`,
        safeguard_activation_frequency: last.safeguard_activation_frequency,
        attention_load_volatility: last.attention_load_volatility,
        recovery_score: last.recovery_score,
        asm_behaviors: JSON.stringify(last.behaviors),
        asm_score: last.asm_score,
        attention_pressure_index: last.api,
        cas_cycle: last.cycle,
      });
      // Save pressure input linked to assessment
      await base44.entities.SocialPressureInput.create({
        ...values,
        platform,
        attention_pressure_index: api,
        assessment_id: linkingAssessmentId,
        snapshot_label: `ASM Scoring — ${platform}`,
      });
      toast({ title: "Report linked to assessment", description: "ASM scoring data saved to assessment record." });
      setShowAssessmentLink(false);
      onReportSaved?.();
    } catch (e) {
      toast({ title: "Link failed", description: e.message, variant: "destructive" });
    }
    setSaving(false);
  };

  const loadAssessments = async () => {
    try {
      const all = await base44.entities.Assessment.filter({ api_platform: platform });
      setAssessments(all || []);
    } catch {}
  };

  const handleShowLink = () => {
    setShowAssessmentLink(!showAssessmentLink);
    if (!showAssessmentLink) loadAssessments();
  };

  const lastCycle = simResult?.cycles?.slice(-1)[0];
  const asmLevel = lastCycle ? ASM_REGULATION_LEVEL(lastCycle.asm_score) : null;

  return (
    <div className={`rounded-xl border p-4 ${risk.bg} transition-all duration-300 space-y-3`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xl">{PLATFORM_ICONS[platform]}</span>
          <span className="font-bold text-slate-800 dark:text-slate-100">{platform}</span>
        </div>
        <div className="text-right">
          <div className={`text-2xl font-bold ${risk.color}`}>{api}</div>
          <Badge className={`text-xs ${risk.color} bg-transparent border-current`}>{risk.label}</Badge>
        </div>
      </div>

      {/* API Bar */}
      <div>
        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1 uppercase tracking-wider">
          Attention Pressure Index (API)
        </div>
        <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2">
          <div className={`h-2 rounded-full transition-all duration-500 ${getAPIColor(api).bar}`} style={{ width: `${api}%` }} />
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-5 gap-1 text-center">
        {[
          { key: "content_frequency", label: "Freq", max: 100 },
          { key: "algorithmic_amplification", label: "Ampl", max: 10 },
          { key: "emotional_salience", label: "Emo", max: 10 },
          { key: "engagement_velocity", label: "Vel", max: 10 },
          { key: "feedback_intensity", label: "Feed", max: 10 },
        ].map(({ key, label, max }) => (
          <div key={key} className="bg-white/40 dark:bg-slate-800/40 rounded p-1.5">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-200">{values[key]}</div>
            <div className="text-xs text-slate-400">{label}</div>
          </div>
        ))}
      </div>

      {/* Simulation Result (if run) */}
      {lastCycle && asmLevel && (
        <div className="bg-white/60 dark:bg-slate-800/60 rounded-lg p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">ASM Result</span>
            <Badge className={`text-xs ${asmLevel.color} bg-transparent border-current`}>{asmLevel.label}</Badge>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div>
              <div className={`text-lg font-bold ${asmLevel.color}`}>{lastCycle.asm_score}</div>
              <div className="text-xs text-slate-400">ASM</div>
            </div>
            <div>
              <div className="text-lg font-bold text-slate-700 dark:text-slate-200">{lastCycle.safeguard_activation_frequency}</div>
              <div className="text-xs text-slate-400">Safeguard</div>
            </div>
            <div>
              <div className="text-lg font-bold text-slate-700 dark:text-slate-200">{lastCycle.recovery_score}</div>
              <div className="text-xs text-slate-400">Recovery</div>
            </div>
          </div>
          {lastCycle.behaviors.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {lastCycle.behaviors.map((b) => (
                <span key={b} className="text-xs bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-full">
                  {BEHAVIOR_LABELS[b]}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Action buttons */}
      <div className="flex gap-2">
        <Button
          size="sm"
          className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white"
          onClick={handleRunModels}
          disabled={running}
        >
          {running ? <><Loader2 className="w-4 h-4 mr-1 animate-spin" /> Running…</> : <><Play className="w-4 h-4 mr-1" /> Run ASM Models</>}
        </Button>
        {simResult && (
          <>
            <Button size="sm" variant="outline" onClick={() => setShowReport(!showReport)} title="View Report">
              <FileText className="w-4 h-4" />
              {showReport ? <ChevronUp className="w-3 h-3 ml-1" /> : <ChevronDown className="w-3 h-3 ml-1" />}
            </Button>
            <Button size="sm" variant="outline" onClick={handleShowLink} title="Link to Assessment">
              <Link2 className="w-4 h-4" />
            </Button>
          </>
        )}
      </div>

      {/* Link to Assessment Panel */}
      {showAssessmentLink && simResult && (
        <div className="bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-700 rounded-lg p-3 space-y-2">
          <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">Link report to assessment</p>
          {assessments.length > 0 ? (
            <select
              className="w-full text-xs rounded border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 px-2 py-1.5"
              value={linkingAssessmentId}
              onChange={(e) => setLinkingAssessmentId(e.target.value)}
            >
              <option value="">Select assessment…</option>
              {assessments.map((a) => (
                <option key={a.id} value={a.id}>{a.organization_name} — {a.system_product_name}</option>
              ))}
            </select>
          ) : (
            <div>
              <p className="text-xs text-slate-400 italic mb-2">No assessments with this platform found. Enter an assessment ID manually:</p>
              <input
                className="w-full text-xs rounded border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 px-2 py-1.5"
                placeholder="Assessment ID"
                value={linkingAssessmentId}
                onChange={(e) => setLinkingAssessmentId(e.target.value)}
              />
            </div>
          )}
          <Button size="sm" className="w-full bg-indigo-600 hover:bg-indigo-700 text-white" onClick={handleLinkToAssessment} disabled={saving || !linkingAssessmentId}>
            {saving ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Link2 className="w-4 h-4 mr-1" />}
            {saving ? "Saving…" : "Save to Assessment Report"}
          </Button>
        </div>
      )}

      {/* Full Evaluation Report */}
      {showReport && simResult && (
        <ASMEvaluationReport simResult={simResult} platform={platform} api={api} />
      )}

      <SIAPanelFindings
        platform={platform}
        apiScore={api}
        asmScore={asmScore}
        behaviors={asmBehaviors ?? []}
        crawlerMetrics={{}}
        onChange={() => {}}
      />
    </div>
  );
}