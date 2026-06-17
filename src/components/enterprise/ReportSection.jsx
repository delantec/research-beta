import React from "react";

export default function ReportSection({ title, children }) {
  return (
    <section className="bg-slate-900/50 border border-slate-800 rounded-lg p-5">
      <h2 className="text-base font-semibold text-slate-100 mb-3 pb-2 border-b border-slate-800">
        {title}
      </h2>
      <div className="space-y-3 text-sm text-slate-300 leading-relaxed">{children}</div>
    </section>
  );
}