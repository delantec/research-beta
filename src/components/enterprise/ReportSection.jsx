import React from "react";

export default function ReportSection({ title, children, action }) {
  return (
    <section className="bg-slate-900/50 border border-slate-800 rounded-lg p-5">
      <div className="flex items-center justify-between gap-3 mb-3 pb-2 border-b border-slate-800">
        <h2 className="text-base font-semibold text-slate-100">{title}</h2>
        {action && <div className="flex-shrink-0">{action}</div>}
      </div>
      <div className="space-y-3 text-sm text-slate-300 leading-relaxed">{children}</div>
    </section>
  );
}