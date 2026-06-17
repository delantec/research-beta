import React from "react";
import { Badge } from "@/components/ui/badge";
import { Trophy, AlertTriangle, ShieldAlert, CheckCircle2 } from "lucide-react";

const CONF_COLORS = {
  High: "bg-emerald-900/40 text-emerald-300 border-emerald-700",
  Medium: "bg-amber-900/40 text-amber-300 border-amber-700",
  Low: "bg-red-900/40 text-red-300 border-red-700",
};

function fmtUSD(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return "—";
  return v.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

function Section({ title, children }) {
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-wide text-purple-300 mb-1.5">{title}</p>
      <div className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">{children}</div>
    </div>
  );
}

/**
 * Read-only renderer for an EconomicImpactComparison record.
 * Shows the side-by-side numeric grid + the LLM comparison analysis.
 */
export default function EconomicImpactComparisonView({ platforms, analysis }) {
  if (!analysis) return null;
  const cats = analysis.category_winners || {};
  const winnerName = (typeof analysis.overall_winner === "string"
    ? analysis.overall_winner.split(".")[0].split(",")[0]
    : "").trim();

  return (
    <div className="space-y-6">
      {/* Side-by-side numeric grid */}
      <div className="overflow-x-auto rounded-lg border border-slate-800">
        <table className="w-full text-sm">
          <thead className="bg-slate-900/70 text-[11px] uppercase tracking-wide text-slate-400">
            <tr>
              <th className="text-left py-2 px-3">Metric</th>
              {platforms.map((p, i) => {
                const isWinner = winnerName && p.organization_name?.toLowerCase().includes(winnerName.toLowerCase());
                return (
                  <th key={i} className="text-left py-2 px-3">
                    <div className="flex items-center gap-1">
                      {isWinner && <Trophy className="w-3 h-3 text-amber-400" />}
                      <span className="text-slate-200">{p.organization_name}</span>
                    </div>
                    <span className="block text-[10px] font-normal text-slate-500 normal-case">
                      {p.system_product_name}
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="text-slate-200">
            <Row label="AEA (higher = better)" values={platforms.map((p) => p.scores?.aeaScore)} bestIs="high" />
            <Row label="AIS (lower = better)" values={platforms.map((p) => p.scores?.aisScore)} bestIs="low" />
            <Row label="SPI (lower = better)" values={platforms.map((p) => p.scores?.spiScore)} bestIs="low" />
            <Row
              label="Daily Loss"
              values={platforms.map((p) => p.impact_snapshot?.daily)}
              format={fmtUSD}
              bestIs="low"
            />
            <Row
              label="Monthly Loss"
              values={platforms.map((p) => p.impact_snapshot?.monthly)}
              format={fmtUSD}
              bestIs="low"
            />
            <Row
              label="Annual Loss"
              values={platforms.map((p) => p.impact_snapshot?.annual)}
              format={fmtUSD}
              bestIs="low"
              emphasize
            />
            <Row
              label="Effective Bounce Rate"
              values={platforms.map((p) =>
                p.impact_snapshot?.effectiveBounceRate != null
                  ? `${Number(p.impact_snapshot.effectiveBounceRate).toFixed(2)}%`
                  : null,
              )}
              bestIs="low"
              rawValues={platforms.map((p) => p.impact_snapshot?.effectiveBounceRate)}
            />
            <Row
              label="Dominant Loss Vector"
              values={platforms.map((p) => p.impact_snapshot?.dominant_loss)}
            />
            <Row
              label="Confidence"
              values={platforms.map((p) => p.analysis_summary?.confidence_level)}
            />
          </tbody>
        </table>
      </div>

      {/* Winner banner */}
      {analysis.overall_winner && (
        <div className="flex items-start gap-3 p-4 rounded-lg bg-gradient-to-r from-amber-900/30 to-amber-950/20 border border-amber-700/50">
          <Trophy className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-amber-300 mb-1">
              Overall Winner
            </p>
            <p className="text-sm text-amber-100 leading-relaxed">{analysis.overall_winner}</p>
          </div>
        </div>
      )}

      {analysis.overall_loser && (
        <div className="flex items-start gap-3 p-4 rounded-lg bg-red-950/30 border border-red-800/50">
          <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-red-300 mb-1">
              Overall Worst Performer
            </p>
            <p className="text-sm text-red-100 leading-relaxed">{analysis.overall_loser}</p>
          </div>
        </div>
      )}

      {/* Ranking */}
      {Array.isArray(analysis.ranked_platforms) && analysis.ranked_platforms.length > 0 && (
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wide text-purple-300 mb-2">Ranking</p>
          <div className="space-y-2">
            {analysis.ranked_platforms.map((r, i) => (
              <div key={i} className="p-3 rounded-lg bg-slate-900 border border-slate-700 flex items-start gap-3">
                <span className="flex-shrink-0 w-7 h-7 rounded-full bg-purple-600 text-white text-xs font-bold flex items-center justify-center">
                  #{r.rank}
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-100">{r.name}</p>
                  <p className="text-xs text-slate-400">{r.rationale}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Category winners */}
      {Object.keys(cats).length > 0 && (
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wide text-purple-300 mb-2">
            Category Winners
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {Object.entries(cats).map(([k, v]) => (
              <div key={k} className="p-3 rounded-lg bg-slate-900 border border-slate-700">
                <p className="text-[10px] uppercase tracking-wide text-slate-500 mb-1">
                  {k.replaceAll("_", " ")}
                </p>
                {typeof v === "object" && v ? (
                  <>
                    <p className="text-sm font-semibold text-slate-100">{v.platform}</p>
                    {v.value && <p className="text-xs text-emerald-300 tabular-nums">{v.value}</p>}
                    {v.delta_vs_worst && (
                      <p className="text-[11px] text-slate-400">Δ vs worst: {v.delta_vs_worst}</p>
                    )}
                    {v.interpretation && (
                      <p className="text-[11px] text-slate-400 mt-1">{v.interpretation}</p>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-slate-200">{String(v)}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {analysis.executive_comparison && (
        <Section title="Executive Comparison">{analysis.executive_comparison}</Section>
      )}
      {analysis.score_comparison_narrative && (
        <Section title="Score Comparison (AEA × AIS × SPI)">{analysis.score_comparison_narrative}</Section>
      )}
      {analysis.loss_vector_comparison && (
        <Section title="Loss Vector Comparison">{analysis.loss_vector_comparison}</Section>
      )}

      {/* Key deltas */}
      {Array.isArray(analysis.key_deltas) && analysis.key_deltas.length > 0 && (
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wide text-purple-300 mb-2">
            Key Deltas
          </p>
          <div className="space-y-2">
            {analysis.key_deltas.map((d, i) => (
              <div key={i} className="p-3 rounded-lg bg-slate-900 border border-slate-700">
                <p className="text-sm font-semibold text-slate-100 mb-1">{d.metric}</p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
                  <div>
                    <span className="text-emerald-400">Best:</span>{" "}
                    <span className="text-slate-200">{d.best}</span>
                  </div>
                  <div>
                    <span className="text-red-400">Worst:</span>{" "}
                    <span className="text-slate-200">{d.worst}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Gap:</span>{" "}
                    <span className="text-slate-200 font-semibold">{d.gap}</span>
                  </div>
                </div>
                {d.interpretation && (
                  <p className="text-xs text-slate-400 mt-1.5">{d.interpretation}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Per-platform takeaways */}
      {Array.isArray(analysis.per_platform_takeaways) && analysis.per_platform_takeaways.length > 0 && (
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wide text-purple-300 mb-2">
            Per-Platform Takeaways
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {analysis.per_platform_takeaways.map((t, i) => (
              <div key={i} className="p-3 rounded-lg bg-slate-900 border border-slate-700 space-y-1.5">
                <p className="text-sm font-semibold text-slate-100">{t.platform}</p>
                <p className="text-xs">
                  <span className="text-emerald-400 font-semibold">Doing well:</span>{" "}
                  <span className="text-slate-300">{t.doing_well}</span>
                </p>
                <p className="text-xs">
                  <span className="text-red-400 font-semibold">Needs work:</span>{" "}
                  <span className="text-slate-300">{t.needs_work}</span>
                </p>
                {t.top_action && (
                  <p className="text-xs">
                    <span className="text-indigo-400 font-semibold">Top action:</span>{" "}
                    <span className="text-slate-300">{t.top_action}</span>
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {analysis.regulatory_comparison && (
        <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-900/20 border border-amber-800">
          <ShieldAlert className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-amber-300 mb-0.5">
              Regulatory Exposure Comparison
            </p>
            <p className="text-xs text-amber-200 leading-relaxed">{analysis.regulatory_comparison}</p>
          </div>
        </div>
      )}

      {/* Consistency check */}
      {analysis.consistency_and_accuracy_check && (
        <div className="p-4 rounded-lg bg-slate-900 border border-slate-700">
          <div className="flex items-center gap-2 mb-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-300">
              Consistency &amp; Accuracy Check
            </p>
            {analysis.consistency_and_accuracy_check.overall_rating && (
              <Badge
                className={`${
                  CONF_COLORS[analysis.consistency_and_accuracy_check.overall_rating] ||
                  "bg-slate-800 text-slate-300 border-slate-700"
                } border text-[10px]`}
              >
                {analysis.consistency_and_accuracy_check.overall_rating}
              </Badge>
            )}
          </div>
          {analysis.consistency_and_accuracy_check.rationale && (
            <p className="text-sm text-slate-300 leading-relaxed">
              {analysis.consistency_and_accuracy_check.rationale}
            </p>
          )}
          {Array.isArray(analysis.consistency_and_accuracy_check.flagged_inconsistencies) &&
            analysis.consistency_and_accuracy_check.flagged_inconsistencies.length > 0 && (
              <ul className="mt-2 list-disc list-inside text-xs text-amber-300 space-y-1">
                {analysis.consistency_and_accuracy_check.flagged_inconsistencies.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            )}
        </div>
      )}

      {/* Overall confidence */}
      {analysis.overall_confidence && (
        <div className="flex items-start gap-2 flex-wrap">
          <Badge
            className={`${
              CONF_COLORS[analysis.overall_confidence] || "bg-slate-800 text-slate-300 border-slate-700"
            } border text-[10px]`}
          >
            {analysis.overall_confidence} Confidence
          </Badge>
          {analysis.overall_confidence_rationale && (
            <span className="text-xs text-slate-400 flex-1">
              {analysis.overall_confidence_rationale}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function Row({ label, values, format, bestIs, emphasize, rawValues }) {
  // Determine best/worst index when applicable
  const numericForCompare = (rawValues || values).map((v) => {
    if (v == null) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  });
  const hasComparable = bestIs && numericForCompare.some((n) => n !== null);
  let bestIdx = -1;
  let worstIdx = -1;
  if (hasComparable) {
    const valid = numericForCompare
      .map((n, i) => ({ n, i }))
      .filter((x) => x.n !== null);
    if (valid.length > 1) {
      const sorted = [...valid].sort((a, b) => (bestIs === "high" ? b.n - a.n : a.n - b.n));
      bestIdx = sorted[0].i;
      worstIdx = sorted[sorted.length - 1].i;
    }
  }

  return (
    <tr className="border-t border-slate-800">
      <td className="py-2 px-3 text-xs text-slate-400">{label}</td>
      {values.map((v, i) => {
        const display = v == null ? "—" : format ? format(v) : String(v);
        let cls = "text-slate-200";
        if (i === bestIdx) cls = "text-emerald-300 font-semibold";
        else if (i === worstIdx) cls = "text-red-300 font-semibold";
        return (
          <td key={i} className={`py-2 px-3 tabular-nums ${cls} ${emphasize ? "text-base" : ""}`}>
            {display}
          </td>
        );
      })}
    </tr>
  );
}