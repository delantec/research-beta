import React from "react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { RISK_COLOR } from "@/lib/dsaRiskEngine";
import moment from "moment";

export default function DSASnapshotTimeline({ snapshots = [], onSelect }) {
  if (!snapshots.length) {
    return <p className="text-xs text-slate-500 italic">No snapshots yet. Run an assessment to begin tracking.</p>;
  }

  // Sort newest first
  const sorted = [...snapshots].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  return (
    <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
      {sorted.map((snap, i) => {
        const prev = sorted[i + 1];
        const delta = prev ? snap.total_risk_score - prev.total_risk_score : null;
        const { text, bg, border } = RISK_COLOR(snap.total_risk_score);

        return (
          <button
            key={snap.id}
            onClick={() => onSelect && onSelect(snap)}
            className={`w-full text-left p-3 rounded-lg border transition-colors hover:opacity-90 ${bg} ${border}`}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-slate-200">
                  {snap.snapshot_label || (snap.crawl_url ? `Web Crawl — ${snap.crawl_url}` : snap.platform)}
                </div>
                {snap.crawl_url && (
                  <div className="text-xs text-indigo-400 mt-0.5 truncate max-w-xs">{snap.crawl_url}</div>
                )}
                <div className="text-xs text-slate-400 mt-0.5">{moment(snap.timestamp).format("MMM D YYYY, HH:mm")}</div>
              </div>
              <div className="flex items-center gap-2">
                {delta !== null && (
                  <span className={`text-xs flex items-center gap-1 ${delta > 0 ? "text-red-400" : delta < 0 ? "text-emerald-400" : "text-slate-400"}`}>
                    {delta > 0 ? <TrendingUp className="w-3 h-3" /> : delta < 0 ? <TrendingDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
                    {delta > 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1)}
                  </span>
                )}
                <span className={`text-lg font-bold ${text}`}>{snap.total_risk_score}</span>
              </div>
            </div>
            <div className="text-xs text-slate-400 mt-1">{snap.risk_classification}</div>
          </button>
        );
      })}
    </div>
  );
}