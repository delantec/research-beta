import React, { useState } from "react";
import { BookOpen, ChevronDown, ChevronUp } from "lucide-react";

export default function NarrativePanel({ title = "Assessor Guidance", children, defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="rounded-xl border border-amber-200 dark:border-amber-700/50 bg-amber-50 dark:bg-amber-900/10 overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-5 py-3 hover:bg-amber-100 dark:hover:bg-amber-900/20 transition-colors"
      >
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0" />
          <span className="text-sm font-semibold text-amber-800 dark:text-amber-300">{title}</span>
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-amber-500" /> : <ChevronDown className="w-4 h-4 text-amber-500" />}
      </button>
      {open && (
        <div className="px-5 pb-4 space-y-2 text-sm text-amber-900 dark:text-amber-200 leading-relaxed border-t border-amber-200 dark:border-amber-700/40 pt-3">
          {children}
        </div>
      )}
    </div>
  );
}