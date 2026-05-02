import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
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
  const [action, setAction] = useState("under_review");
  const [comment, setComment] = useState("");
  const [overrideReason, setOverrideReason] = useState("");
  const [saving, setSaving] = useState(false);

  if (!flag) return null;

  const reasonCodes = (() => { try { return JSON.parse(flag.reason_codes || "[]"); } catch { return []; } })();
  const signals = (() => { try { return JSON.parse(flag.signals || "[]"); } catch { return []; } })();

  const handleSubmit = async () => {
    if (action === "dismissed" && !overrideReason.trim()) {
      alert("An override reason is required when dismissing a flag.");
      return;
    }
    setSaving(true);
    try {
      await base44.functions.invoke("reviewAlgorithmFlag", {
        flagId: flag.id,
        action,
        comment,
        override_reason: overrideReason || undefined,
      });
      onUpdated();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Flag Review
            <FlagRiskBadge tier={flag.risk_tier} />
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 text-sm">
          {/* What happened */}
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">What happened?</p>
            <p className="font-semibold text-slate-900 dark:text-slate-100">{FLAG_TYPE_LABELS[flag.flag_type] || flag.flag_type}</p>
            <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">Actor: {flag.actor_email} · Role: {flag.actor_role || "—"}</p>
          </div>

          {/* Why flagged */}
          <div>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Why it was flagged</p>
            <ul className="space-y-1">
              {reasonCodes.map((r, i) => (
                <li key={i} className="text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 rounded px-2 py-1 text-xs">{r}</li>
              ))}
            </ul>
          </div>

          {/* Contributing signals */}
          {signals.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Contributing Signals</p>
              <pre className="text-xs bg-slate-50 dark:bg-slate-800 rounded p-2 overflow-x-auto text-slate-700 dark:text-slate-300">
                {JSON.stringify(signals, null, 2)}
              </pre>
            </div>
          )}

          {/* Confidence & trend */}
          <div className="flex gap-6">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Confidence</p>
              <p className="font-bold text-slate-900 dark:text-slate-100">{flag.confidence}%</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Time Trend</p>
              <p className="font-bold text-slate-900 dark:text-slate-100 capitalize">{flag.time_trend}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Rule Version</p>
              <p className="font-bold text-slate-900 dark:text-slate-100">{flag.rule_version}</p>
            </div>
          </div>

          {/* Review action */}
          <div>
            <Label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Review Action</Label>
            <div className="flex gap-2 mt-2 flex-wrap">
              {[
                { v: "under_review", label: "Mark Under Review" },
                { v: "confirmed", label: "Confirm Flag" },
                { v: "dismissed", label: "Dismiss" },
                { v: "escalated", label: "Escalate" },
              ].map(({ v, label }) => (
                <button
                  key={v}
                  onClick={() => setAction(v)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    action === v
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {action === "dismissed" && (
            <div>
              <Label htmlFor="override" className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Override Reason <span className="text-red-500">*</span>
              </Label>
              <Textarea
                id="override"
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder="Explain why this flag is being dismissed..."
                className="mt-1 h-20 text-sm"
              />
            </div>
          )}

          <div>
            <Label htmlFor="comment" className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Reviewer Comment (optional)
            </Label>
            <Textarea
              id="comment"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Add any notes about this flag..."
              className="mt-1 h-20 text-sm"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={saving}>
            {saving ? "Saving…" : "Submit Review"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}