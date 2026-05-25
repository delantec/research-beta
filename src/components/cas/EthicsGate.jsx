import React from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ShieldCheck, AlertTriangle } from "lucide-react";
import { ETHICS_CHECKS } from "@/lib/casRules";

export default function EthicsGate({ checked, onChange }) {
  const allChecked = ETHICS_CHECKS.every((c) => checked[c.key]);

  const toggle = (key) => {
    onChange({ ...checked, [key]: !checked[key] });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <ShieldCheck className="w-5 h-5 text-indigo-600" />
        <h3 className="font-bold text-slate-800 dark:text-slate-100">Ethics Enforcement Gate</h3>
      </div>
      <p className="text-sm text-slate-500 dark:text-slate-400">
        All three attestations are mandatory before this assessment can be submitted for approval. These cannot be bypassed.
      </p>

      <div className="space-y-3">
        {ETHICS_CHECKS.map((check) => (
          <div
            key={check.key}
            className={`p-4 rounded-xl border transition-colors ${
              checked[check.key]
                ? "bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800"
                : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700"
            }`}
          >
            <div className="flex items-start gap-3">
              <Checkbox
                id={check.key}
                checked={!!checked[check.key]}
                onCheckedChange={() => toggle(check.key)}
                className="mt-0.5"
              />
              <div>
                <Label
                  htmlFor={check.key}
                  className={`font-semibold text-sm cursor-pointer ${
                    checked[check.key] ? "text-emerald-800 dark:text-emerald-300" : "text-slate-700 dark:text-slate-200"
                  }`}
                >
                  {check.label}
                </Label>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{check.description}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {!allChecked && (
        <div className="flex items-center gap-2 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl text-sm text-amber-700 dark:text-amber-300">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          All three ethics attestations must be completed before submission is allowed.
        </div>
      )}
    </div>
  );
}