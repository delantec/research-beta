import React from "react";

const STATUS_STYLES = {
  "Draft": "bg-slate-700 text-slate-200 border-slate-600",
  "In Review": "bg-amber-900/40 text-amber-300 border-amber-700",
  "Ready for Publication": "bg-blue-900/40 text-blue-300 border-blue-700",
  "Published": "bg-emerald-900/40 text-emerald-300 border-emerald-700",
};

export default function PaperStatusBadge({ status }) {
  const cls = STATUS_STYLES[status] || STATUS_STYLES["Draft"];
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold border ${cls}`}>
      {status || "Draft"}
    </span>
  );
}