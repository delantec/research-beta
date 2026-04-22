import React from "react";
import { AlertTriangle } from "lucide-react";

export default function PIIWarning() {
  return (
    <div className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-300 rounded-xl">
      <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5 flex-shrink-0" />
      <div>
        <p className="text-sm font-bold text-amber-800">PII Upload Prohibited</p>
        <p className="text-xs text-amber-700 mt-0.5">
          Do not upload individual-level data or any Personally Identifiable Information (PII).
          Only upload system-level documentation, policy documents, design files, and governance artefacts.
          Uploads containing PII violate the CAS Data Governance Policy.
        </p>
      </div>
    </div>
  );
}