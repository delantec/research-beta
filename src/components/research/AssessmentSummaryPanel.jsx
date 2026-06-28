import React from "react";

export default function AssessmentSummaryPanel({ assessment }) {
  if (!assessment) return null;

  const rows = [
    ["Organization", assessment.organization_name],
    ["System / Product", assessment.system_product_name],
    ["System Type", assessment.system_type],
    ["Primary URL", assessment.primary_url],
    ["Assessment Type", assessment.assessment_type],
    ["Status", assessment.status?.replace(/_/g, " ").toUpperCase()],
    ["Date Completed", assessment.intake_completed_at ? new Date(assessment.intake_completed_at).toLocaleDateString() : "—"],
  ];

  return (
    <div className="bg-[#1a365d] rounded-xl border border-[#b89450]/30 overflow-hidden">
      {/* Header */}
      <div className="bg-[#1a365d] px-5 py-3 border-b border-[#b89450]/40">
        <h3 className="text-sm font-bold text-white tracking-wide">Assessment Summary</h3>
        <p className="text-xs text-[#b89450] mt-0.5">
          {assessment.organization_name} — {assessment.system_product_name}
        </p>
      </div>

      {/* Metadata table */}
      <div className="divide-y divide-[#b89450]/20">
        {rows.map(([label, value]) => value ? (
          <div key={label} className="flex items-start text-xs">
            <div className="w-36 flex-shrink-0 px-4 py-2.5 bg-[#b89450]/10 font-semibold text-[#b89450]">
              {label}
            </div>
            <div className="flex-1 px-4 py-2.5 text-slate-200">{value}</div>
          </div>
        ) : null)}
      </div>

      {/* Scope */}
      {assessment.scope_description && (
        <div className="px-5 py-3 border-t border-[#b89450]/20">
          <p className="text-xs font-semibold text-[#b89450] mb-1">Scope Description</p>
          <p className="text-xs text-slate-300 leading-relaxed line-clamp-4">{assessment.scope_description}</p>
        </div>
      )}

      {/* Citation */}
      {assessment.citation && (
        <div className="px-5 py-3 border-t border-[#b89450]/20">
          <p className="text-xs italic text-slate-400 leading-relaxed">
            Citation: {assessment.citation}
          </p>
        </div>
      )}
    </div>
  );
}