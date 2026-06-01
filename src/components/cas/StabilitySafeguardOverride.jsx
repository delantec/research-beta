import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AlertTriangle, ShieldCheck, ShieldX, FileText, CheckCircle2, XCircle, Clock } from "lucide-react";
import { canEnterScores, canApprove } from "@/lib/roles";

/**
 * Stability Safeguard Override workflow.
 *
 * Rendered ONLY when the Stability Safeguard has triggered. Lets a Certified
 * CAS Assessor document the rationale for the variance (e.g. SPI=0 reflects
 * extremely low pressure, not failure). The Authority approves or denies the
 * override; once approved, the certification tier follows the true CCS
 * (the 1-tier downgrade is skipped).
 */
export default function StabilitySafeguardOverride({ assessment, user, onRefresh }) {
  const [justification, setJustification] = useState("");
  const [decisionNotes, setDecisionNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const status = assessment?.variance_override_status || "none";
  const isAssessor = canEnterScores(user?.role, user);
  const isAuthority = canApprove(user?.role, user);
  const isAssignedAssessor = !assessment?.assessor_email || assessment?.assessor_email === user?.email;

  const requestOverride = async () => {
    if (!justification.trim()) return;
    setSubmitting(true);
    try {
      await base44.entities.Assessment.update(assessment.id, {
        variance_override_status: "requested",
        variance_override_justification: justification.trim(),
        variance_override_requested_by: user.email,
        variance_override_requested_at: new Date().toISOString(),
      });
      await base44.functions.invoke("logAction", {
        action: "stability_override_requested",
        entity_type: "Assessment",
        entity_id: assessment.id,
        details: JSON.stringify({ justification: justification.trim() }),
      }).catch(() => {});
      setJustification("");
      onRefresh?.();
    } finally {
      setSubmitting(false);
    }
  };

  const decideOverride = async (decision) => {
    setSubmitting(true);
    try {
      await base44.entities.Assessment.update(assessment.id, {
        variance_override_status: decision,
        variance_override_decided_by: user.email,
        variance_override_decided_at: new Date().toISOString(),
        variance_override_decision_notes: decisionNotes.trim() || null,
      });
      await base44.functions.invoke("logAction", {
        action: `stability_override_${decision}`,
        entity_type: "Assessment",
        entity_id: assessment.id,
        details: JSON.stringify({ notes: decisionNotes.trim() }),
      }).catch(() => {});
      setDecisionNotes("");
      onRefresh?.();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-300 dark:border-amber-700 rounded-xl space-y-3">
      <div className="flex items-start gap-2">
        <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
        <div className="flex-1">
          <p className="text-sm font-bold text-amber-800 dark:text-amber-300">
            Stability Safeguard Override Available
          </p>
          <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">
            High variance was triggered. If this reflects an extremely compliant, low-pressure site
            (e.g. SPI = 0), a Certified CAS Assessor may document this and request the Authority to
            waive the 1-tier downgrade. Once approved, the certification follows the CCS composite score.
          </p>
        </div>
      </div>

      {/* Status display */}
      {status === "requested" && (
        <div className="p-3 bg-white dark:bg-slate-800 border border-amber-200 dark:border-amber-700 rounded-lg space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
            <Clock className="w-3.5 h-3.5" /> Override Requested — Pending Authority Review
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Submitted by <strong>{assessment.variance_override_requested_by}</strong> ·{" "}
            {new Date(assessment.variance_override_requested_at).toLocaleString()}
          </p>
          <div className="p-2 bg-slate-50 dark:bg-slate-900 rounded text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
            <FileText className="w-3 h-3 inline mr-1 text-slate-400" />
            {assessment.variance_override_justification}
          </div>
        </div>
      )}

      {status === "approved" && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-700 rounded-lg space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5" /> Override Approved — Tier Follows CCS (no downgrade)
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Approved by <strong>{assessment.variance_override_decided_by}</strong> ·{" "}
            {new Date(assessment.variance_override_decided_at).toLocaleString()}
          </p>
          <div className="p-2 bg-white dark:bg-slate-800 rounded text-xs text-slate-700 dark:text-slate-200">
            <strong>Assessor Justification:</strong> {assessment.variance_override_justification}
          </div>
          {assessment.variance_override_decision_notes && (
            <div className="p-2 bg-white dark:bg-slate-800 rounded text-xs text-slate-700 dark:text-slate-200">
              <strong>Authority Notes:</strong> {assessment.variance_override_decision_notes}
            </div>
          )}
        </div>
      )}

      {status === "denied" && (
        <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700 rounded-lg space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-red-700 dark:text-red-300">
            <XCircle className="w-3.5 h-3.5" /> Override Denied — Tier Downgrade Stands
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Denied by <strong>{assessment.variance_override_decided_by}</strong> ·{" "}
            {new Date(assessment.variance_override_decided_at).toLocaleString()}
          </p>
          {assessment.variance_override_decision_notes && (
            <p className="text-xs text-slate-700 dark:text-slate-200 italic">
              "{assessment.variance_override_decision_notes}"
            </p>
          )}
        </div>
      )}

      {/* Assessor request form */}
      {status === "none" && isAssessor && isAssignedAssessor && (
        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Assessor Justification (required)
          </label>
          <Textarea
            value={justification}
            onChange={(e) => setJustification(e.target.value)}
            placeholder="e.g. SPI score of 0 reflects an extremely low-pressure, compliant site. AEA and AIS are within normal ranges. The variance is not a sign of inconsistent performance but of clean compliance across all dimensions."
            rows={4}
            className="text-xs"
          />
          <Button
            onClick={requestOverride}
            disabled={!justification.trim() || submitting}
            size="sm"
            className="bg-amber-600 hover:bg-amber-700 text-white"
          >
            <ShieldCheck className="w-3.5 h-3.5 mr-1.5" />
            Request Override
          </Button>
        </div>
      )}

      {/* Authority decision form */}
      {status === "requested" && isAuthority && (
        <div className="space-y-2 pt-2 border-t border-amber-200 dark:border-amber-700">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Authority Decision Notes (optional)
          </label>
          <Textarea
            value={decisionNotes}
            onChange={(e) => setDecisionNotes(e.target.value)}
            placeholder="Briefly explain your decision..."
            rows={2}
            className="text-xs"
          />
          <div className="flex gap-2">
            <Button
              onClick={() => decideOverride("approved")}
              disabled={submitting}
              size="sm"
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" /> Approve Override
            </Button>
            <Button
              onClick={() => decideOverride("denied")}
              disabled={submitting}
              size="sm"
              variant="outline"
              className="border-red-300 text-red-700 hover:bg-red-50"
            >
              <ShieldX className="w-3.5 h-3.5 mr-1.5" /> Deny
            </Button>
          </div>
        </div>
      )}

      {status === "none" && !isAssessor && (
        <p className="text-xs italic text-slate-500 dark:text-slate-400">
          Only the assigned Certified CAS Assessor may request a Stability Safeguard override.
        </p>
      )}
    </div>
  );
}