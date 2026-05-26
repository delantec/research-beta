import React from "react";
import { ShieldCheck, AlertTriangle, Activity, Flag } from "lucide-react";

const VARIABLE_LABELS = {
  content_frequency_score: "Content Frequency",
  session_depth_score: "Session Depth",
  engagement_loop_intensity_score: "Engagement Loop Intensity",
  recommendation_speed_score: "Recommendation Speed",
  notification_pressure_score: "Notification Pressure",
  interaction_friction_score: "Interaction Friction"
};

const SIA_FLAG_LABELS = {
  "AIO-A1": "Adolescent Attention Overload",
  "AIO-A2": "Child/Adolescent Design Risk",
  "AIO-Y1": "Young Adult Algorithmic Pressure",
  "DD-1A": "Digital Access Barrier",
  "DD-1B": "Social Platform Divide",
  "DD-2A": "Complexity Burden",
  "RSIO-R2": "Algorithmic Structural Risk",
  "RSIO-R4": "Structural Pressure Indicator"
};

// New color scale: 0-2.5 green, 2.6-5 orange, >5 red
function scoreColor(value, max = 10) {
  if (value <= 2.5) return "bg-emerald-500";
  if (value <= 5) return "bg-orange-500";
  return "bg-red-500";
}

function scoreTextColor(value) {
  if (value <= 2.5) return "text-emerald-400";
  if (value <= 5) return "text-orange-400";
  return "text-red-400";
}

function classificationStyle(classification) {
  if (classification === "Low Attention Extraction") return { bg: "bg-emerald-900/20", border: "border-emerald-700", text: "text-emerald-400", badge: "bg-emerald-600" };
  if (classification === "Moderate Attention Extraction") return { bg: "bg-orange-900/20", border: "border-orange-700", text: "text-orange-400", badge: "bg-orange-600" };
  return { bg: "bg-red-900/20", border: "border-red-700", text: "text-red-400", badge: "bg-red-600" };
}

function ScoreBar({ label, value, max = 10 }) {
  const pct = (value / max) * 100;
  return (
    <div className="space-y-1">
      <div className="flex justify-between items-center">
        <span className="text-xs font-medium text-slate-300">{label}</span>
        <span className={`text-xs font-bold ${scoreTextColor(value)}`}>{value?.toFixed(1)}/{max}</span>
      </div>
      <div className="w-full bg-slate-700 rounded-full h-2">
        <div className={`${scoreColor(value, max)} h-2 rounded-full transition-all duration-500`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function SIAScoreBar({ label, value }) {
  // SIA scores are 0-100, remap to 0-10 for color scale
  const mapped = value / 10;
  const pct = value;
  return (
    <div className="space-y-1">
      <div className="flex justify-between items-center">
        <span className="text-xs font-medium text-slate-300">{label}</span>
        <div className="flex items-center gap-2">
          {value >= 40 && <span className="text-xs bg-red-900/50 text-red-400 border border-red-700 px-1.5 py-0.5 rounded font-semibold">Confirmed</span>}
          <span className={`text-xs font-bold ${scoreTextColor(mapped)}`}>{value}/100</span>
        </div>
      </div>
      <div className="w-full bg-slate-700 rounded-full h-2">
        <div className={`${scoreColor(mapped)} h-2 rounded-full transition-all duration-500`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function CASScoreDisplay({ report, asmAnalysis, siaResults }) {
  if (!report) return null;
  const colors = classificationStyle(report.classification);
  const finalScore = report.final_cas_score;

  return (
    <div className="space-y-4">
      {/* CAS Score Card */}
      <div className={`rounded-xl border-2 ${colors.border} ${colors.bg} p-5 space-y-4`}>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">CAS API Assessment Report</p>
            <p className="text-xs text-slate-500">{new Date(report.timestamp).toLocaleString('en-US', { timeZone: 'America/New_York' })}</p>
          </div>
          <div className="text-right">
            <div className={`text-4xl font-black ${scoreTextColor(finalScore)}`}>{finalScore?.toFixed(1)}</div>
            <div className="text-xs text-slate-500">/10 Final CAS Score</div>
          </div>
        </div>
        <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full ${colors.badge} text-white text-sm font-semibold`}>
          {report.classification}
        </div>
        <div className="space-y-3 pt-1">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">ASM Variable Scores</p>
          {Object.entries(VARIABLE_LABELS).map(([key, label]) => (
            <ScoreBar key={key} label={label} value={report[key] ?? 0} />
          ))}
        </div>
        {/* Legend */}
        <div className="flex items-center gap-4 pt-1 text-xs text-slate-400">
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" /> 0–2.5 Low</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-orange-500 inline-block" /> 2.6–5.0 Moderate</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500 inline-block" /> 5.1+ High</span>
        </div>
      </div>

      {/* ASM Analysis Card */}
      {asmAnalysis && (
        <div className="rounded-xl border border-slate-700 bg-slate-900/40 p-5 space-y-4">
          <div className="flex items-center gap-2 mb-1">
            <Activity className="w-4 h-4 text-indigo-400" />
            <p className="text-sm font-semibold text-slate-100">ASM Analysis</p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-slate-800/60 rounded-lg p-3 text-center">
              <p className="text-xs text-slate-400 mb-1">Attention Pressure Index</p>
              <p className={`text-2xl font-black ${asmAnalysis.api <= 25 ? "text-emerald-400" : asmAnalysis.api <= 50 ? "text-orange-400" : "text-red-400"}`}>{asmAnalysis.api?.toFixed(1)}</p>
              <p className="text-xs text-slate-500">/100</p>
            </div>
            <div className="bg-slate-800/60 rounded-lg p-3 text-center">
              <p className="text-xs text-slate-400 mb-1">ASM Score</p>
              <p className={`text-2xl font-black ${asmAnalysis.asm_score >= 75 ? "text-emerald-400" : asmAnalysis.asm_score >= 35 ? "text-orange-400" : "text-red-400"}`}>{asmAnalysis.asm_score?.toFixed(1)}</p>
              <p className="text-xs text-slate-500">/100</p>
            </div>
            <div className="bg-slate-800/60 rounded-lg p-3 text-center">
              <p className="text-xs text-slate-400 mb-1">Recovery Score</p>
              <p className={`text-2xl font-black ${scoreTextColor(asmAnalysis.recovery_score)}`}>{asmAnalysis.recovery_score?.toFixed(1)}</p>
              <p className="text-xs text-slate-500">/10</p>
            </div>
          </div>
          <div className={`px-3 py-2 rounded-lg text-sm font-semibold flex items-center gap-2 ${
            asmAnalysis.asm_score >= 75 && asmAnalysis.api < 40 ? "bg-emerald-900/30 text-emerald-400 border border-emerald-700" : 
            asmAnalysis.asm_score >= 55 && asmAnalysis.api < 65 ? "bg-orange-900/30 text-orange-400 border border-orange-700" : 
            asmAnalysis.asm_score >= 35 && asmAnalysis.api < 85 ? "bg-yellow-900/30 text-yellow-400 border border-yellow-700" :
            "bg-red-900/30 text-red-400 border border-red-700"
          }`}>
            {asmAnalysis.asm_score >= 75 && asmAnalysis.api < 40 ? <ShieldCheck className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
            {asmAnalysis.asm_score >= 75 && asmAnalysis.api < 40 ? "Meets ASM Standards" : 
             asmAnalysis.asm_score >= 55 && asmAnalysis.api < 65 ? "Partially Meets ASM Standards" : 
             asmAnalysis.asm_score >= 35 && asmAnalysis.api < 85 ? "Marginal — Review Required" :
             "FAILED — Does Not Meet ASM Standards"}
          </div>
          {asmAnalysis.behaviors?.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Active ASM Behaviors</p>
              <div className="flex flex-wrap gap-2">
                {asmAnalysis.behaviors.map(b => (
                  <span key={b} className="text-xs px-2 py-1 rounded bg-slate-700 text-slate-300 border border-slate-600 capitalize">{b.replace(/_/g, " ")}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SIA Results Card */}
      {siaResults && (
        <div className="rounded-xl border border-slate-700 bg-slate-900/40 p-5 space-y-4">
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-2">
              <Flag className="w-4 h-4 text-violet-400" />
              <p className="text-sm font-semibold text-slate-100">SIA Flag Scoring</p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="text-slate-400">{siaResults.confirmed_count} confirmed flags</span>
              <span className={`font-bold ${scoreTextColor(siaResults.avg_sia_score / 10)}`}>Avg: {siaResults.avg_sia_score}/100</span>
            </div>
          </div>
          <div className="space-y-3">
            {Object.entries(siaResults.flag_scores || {}).map(([flagId, score]) => (
              <SIAScoreBar key={flagId} label={`${flagId} — ${SIA_FLAG_LABELS[flagId] || flagId}`} value={score} />
            ))}
          </div>
        </div>
      )}

      {/* IDs */}
      <div className="grid grid-cols-2 gap-2 text-xs text-slate-500 px-1">
        <div><span className="font-medium text-slate-400">Report ID:</span> {report.report_id || report.id}</div>
        <div><span className="font-medium text-slate-400">Raw Data ID:</span> {report.raw_data_id}</div>
      </div>
    </div>
  );
}