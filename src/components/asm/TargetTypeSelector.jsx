import React from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
        <Select
          value={category || ""}
          onValueChange={(v) => { onCategoryChange(v); onTypeChange(""); }}
          disabled={disabled}
        >
          <SelectTrigger className="bg-slate-800/60 border-slate-600 text-slate-200">
            <SelectValue placeholder="Select target category..." />
          </SelectTrigger>
          <SelectContent className="bg-slate-800 border-slate-700 z-[9999]" position="popper" sideOffset={4}>
            {Object.entries(TARGET_CATEGORIES).map(([key, val]) => (
              <SelectItem key={key} value={key} className="text-slate-200 focus:bg-slate-700">
                {val.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {category && (
        <div>
          <Label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5 block">
            Target Type *
          </Label>
          <Select key={category} value={targetType || ""} onValueChange={onTypeChange} disabled={disabled}>
            <SelectTrigger className="bg-slate-800/60 border-slate-600 text-slate-200">
              <SelectValue placeholder="Select target type..." />
            </SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-700 z-[9999]" position="popper" sideOffset={4}>
              {types.map((t) => (
                <SelectItem key={t} value={t} className="text-slate-200 focus:bg-slate-700">
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </div>
  );
}