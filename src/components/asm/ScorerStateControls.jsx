import React from "react";
import { Button } from "@/components/ui/button";
import { Play, Pause, Square, Loader2 } from "lucide-react";

const STATE_COLORS = {
  IDLE: "bg-slate-700 text-slate-300",
  ACTIVE: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40",
  PAUSED: "bg-yellow-500/20 text-yellow-300 border border-yellow-500/40",
  TERMINATED: "bg-red-500/20 text-red-300 border border-red-500/40",
};

export default function ScorerStateControls({ status, onStart, onPause, onTerminate, loading, canStart }) {
  return (
    <div className="flex flex-col gap-4">
      {/* State indicator */}
      <div className="flex items-center gap-3">
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Run State:</span>
        <span className={`px-3 py-1 rounded-full text-xs font-bold ${STATE_COLORS[status] || STATE_COLORS.IDLE}`}>
          {status || "IDLE"}
        </span>
      </div>

      {/* Control buttons */}
      <div className="flex flex-wrap gap-3">
        {/* START */}
        <Button
          onClick={onStart}
          disabled={loading || !canStart || status === "ACTIVE" || status === "TERMINATED"}
          className="bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40"
        >
          {loading && status !== "ACTIVE" ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Play className="w-4 h-4" />
          )}
          {status === "PAUSED" ? "RESUME" : "START"}
        </Button>

        {/* PAUSE */}
        <Button
          onClick={onPause}
          disabled={loading || status !== "ACTIVE"}
          variant="outline"
          className="border-yellow-500/50 text-yellow-400 hover:bg-yellow-500/10 disabled:opacity-40"
        >
          <Pause className="w-4 h-4" />
          PAUSE
        </Button>

        {/* TERMINATE */}
        <Button
          onClick={onTerminate}
          disabled={loading || (status !== "ACTIVE" && status !== "PAUSED")}
          variant="outline"
          className="border-red-500/50 text-red-400 hover:bg-red-500/10 disabled:opacity-40"
        >
          <Square className="w-4 h-4" />
          TERMINATE
        </Button>
      </div>

      {!canStart && status === "IDLE" && (
        <p className="text-xs text-yellow-500/80 italic">
          ⚠ Complete all required fields before issuing START.
        </p>
      )}
    </div>
  );
}