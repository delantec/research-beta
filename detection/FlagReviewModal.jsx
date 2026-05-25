import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { base44 } from "@/api/base44Client";
import FlagRiskBadge from "./FlagRiskBadge";

const FLAG_TYPE_LABELS = {
  velocity_burst: "Velocity Burst",
  temporal_regularity: "Temporal Regularity",
  repetition_pattern: "Repetition Pattern",
  cross_entity_similarity: "Cross-Entity Similarity",
  input_entropy: "Input Entropy",
  decision_consistency: "Decision Consistency",
  policy_violation: "Policy Violation",
  disallowed_automation: "Disallowed Automation",
};

export default function FlagReviewModal({ flag, onClose, onUpdated }) {
  const [action, setAction] = useState("confirmed");
  const [assessorEmail, setAssessorEmail] = useState("");
  const [saving, setSaving] = useState(false);

  if (!flag) return null;

  const reasonCodes = (() => { try { return JSON.parse(flag.reason_codes || "[]"); } catch { return []; } })();

  const handleSubmit = async () => {
    if (!assessorEmail.trim()) {
      alert("Please enter your email address to proceed.");
      return;
    }
    setSaving(true);
    try {
      await base44.functions.invoke("reviewAlgorithmFlag", {
        flagId: flag.id,
        action,
        comment: assessorEmail,
        override_reason: action === "dismissed" ? `Dismissed by ${assessorEmail}` : undefined,
      });
      onUpdated();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Flag Decision
            <FlagRiskBadge tier={flag.risk_tier} />
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 text-sm">
          {/* What happened */}
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Flag</p>
            <p className="font-semibold text-slate-900 dark:text-slate-100">{FLAG_TYPE_LABELS[flag.flag_type] || flag.flag_type}</p>
            <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">
              Risk Score: {flag.risk_score} · Confidence: {flag.confidence}%
            </p>
          </div>

          {/* Why flagged */}
          {reasonCodes.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Details</p>
              <ul className="space-y-1">
                {reasonCodes.slice(0, 4).map((r, i) => (
                  <li key={i} className="text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 rounded px-2 py-1 text-xs">{r}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Action choice */}
          <div>
            <Label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Decision</Label>
            <div className="flex gap-2 mt-2">
              <button
                onClick={() => setAction("confirmed")}
                className={`flex-1 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                  action === "confirmed"
                    ? "bg-red-600 text-white border-red-600"
                    : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-red-400"
                }`}
              >
                ✓ Confirm Flag
              </button>
              <button
                onClick={() => setAction("dismissed")}
                className={`flex-1 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                  action === "dismissed"
                    ? "bg-slate-600 text-white border-slate-600"
                    : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400"
                }`}
              >
                ✕ Dismiss
              </button>
            </div>
          </div>

          {/* Assessor email — required for both actions */}
          <div>
            <Label htmlFor="assessor-email" className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Your Email Address <span className="text-red-500">*</span>
            </Label>
            <Input
              id="assessor-email"
              type="email"
              value={assessorEmail}
              onChange={(e) => setAssessorEmail(e.target.value)}
              placeholder="assessor@organization.com"
              className="mt-1"
            />
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
              {action === "confirmed"
                ? "Your email will be logged as the confirming assessor."
                : "Your email will be logged as having dismissed this flag."}
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button
            onClick={handleSubmit}
            disabled={saving || !assessorEmail.trim()}
            className={action === "confirmed" ? "bg-red-600 hover:bg-red-700" : ""}
          >
            {saving ? "Saving…" : action === "confirmed" ? "Confirm Flag" : "Dismiss Flag"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}