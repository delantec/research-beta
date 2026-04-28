import React from "react";
import { Label } from "@/components/ui/label";

const TARGET_CATEGORIES = {
  A: {
    label: "Category A — Social Media & Communication Platforms",
    types: [
      "Social Media App / Platform",
      "Messaging or Community Platform",
      "Forum or Discussion Platform",
      "Content Sharing Platform",
      "Live-Streaming or Real-Time Interaction Platform",
    ],
  },
  B: {
    label: "Category B — Websites & Digital Properties",
    types: [
      "Public Website",
      "News or Media Website",
      "Educational or Academic Website",
      "E-commerce Website",
      "Corporate or Institutional Website",
      "Advocacy or Nonprofit Website",
      "Search or Aggregation Website",
    ],
  },
  C: {
    label: "Category C — Organizations & Institutions",
    types: [
      "Corporation or Company",
      "Government Agency or Public Institution",
      "Educational Institution",
      "Nonprofit Organization or NGO",
      "Healthcare Organization",
      "Financial or Economic Institution",
      "Religious or Cultural Organization",
    ],
  },
  D: {
    label: "Category D — Internal Digital Systems",
    types: [
      "Internal Organizational Platform or Portal",
      "Enterprise Communication System",
      "Learning Management System (LMS)",
      "Customer Engagement System",
      "Information or Knowledge Management System",
    ],
  },
  E: {
    label: "Category E — Hybrid or Multi-Platform Systems",
    types: [
      "App + Website Ecosystem",
      "Platform + Organization System",
      "Cross-Platform Digital Environment",
      "Federated or Decentralized System",
    ],
  },
};

export default function TargetTypeSelector({ category, targetType, onCategoryChange, onTypeChange, disabled }) {
  const types = category ? TARGET_CATEGORIES[category]?.types || [] : [];

  return (
    <div className="space-y-3">
      <div>
        <Label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5 block">
          Target Category *
        </Label>
        <select
          value={category || ""}
          onChange={(e) => { onCategoryChange(e.target.value); onTypeChange(""); }}
          disabled={disabled}
          className="w-full bg-slate-800 border border-slate-600 text-slate-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <option value="" disabled>Select target category...</option>
          {Object.entries(TARGET_CATEGORIES).map(([key, val]) => (
            <option key={key} value={key}>{val.label}</option>
          ))}
        </select>
      </div>

      {category && (
        <div>
          <Label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5 block">
            Target Type *
          </Label>
          <select
            key={category}
            value={targetType || ""}
            onChange={(e) => onTypeChange(e.target.value)}
            disabled={disabled}
            className="w-full bg-slate-800 border border-slate-600 text-slate-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <option value="" disabled>Select target type...</option>
            {types.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}