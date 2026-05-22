import React from "react";

const VARIABLE_LABELS = {
  content_frequency_score: "Content Frequency",
  session_depth_score: "Session Depth",
  engagement_loop_intensity_score: "Engagement Loop Intensity",
  recommendation_speed_score: "Recommendation Speed",
  notification_pressure_score: "Notification Pressure",
  interaction_friction_score: "Interaction Friction"
};

const CLASSIFICATION_COLORS = {
  "Low Attention Extraction": {
    bg: "bg-emerald-50 dark:bg-emerald-900/20",
    border: "border-emerald-300 dark:border-emerald-700",
    text: "text-emerald-700 dark:text-emerald-400",
    badge: "bg-emerald-500"
  },
  "Moderate Attention Extraction": {
    bg: "bg-amber-50 dark:bg-amber-900/20",
    border: "border-amber-300 dark:border-amber-700",
    text: "text-amber-700 dark:text-amber-400",
    badge: "bg-amber-500"
  },
  "High Attention Extraction": {
    bg: "bg-red-50 dark:bg-red-900/20",
    border: "border-red-300 dark:border-red-700",
    text: "text-red-700 dark:text-red-400",
    badge: "bg-red-500"
  }
};

function ScoreBar({ label, value }) {
  const pct = (value / 10) * 100;
  const color = value <= 3.3 ? "bg-emerald-500" : value <= 6.6 ? "bg-amber-500" : "bg-red-500";
  return (
    <div className="space-y-1">
      <div className="flex justify-between items-center">
        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">{label}</span>
        <span className="text-xs font-bold text-slate-800 dark:text-slate-100">{value?.toFixed(1)}/10</span>
      </div>
      <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2">
        <div className={`${color} h-2 rounded-full transition-all duration-500`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function CASScoreDisplay({ report }) {
  if (!report) return null;
  const colors = CLASSIFICATION_COLORS[report.classification] || CLASSIFICATION_COLORS["Moderate Attention Extraction"];

  return (
    <div className={`rounded-2xl border-2 ${colors.border} ${colors.bg} p-6 space-y-5`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">TikTok · CAS Assessment Report</p>
          <p className="text-xs text-slate-400">{new Date(report.timestamp).toLocaleString()}</p>
        </div>
        <div className="text-right">
          <div className={`text-4xl font-black ${colors.text}`}>{report.final_cas_score?.toFixed(1)}</div>
          <div className="text-xs text-slate-500">/10 Final CAS Score</div>
        </div>
      </div>

      {/* Classification Badge */}
      <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full ${colors.badge} text-white text-sm font-semibold`}>
        {report.classification}
      </div>

      {/* Individual Variable Scores */}
      <div className="space-y-3 pt-2">
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">ASM Variable Scores</p>
        {Object.entries(VARIABLE_LABELS).map(([key, label]) => (
          <ScoreBar key={key} label={label} value={report[key]} />
        ))}
      </div>

      {/* IDs */}
      <div className="pt-2 border-t border-slate-200 dark:border-slate-700 grid grid-cols-2 gap-2 text-xs text-slate-400">
        <div><span className="font-medium">Report ID:</span> {report.report_id || report.id}</div>
        <div><span className="font-medium">Raw Data ID:</span> {report.raw_data_id}</div>
      </div>
    </div>
  );
}