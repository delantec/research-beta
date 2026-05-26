import React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import TargetTypeSelector from "./TargetTypeSelector";

export default function ASMRunForm({ formData, onChange, disabled }) {
  const set = (field, value) => onChange((prev) => ({ ...prev, [field]: value }));
  const setMulti = (updates) => onChange((prev) => ({ ...prev, ...updates }));

  return (
    <div className="space-y-4">
      {/* Assessment Link (optional) */}
      <div>
        <Label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5 block">
          Link Assessment (optional — to auto-load signals)
        </Label>
        <Input
          value={formData.assessment_id || ""}
          onChange={(e) => set("assessment_id", e.target.value)}
          placeholder="Assessment ID (auto-loads signals on START)"
          disabled={disabled}
          className="bg-slate-800/60 border-slate-600 text-slate-200 placeholder:text-slate-500"
        />
      </div>

      {/* Run ID */}
      <div>
        <Label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5 block">
          Run Identifier
        </Label>
        <Input
          value={formData.run_identifier || ""}
          onChange={(e) => set("run_identifier", e.target.value)}
          placeholder="Auto-generated if left blank"
          disabled={disabled}
          className="bg-slate-800/60 border-slate-600 text-slate-200 placeholder:text-slate-500"
        />
      </div>

      {/* Target Identifier */}
      <div>
        <Label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5 block">
          Target Identifier *
        </Label>
        <Input
          value={formData.target_identifier || ""}
          onChange={(e) => set("target_identifier", e.target.value)}
          placeholder="e.g. X (Twitter), CNN.com, ACME Corp"
          disabled={disabled}
          className="bg-slate-800/60 border-slate-600 text-slate-200 placeholder:text-slate-500"
        />
      </div>

      {/* Target Category + Type */}
      <TargetTypeSelector
        category={formData.target_category || ""}
        targetType={formData.target_type || ""}
        onCategoryChange={(v) => setMulti({ target_category: v, target_type: "" })}
        onTypeChange={(v) => set("target_type", v)}
        disabled={disabled}
      />

      {/* Analysis Scope */}
      <div>
        <Label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5 block">
          Analysis Scope *
        </Label>
        <Textarea
          value={formData.analysis_scope || ""}
          onChange={(e) => set("analysis_scope", e.target.value)}
          placeholder="Define the observation boundary (e.g. public timeline, top trending topics, homepage content)"
          disabled={disabled}
          className="bg-slate-800/60 border-slate-600 text-slate-200 placeholder:text-slate-500 min-h-[70px]"
        />
      </div>

      {/* Time Window + Signal Resolution */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <Label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5 block">
            Time Window *
          </Label>
          <Select value={formData.time_window || ""} onValueChange={(v) => set("time_window", v)} disabled={disabled}>
            <SelectTrigger className="bg-slate-800/60 border-slate-600 text-slate-200">
              <SelectValue placeholder="Select..." />
            </SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-700">
              <SelectItem value="fixed" className="text-slate-200 focus:bg-slate-700">Fixed</SelectItem>
              <SelectItem value="rolling" className="text-slate-200 focus:bg-slate-700">Rolling</SelectItem>
              <SelectItem value="scorer_terminated" className="text-slate-200 focus:bg-slate-700">Scorer-Terminated</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5 block">
            Signal Resolution *
          </Label>
          <Select value={formData.signal_resolution || ""} onValueChange={(v) => set("signal_resolution", v)} disabled={disabled}>
            <SelectTrigger className="bg-slate-800/60 border-slate-600 text-slate-200">
              <SelectValue placeholder="Select..." />
            </SelectTrigger>
            <SelectContent className="bg-slate-800 border-slate-700">
              <SelectItem value="low" className="text-slate-200 focus:bg-slate-700">Low</SelectItem>
              <SelectItem value="medium" className="text-slate-200 focus:bg-slate-700">Medium</SelectItem>
              <SelectItem value="high" className="text-slate-200 focus:bg-slate-700">High</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Optional sensitivity params */}
      <div>
        <Label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5 block">
          Sensitivity Parameters (optional)
        </Label>
        <Textarea
          value={formData.sensitivity_parameters || ""}
          onChange={(e) => set("sensitivity_parameters", e.target.value)}
          placeholder="e.g. amplification_threshold=7, volatility_weight=1.5"
          disabled={disabled}
          className="bg-slate-800/60 border-slate-600 text-slate-200 placeholder:text-slate-500 min-h-[60px]"
        />
      </div>
    </div>
  );
}