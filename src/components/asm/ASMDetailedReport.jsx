import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Info, ShieldCheck, AlertTriangle, CheckCircle2 } from "lucide-react";
import { calculateAPI, API_RISK_LEVEL, ASM_REGULATION_LEVEL, BEHAVIOR_LABELS, getCASStandard } from "@/lib/casASM";

const METRIC_DESCRIPTIONS = {
  content_frequency: {
    label: "Content Frequency",
    unit: "/hr",
    max: 100,
    description: "Volume of content units delivered per hour. Higher frequency increases sustained attention load and reduces user control over consumption pacing.",
    thresholds: ["0–20 = Low (minimal load)", "21–50 = Moderate (manageable)", "51–75 = High (sustained burden)", "76–100 = Severe (compulsive pacing)"],
  },
  algorithmic_amplification: {
    label: "Algorithmic Amplification",
    unit: "/10",
    max: 10,
    description: "Degree to which the recommendation algorithm amplifies engaging or emotionally salient content beyond organic distribution.",
    thresholds: ["0–3 = Low (near-organic)", "4–6 = Moderate (curated boost)", "7–8 = High (strong amplification)", "9–10 = Severe (manipulative curation)"],
  },
  emotional_salience: {
    label: "Emotional Salience",
    unit: "/10",
    max: 10,
    description: "Average emotional intensity of delivered content. Higher salience increases involuntary attention capture and sustained engagement pressure.",
    thresholds: ["0–3 = Low (neutral content)", "4–6 = Moderate (mildly evocative)", "7–8 = High (emotionally charged)", "9–10 = Severe (distressing or addictive)"],
  },
  engagement_velocity: {
    label: "Engagement Velocity",
    unit: "/10",
    max: 10,
    description: "Speed at which engagement propagates through the system (likes, shares, comments). Fast velocity amplifies social feedback loops.",
    thresholds: ["0–3 = Low (slow feedback)", "4–6 = Moderate (normal velocity)", "7–8 = High (rapid loops)", "9–10 = Severe (viral cascade)"],
  },
  feedback_intensity: {
    label: "Feedback Intensity",
    unit: "/10",
    max: 10,
    description: "Strength of the platform's social feedback mechanisms (notification design, social validation cues). Drives compulsive checking behavior.",
    thresholds: ["0–3 = Low (weak signals)", "4–6 = Moderate (standard cues)", "7–8 = High (persistent nudges)", "9–10 = Severe (compulsion-designed)"],
  },
};

function getRiskColor(val, max) {
  const pct = (val / max) * 100;
  if (pct < 25) return "text-emerald-600 dark:text-emerald-400";
  if (pct < 50) return "text-yellow-600 dark:text-yellow-400";
  if (pct < 75) return "text-orange-600 dark:text-orange-400";
  return "text-red-600 dark:text-red-400";
}

function getRiskBarColor(val, max) {
  const pct = (val / max) * 100;
  if (pct < 25) return "bg-emerald-500";
  if (pct < 50) return "bg-yellow-500";
  if (pct < 75) return "bg-orange-500";
  return "bg-red-500";
}

export default function ASMDetailedReport({ record, simulationResult }) {
  if (!record) return null;

  const values = {
    content_frequency: record.content_frequency ?? 0,
    algorithmic_amplification: record.algorithmic_amplification ?? 0,
    emotional_salience: record.emotional_salience ?? 0,
    engagement_velocity: record.engagement_velocity ?? 0,
    feedback_intensity: record.feedback_intensity ?? 0,
    platform: record.platform,
  };

  const api = calculateAPI(values);
  const apiRisk = API_RISK_LEVEL(api);

  const asmScore = simulationResult?.asm_score ?? null;
  const asmLevel = asmScore != null ? ASM_REGULATION_LEVEL(asmScore) : null;
  const casStandard = asmScore != null ? getCASStandard(asmScore, api) : null;

  const behaviors = simulationResult?.behaviors ?? [];

  // API formula breakdown
  const cf = values.content_frequency / 100;
  const aa = values.algorithmic_amplification / 10;
  const es = values.emotional_salience / 10;
  const ev = values.engagement_velocity / 10;
  const fi = values.feedback_intensity / 10;
  const basePressure = cf * Math.pow(aa, 1.4) * (1 + es);
  const feedbackLoop = ev * fi * (1 + cf);
  const rawAPI = (basePressure * 0.6 + feedbackLoop * 0.4) * 100;

  return (
    <div className="space-y-5 mt-4">

      {/* Formula info */}
      <div className="flex items-start gap-2 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg text-sm text-blue-700 dark:text-blue-300">
        <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
        <div>
          <strong>ASM Formula:</strong> API = (ContentFrequency × AlgorithmicAmplification<sup>1.4</sup> × (1 + EmotionalSalience)) × 0.6 + (EngagementVelocity × FeedbackIntensity × (1 + ContentFrequency)) × 0.4 — then scaled to 0–100.
          ASM Score (harm) derived from API tier with volatility and recovery adjustments. Higher API = higher harm = higher ASM score.
        </div>
      </div>

      {/* Per-metric breakdown */}
      <Card className="border border-slate-200 dark:border-slate-700 shadow-sm">
        <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-700">
          <CardTitle className="text-base text-slate-800 dark:text-slate-100">ASM Input Indicators — Attention Pressure Components</CardTitle>
        </CardHeader>
        <CardContent className="pt-4 space-y-6">
          {Object.entries(METRIC_DESCRIPTIONS).map(([key, meta]) => {
            const val = values[key] ?? 0;
            const isCritical = val > meta.max;
            const pct = Math.min((val / meta.max) * 100, 100);
            return (
              <div key={key} className="space-y-1.5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{meta.label}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{meta.description}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <span className={`text-xl font-bold ${isCritical ? "text-red-600 dark:text-red-400" : getRiskColor(val, meta.max)}`}>{val}{meta.unit}</span>
                    {isCritical && <p className="text-xs font-bold text-red-500">CRITICAL</p>}
                  </div>
                </div>
                <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2">
                  <div className={`h-2 rounded-full transition-all ${isCritical ? "bg-red-500" : getRiskBarColor(val, meta.max)}`} style={{ width: `${pct}%` }} />
                </div>
                <div className="flex flex-wrap gap-2 mt-1">
                  {meta.thresholds.map((t) => (
                    <span key={t} className="text-xs text-slate-400 dark:text-slate-500">{t}</span>
                  ))}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* API Calculation Breakdown */}
      <Card className="border border-slate-200 dark:border-slate-700 shadow-sm">
        <CardHeader className="pb-2 border-b border-slate-100 dark:border-slate-700">
          <CardTitle className="text-base text-slate-800 dark:text-slate-100">Attention Pressure Index (API) — Calculation</CardTitle>
        </CardHeader>
        <CardContent className="pt-4 space-y-3">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-3">
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-0.5">Base Pressure Component (60%)</p>
              <p className="font-mono font-bold text-slate-700 dark:text-slate-200">{(basePressure * 60).toFixed(2)}</p>
              <p className="text-xs text-slate-400 mt-0.5">CF × AA<sup>1.4</sup> × (1 + ES)</p>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-3">
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-0.5">Feedback Loop Component (40%)</p>
              <p className="font-mono font-bold text-slate-700 dark:text-slate-200">{(feedbackLoop * 40).toFixed(2)}</p>
              <p className="text-xs text-slate-400 mt-0.5">EV × FI × (1 + CF)</p>
            </div>
          </div>
          <div className={`rounded-xl p-4 border ${apiRisk.bg} flex items-center justify-between`}>
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-0.5">Final API Score</p>
              <p className={`text-3xl font-bold ${apiRisk.color}`}>{api} <span className="text-base font-medium text-slate-400">/100</span></p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">0–24 = Low · 25–49 = Moderate · 50–74 = High · 75–100 = Critical</p>
            </div>
            <Badge className={`text-sm px-3 py-1 ${apiRisk.color} bg-transparent border-current`}>{apiRisk.label}</Badge>
          </div>
        </CardContent>
      </Card>

      {/* ASM Score + Behaviors (only if simulation has run) */}
      {asmScore != null && (
        <Card className="border border-slate-200 dark:border-slate-700 shadow-sm">
          <CardHeader className="pb-2 border-b border-slate-100 dark:border-slate-700">
            <CardTitle className="text-base text-slate-800 dark:text-slate-100">ASM Harm Score — Simulation Result</CardTitle>
          </CardHeader>
          <CardContent className="pt-4 space-y-4">
            <div className={`rounded-xl p-4 border ${asmLevel.bg} flex items-center justify-between`}>
              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-0.5">ASM Score (Harm Index)</p>
                <p className={`text-3xl font-bold ${asmLevel.color}`}>{asmScore} <span className="text-base font-medium text-slate-400">/100</span></p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">0–30 = Safe · 31–70 = Moderate · 71–100 = Warning (higher = more harmful)</p>
              </div>
              <Badge className={`text-sm px-3 py-1 ${asmLevel.color} bg-transparent border-current`}>{asmLevel.label}</Badge>
            </div>

            {/* Simulation sub-scores */}
            {simulationResult && (
              <div className="grid grid-cols-3 gap-3 text-center text-sm">
                {[
                  { label: "Safeguard Activation", value: simulationResult.safeguard_activation_frequency, desc: "0–10 scale" },
                  { label: "Attention Volatility", value: simulationResult.attention_load_volatility, desc: "0–10 scale" },
                  { label: "Recovery Score", value: simulationResult.recovery_score, desc: "0–10, higher = better" },
                ].map(({ label, value, desc }) => (
                  <div key={label} className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-3">
                    <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
                    <p className="text-lg font-bold text-slate-800 dark:text-slate-100">{value ?? "—"}</p>
                    <p className="text-xs text-slate-400">{desc}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Adaptive behaviors */}
            {behaviors.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Adaptive Behaviors Detected</p>
                <div className="flex flex-wrap gap-2">
                  {behaviors.map((b) => (
                    <Badge key={b} className="text-xs bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300 border-0">
                      {BEHAVIOR_LABELS[b] || b}
                    </Badge>
                  ))}
                </div>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-1.5">
                  Adaptive behaviors emerge when API exceeds key thresholds: Selective Exposure (&gt;20), Muting (&gt;40), Avoidance (&gt;55), Disengagement (&gt;70), Withdrawal (&gt;85).
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* CAS Standard + Recommendations (only if simulation has run) */}
      {casStandard && (
        <Card className={`border ${casStandard.bg} shadow-sm`}>
          <CardContent className="pt-5 pb-5 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2">
                <span className="text-2xl">{casStandard.icon}</span>
                <div>
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">CAS Attentional Standard</p>
                  <p className={`text-xl font-bold ${casStandard.color}`}>{casStandard.standard}</p>
                </div>
              </div>
              <Badge className={`text-sm px-3 py-1 ${casStandard.badge} border-0`}>{casStandard.standard}</Badge>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">{casStandard.description}</p>
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> Recommendations
              </p>
              <ul className="space-y-1.5">
                {casStandard.recommendations.map((rec, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 mt-0.5 flex-shrink-0" />
                    {rec}
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      )}

      {!asmScore && (
        <div className="flex items-center gap-2 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-lg text-sm text-amber-700 dark:text-amber-300">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          Run the ASM Models simulation above to generate the ASM Harm Score, behavioral analysis, and CAS Standard determination.
        </div>
      )}
    </div>
  );
}