import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Loader2 } from "lucide-react";

const DOMAIN_META = {
  AEA: {
    title: "Attention Extraction Assessment",
    formula: "AEA = (Notification Pressure + Infinite Scroll + Variable Rewards + Engagement Loops) / 4",
    accent: "amber",
    indicators: {
      NotificationPressure: { label: "Notification Pressure", desc: "Volume and urgency of push notifications designed to pull users back." },
      InfiniteScroll: { label: "Infinite Scroll", desc: "Bottomless feed mechanics that remove natural stopping cues." },
      VariableRewards: { label: "Variable Rewards", desc: "Unpredictable reward intervals that create compulsive checking." },
      EngagementLoops: { label: "Engagement Loops", desc: "Designed feedback loops that cycle users back into interactions." },
    },
  },
  AIS: {
    title: "Algorithmic Influence Scoring",
    formula: "AIS = (Personalization Depth + Algorithm Opacity + Recommendation Strength + Behavioral Prediction) / 4",
    accent: "violet",
    indicators: {
      PersonalizationDepth: { label: "Personalization Depth", desc: "How deeply content is tailored to the individual." },
      AlgorithmOpacity: { label: "Algorithm Opacity", desc: "How hidden the ranking logic is from the user." },
      RecommendationStrength: { label: "Recommendation Strength", desc: "Force with which content is pushed at the user." },
      BehavioralPrediction: { label: "Behavioral Prediction", desc: "Extent the system predicts and pre-empts user behavior." },
    },
  },
  SPI: {
    title: "Social Pressure Indicators",
    formula: "SPI = (Social Validation + Scarcity Mechanics + FOMO + Peer Influence) / 4",
    accent: "emerald",
    indicators: {
      SocialValidation: { label: "Social Validation", desc: "Reliance on likes, follows, and approval signals." },
      ScarcityMechanics: { label: "Scarcity Mechanics", desc: "Artificial limits and expiring content driving urgency." },
      FOMO: { label: "FOMO", desc: "Fear-of-missing-out cues that compel constant return." },
      PeerInfluence: { label: "Peer Influence", desc: "Pressure created by visible peer activity and comparison." },
    },
  },
};

function levelLabel(v) {
  if (v >= 100) return "Severe";
  if (v >= 80) return "High";
  if (v >= 60) return "Moderate";
  if (v >= 40) return "Low";
  if (v >= 20) return "Minimal";
  return "None";
}

function domainClass(s) {
  if (s < 20) return { label: "Minimal", band: "0–19", color: "text-emerald-600 dark:text-emerald-400" };
  if (s < 40) return { label: "Low", band: "20–39", color: "text-green-600 dark:text-green-400" };
  if (s < 60) return { label: "Moderate", band: "40–59", color: "text-amber-600 dark:text-amber-400" };
  if (s < 80) return { label: "Elevated", band: "60–79", color: "text-orange-600 dark:text-orange-400" };
  if (s < 90) return { label: "Severe", band: "80–89", color: "text-red-600 dark:text-red-400" };
  return { label: "Critical", band: "90–100", color: "text-red-600 dark:text-red-400" };
}

function whyText(total, cls) {
  const base = `A domain score of ${total.toFixed(2)} falls in the ${cls.band} band, classified as "${cls.label}". `;
  if (total >= 80) return base + "This indicates severe-to-critical attention risk driven by the high-intensity indicators above.";
  if (total >= 60) return base + "This indicates elevated attention risk; one or more indicators are rated High or above.";
  if (total >= 40) return base + "This indicates moderate attention risk from a mix of mid-range indicators.";
  if (total >= 20) return base + "This indicates low attention risk; indicators are mostly minimal with limited extraction pressure.";
  return base + "This indicates minimal attention risk; indicators show little to no extraction pressure.";
}

const ACCENT_BAR = {
  amber: "bg-amber-500",
  violet: "bg-violet-500",
  emerald: "bg-emerald-500",
};

function DomainBreakdown({ formType, total, indicators }) {
  const meta = DOMAIN_META[formType];
  if (!meta) return null;
  const keys = Object.keys(meta.indicators);
  const vals = keys.map((k) => {
    const n = Number(indicators?.[k]);
    return Number.isFinite(n) ? n : 0;
  });
  const sum = vals.reduce((a, b) => a + b, 0);
  const computed = typeof total === "number" ? total : sum / (keys.length || 1);
  const cls = domainClass(computed);

  return (
    <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 dark:bg-slate-800">
        <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{formType} — {meta.title}</p>
        <p className={`text-sm font-bold ${cls.color}`}>{computed.toFixed(2)} / 100 · {cls.label}</p>
      </div>
      <div className="p-4 space-y-3">
        {!indicators ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 italic">
            Indicator-level detail is not stored for this score. Re-save the {formType} form to capture the breakdown.
          </p>
        ) : (
          <>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">Indicator Contributions</p>
            <div className="space-y-2.5">
              {keys.map((k, i) => {
                const v = vals[i];
                return (
                  <div key={k} className="space-y-1">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-slate-700 dark:text-slate-200">{meta.indicators[k].label}</span>
                      <span className="text-xs font-bold text-slate-600 dark:text-slate-300 flex-shrink-0">{v} <span className="font-normal text-slate-400">({levelLabel(v)})</span></span>
                    </div>
                    <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-1.5">
                      <div className={`h-1.5 rounded-full ${ACCENT_BAR[meta.accent]}`} style={{ width: `${v}%` }} />
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{meta.indicators[k].desc}</p>
                  </div>
                );
              })}
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-lg space-y-1">
              <p className="text-xs font-mono text-slate-600 dark:text-slate-300">
                Calculation: ({vals.join(" + ")}) / {keys.length} = {(sum / (keys.length || 1)).toFixed(2)}
              </p>
              <p className="text-xs text-slate-400 dark:text-slate-500">{meta.formula}</p>
            </div>
          </>
        )}

        <div className="p-3 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 rounded-lg">
          <p className="text-xs font-bold text-indigo-700 dark:text-indigo-300 uppercase tracking-wide mb-1">Why this score</p>
          <p className="text-xs text-indigo-900 dark:text-indigo-200 leading-relaxed">{whyText(computed, cls)}</p>
        </div>
      </div>
    </div>
  );
}

/**
 * Detailed AEA / AIS / SPI breakdown.
 * Prefers indicators from the stored snapshot (rawScores[domain].indicators);
 * falls back to fetching live Score records when the snapshot predates indicator capture.
 */
export default function ScoringBreakdown({ assessmentId, rawScores }) {
  const [liveScores, setLiveScores] = useState(null);
  const [loading, setLoading] = useState(false);

  const hasStoredIndicators =
    rawScores?.aea?.indicators || rawScores?.ais?.indicators || rawScores?.spi?.indicators;

  useEffect(() => {
    if (hasStoredIndicators || !assessmentId) return;
    setLoading(true);
    base44.entities.Score.filter({ assessment_id: assessmentId })
      .then((recs) => {
        const map = {};
        recs.forEach((r) => {
          let ind = null;
          try { ind = r.scores ? JSON.parse(r.scores) : null; } catch (_) { ind = null; }
          map[r.form_type] = { total: r.total, indicators: ind };
        });
        setLiveScores(map);
      })
      .catch(() => setLiveScores({}))
      .finally(() => setLoading(false));
  }, [assessmentId, hasStoredIndicators]);

  const domains = ["AEA", "AIS", "SPI"].map((ft) => {
    const key = ft.toLowerCase();
    const stored = rawScores?.[key];
    const live = liveScores?.[ft];
    return {
      formType: ft,
      total: stored?.total ?? live?.total ?? null,
      indicators: stored?.indicators ?? live?.indicators ?? null,
      present: stored != null || live != null,
    };
  });

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 py-2">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading indicator breakdown…
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
        Each domain score is the average of four indicators, each rated 0–100 (0=None, 20=Minimal, 40=Low,
        60=Moderate, 80=High, 100=Severe). The breakdown below shows how every indicator contributed and why
        the domain landed in its classification band.
      </p>
      {domains.filter((d) => d.present).map((d) => (
        <DomainBreakdown key={d.formType} formType={d.formType} total={d.total} indicators={d.indicators} />
      ))}
    </div>
  );
}