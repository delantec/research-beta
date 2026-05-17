import React, { useState } from "react";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { calculateAPI, API_RISK_LEVEL } from "@/lib/casASM";
import SIAPanelFindings from "@/components/sia/SIAPanelFindings";
import { getContentFrequencyColor, getAPIColor } from "@/lib/colorUtils";

const PLATFORM_ICONS = {
  X: "𝕏",
  Instagram: "📸",
  TikTok: "🎵",
  Reddit: "🤖",
  YouTube: "▶️",
  Facebook: "👥",
  Threads: "🧵",
  Bluesky: "🦋",
  Twitch: "📺",
};

export default function PlatformPressureCard({ platform, values, onChange, onSIAChange, asmScore, asmBehaviors, crawlerMetrics }) {
  const [siaFindings, setSIAFindings] = useState(null);
  const api = calculateAPI(values);
  const risk = API_RISK_LEVEL(api);

  const handleSIAChange = (findings) => {
    setSIAFindings(findings);
    onSIAChange?.({ platform, findings });
  };

  const handleChange = (field, val) => onChange({ ...values, [field]: val[0] ?? val });

  return (
    <div className={`rounded-xl border p-4 ${risk.bg} transition-all duration-300`}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="text-xl">{PLATFORM_ICONS[platform]}</span>
          <span className="font-bold text-slate-800 dark:text-slate-100">{platform}</span>
        </div>
        <div className="text-right">
          <div className={`text-2xl font-bold ${risk.color}`}>{api}</div>
          <Badge className={`text-xs ${risk.color} bg-transparent border-current`}>{risk.label}</Badge>
        </div>
      </div>

      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1 uppercase tracking-wider">
        Attention Pressure Index (API)
      </div>

      <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2 mb-4">
        <div
          className={`h-2 rounded-full transition-all duration-500 ${getAPIColor(api).bar}`}
          style={{ width: `${api}%` }}
        />
      </div>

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
              onValueChange={() => {}}
              disabled
              className="w-full opacity-70 pointer-events-none"
            />
            </div>
            );
            })}
            </div>

      <SIAPanelFindings
        platform={platform}
        apiScore={api}
        asmScore={asmScore}
        behaviors={asmBehaviors ?? []}
        crawlerMetrics={crawlerMetrics ?? {}}
        onChange={handleSIAChange}
      />
    </div>
  );
}