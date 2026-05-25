import React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Eye, Trash2 } from "lucide-react";

const STATUS_STYLES = {
  IDLE: "bg-slate-600/40 text-slate-300",
  ACTIVE: "bg-emerald-500/20 text-emerald-300",
  PAUSED: "bg-yellow-500/20 text-yellow-300",
  TERMINATED: "bg-red-500/20 text-red-300",
};

const REPORT_STYLES = {
  not_generated: "bg-slate-600/30 text-slate-400",
  review_pending: "bg-yellow-500/20 text-yellow-300",
  validated: "bg-indigo-500/20 text-indigo-300",
  rejected: "bg-red-500/20 text-red-300",
  complete: "bg-emerald-500/20 text-emerald-300",
};

export default function ASMRunHistory({ runs, selectedRunId, onSelect, onDelete }) {
  if (!runs || runs.length === 0) {
    return (
      <div className="text-center text-slate-500 text-sm py-8 italic">
        No observation runs yet. Create one to get started.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {runs.map((run) => (
        <div
          key={run.id}
          onClick={() => onSelect(run)}
          className={`rounded-xl p-3 border cursor-pointer transition-all duration-150 ${
            selectedRunId === run.id
              ? "border-indigo-500/60 bg-indigo-50 dark:bg-indigo-900/20"
              : "border-slate-200 dark:border-slate-700/50 bg-white dark:bg-slate-800/30 hover:bg-slate-50 dark:hover:bg-slate-800/60"
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-200 truncate">{run.target_identifier}</span>
                <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${STATUS_STYLES[run.status]}`}>
                  {run.status}
                </span>
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-500 mt-0.5 truncate">{run.target_type}</div>
              <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                <span className="text-[10px] text-slate-600 dark:text-slate-500 font-mono">{run.run_identifier}</span>
                {run.report_status && run.report_status !== "not_generated" && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${REPORT_STYLES[run.report_status]}`}>
                    {run.report_status.replace("_", " ")}
                  </span>
                )}
                {run.final_asm_score !== undefined && run.final_asm_score !== null && (
                  <span className="text-[10px] text-indigo-400 font-bold">
                    ASM: {run.final_asm_score.toFixed(1)}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1 flex-shrink-0">
              <Button size="icon" variant="ghost" className="text-slate-400 hover:text-indigo-400 h-7 w-7">
                <Eye className="w-3.5 h-3.5" />
              </Button>
              {onDelete && (
                <Button
                  size="icon"
                  variant="ghost"
                  className="text-slate-500 hover:text-red-400 h-7 w-7"
                  onClick={(e) => { e.stopPropagation(); onDelete(run); }}
                  title="Delete run"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}