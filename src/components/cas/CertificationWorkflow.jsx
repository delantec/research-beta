import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { CheckCircle2, XCircle, Send, Loader2, ShieldCheck, AlertTriangle, Lock, RotateCcw } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { getCertificationTier, computeCCS, getTierStyle } from "@/lib/casScoring";
import { getBlockedTiers } from "@/lib/casRules";
import EthicsGate from "./EthicsGate";

export default function CertificationWorkflow({
  assessment,
  user,
  aeaScore,
  aisScore,
  spiScore,
  onRefresh,
}) {
  const [ethicsChecked, setEthicsChecked] = useState({
    non_punitive: false,
    conflict_of_interest: false,
    ethics_code: false,
  });
  const [authorityNotes, setAuthorityNotes] = useState(assessment.authority_notes || "");
  const [returnedReason, setReturnedReason] = useState("");
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const isAssessor = user?.role === "assessor";
  const isAuthority = user?.role === "admin";
  // Admins own any assessment they created (assessor_email may not be set)
  const isOwnAssessment = assessment.assessor_email === user?.email ||
    (isAuthority && (!assessment.assessor_email || assessment.created_by === user?.email));

  const aeaTotal = aeaScore?.total ?? null;
  const aisTotal = aisScore?.total ?? null;
  const spiTotal = spiScore?.total ?? null;
  const allScored = aeaTotal !== null && aisTotal !== null && spiTotal !== null;
  const blocked = getBlockedTiers(aeaTotal, aisTotal, spiTotal);
  const eligibleTier = getCertificationTier(aeaTotal, aisTotal, spiTotal);
  const ccs = allScored ? computeCCS(aeaTotal, aisTotal, spiTotal) : null;

  const allEthicsChecked = Object.values(ethicsChecked).every(Boolean);
  const canSubmit = (isAssessor || isAuthority) && isOwnAssessment && allScored && allEthicsChecked && eligibleTier && eligibleTier !== "FAIL" && (assessment.status === "scoring" || assessment.status === "returned");

  const logAction = async (action, details) => {
    await base44.functions.invoke("logAction", {
      action,
      entity_type: "Assessment",
      entity_id: assessment.id,
      details,
    });
  };

  const handleSubmitForApproval = async () => {
    if (!canSubmit) return;
    setSaving(true);
    try {
      // Admins are auto-approved immediately; non-admins go to pending_approval queue
      if (isAuthority) {
        await base44.entities.Assessment.update(assessment.id, {
          status: "certified",
          authority_decision: "approved",
          license_status: "active",
          certification_issued_at: new Date().toISOString(),
          certification_tier: eligibleTier,
        });
        await logAction("auto_approved_certification", {
          organization: assessment.organization_name,
          eligible_tier: eligibleTier,
          aea_total: aeaTotal,
          ais_total: aisTotal,
          spi_total: spiTotal,
          reason: "Admin assessor — auto-approved",
        });
        toast({ title: "Certification Approved", description: "Auto-approved as admin assessor." });
      } else {
        await base44.entities.Assessment.update(assessment.id, {
          status: "pending_approval",
          authority_decision: "pending",
        });
        await logAction("submitted_for_approval", {
          organization: assessment.organization_name,
          eligible_tier: eligibleTier,
          aea_total: aeaTotal,
          ais_total: aisTotal,
          spi_total: spiTotal,
        });
        toast({ title: "Submitted for approval", description: "C.A.S. Authority has been notified." });
      }
      onRefresh?.();
    } catch (err) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleReturnToAssessor = async () => {
    if (!isAuthority || !returnedReason.trim()) return;
    setSaving(true);
    try {
      await base44.entities.Assessment.update(assessment.id, {
        status: "returned",
        authority_notes: authorityNotes,
        returned_reason: returnedReason,
        returned_at: new Date().toISOString(),
        authority_decision: "pending",
      });
      await logAction("returned_to_assessor", {
        reason: returnedReason,
        notes: authorityNotes,
        admin_email: user.email,
        timestamp: new Date().toISOString(),
      });
      toast({ title: "Assessment Returned", description: "The assessor has been notified to resubmit." });
      onRefresh?.();
    } catch (err) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDecision = async (decision) => {
    if (!isAuthority) return;
    // Assessors cannot approve their own certifications
    if (assessment.assessor_email === user?.email) {
      toast({ title: "Not allowed", description: "You cannot approve your own assessment.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const updates = {
        authority_decision: decision,
        authority_notes: authorityNotes,
      };
      if (decision === "approved") {
        updates.status = "certified";
        updates.license_status = "active";
        updates.certification_issued_at = new Date().toISOString();
        updates.certification_tier = eligibleTier;
      } else {
        updates.status = "denied";
        updates.license_status = "inactive";
      }
      await base44.entities.Assessment.update(assessment.id, updates);
      await logAction(decision === "approved" ? "approved_certification" : "denied_certification", {
        decision,
        notes: authorityNotes,
        admin_email: user.email,
        timestamp: new Date().toISOString(),
      });
      toast({
        title: decision === "approved" ? "Certification Approved" : "Certification Denied",
        description: `Assessment has been ${decision}.`,
      });
      onRefresh?.();
    } catch (err) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  // ─── Status: Already certified or denied ───────────────────────────────────
  if (assessment.status === "certified") {
    const awardedTier = assessment.certification_tier || eligibleTier;
    const tierStyle = awardedTier ? getTierStyle(awardedTier) : null;
    return (
      <div className="p-5 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl space-y-3">
        <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-bold">
          <ShieldCheck className="w-5 h-5" /> Certification Issued
        </div>
        {awardedTier && (
          <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border-2 ${tierStyle.bg} ${tierStyle.text} ${tierStyle.border} font-bold text-base`}>
            <ShieldCheck className="w-5 h-5" />
            C.A.S. {awardedTier} Certification
          </div>
        )}
        <p className="text-sm text-emerald-600 dark:text-emerald-400">
          This assessment was certified on {new Date(assessment.certification_issued_at).toLocaleDateString()}.
          License status: <span className="font-semibold capitalize">{assessment.license_status}</span>
        </p>
        {assessment.authority_notes && (
          <p className="text-xs text-emerald-700 dark:text-emerald-400 border-t border-emerald-200 dark:border-emerald-800 pt-2 mt-2">{assessment.authority_notes}</p>
        )}
      </div>
    );
  }

  if (assessment.status === "denied") {
    return (
      <div className="p-5 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl space-y-2">
        <div className="flex items-center gap-2 text-red-700 dark:text-red-400 font-bold">
          <XCircle className="w-5 h-5" /> Certification Denied
        </div>
        {assessment.authority_notes && (
          <p className="text-sm text-red-600 dark:text-red-400">{assessment.authority_notes}</p>
        )}
      </div>
    );
  }

  // ─── Status: Pending approval — Authority review panel ─────────────────────
  if (assessment.status === "pending_approval" && isAuthority) {
    const selfApproval = assessment.assessor_email === user?.email;
    return (
      <div className="space-y-5">
        <div className="flex items-center gap-2 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl text-amber-800 dark:text-amber-300 font-semibold text-sm">
          <AlertTriangle className="w-4 h-4" /> Pending your review and decision.
        </div>

        {selfApproval && (
          <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-sm text-red-700 dark:text-red-400">
            <Lock className="w-4 h-4" />
            You are the assessor on this record. Self-approval is prohibited by C.A.S. rules.
          </div>
        )}

        <div className="space-y-2">
          <Label className="text-sm font-semibold text-slate-700 dark:text-slate-200">Authority Notes (optional)</Label>
          <Textarea
            rows={3}
            value={authorityNotes}
            onChange={(e) => setAuthorityNotes(e.target.value)}
            placeholder="Add notes about the decision..."
          />
        </div>

        <div className="flex gap-3">
          <Button
            onClick={() => handleDecision("approved")}
            disabled={saving || selfApproval}
            className="bg-emerald-600 hover:bg-emerald-700 text-white flex-1"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
            Approve Certification
          </Button>
          <Button
            onClick={() => handleDecision("denied")}
            disabled={saving || selfApproval}
            variant="destructive"
            className="flex-1"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4 mr-2" />}
            Deny Certification
          </Button>
        </div>

        {/* Return to Assessor */}
        <div className="border-t border-slate-200 dark:border-slate-700 pt-4 space-y-2">
          <Label className="text-sm font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1">
            <RotateCcw className="w-3.5 h-3.5 text-indigo-500" /> Return to Assessor for Resubmission
          </Label>
          <Textarea
            rows={2}
            value={returnedReason}
            onChange={(e) => setReturnedReason(e.target.value)}
            placeholder="Explain what the assessor needs to address before resubmitting (required)…"
          />
          <Button
            onClick={handleReturnToAssessor}
            disabled={saving || !returnedReason.trim()}
            variant="outline"
            className="w-full border-indigo-300 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-600 dark:text-indigo-300 dark:hover:bg-indigo-900/30"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <RotateCcw className="w-4 h-4 mr-2" />}
            Return to Assessor
          </Button>
        </div>
      </div>
    );
  }

  if (assessment.status === "pending_approval" && !isAuthority) {
    return (
      <div className="flex items-center gap-2 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl text-amber-800 dark:text-amber-300 font-semibold text-sm">
        <AlertTriangle className="w-4 h-4" /> This assessment is awaiting C.A.S. Authority review.
      </div>
    );
  }

  // ─── Status: Returned to assessor ──────────────────────────────────────────
  if (assessment.status === "returned") {
    if (isAuthority) {
      return (
        <div className="p-4 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 rounded-xl text-sm text-indigo-700 dark:text-indigo-300">
          <div className="flex items-center gap-2 font-semibold mb-1"><RotateCcw className="w-4 h-4" /> Returned to Assessor</div>
          <p className="text-xs opacity-80">Awaiting resubmission from the assigned assessor.</p>
          {assessment.returned_reason && <p className="mt-2 text-xs italic">Reason given: "{assessment.returned_reason}"</p>}
        </div>
      );
    }
    if (isAssessor && isOwnAssessment) {
      // Allow resubmission — fall through to submission flow below
    } else {
      return null;
    }
  }

  // ─── Assessor / Admin submission flow ──────────────────────────────────────
  if ((!isAssessor && !isAuthority) || !isOwnAssessment) return null;

  return (
    <div className="space-y-6">
      {/* Returned banner */}
      {assessment.status === "returned" && (
        <div className="p-4 bg-indigo-50 dark:bg-indigo-900/20 border-2 border-indigo-400 dark:border-indigo-600 rounded-xl space-y-1">
          <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-300 font-bold text-sm">
            <RotateCcw className="w-4 h-4" /> Assessment Returned — Action Required
          </div>
          {assessment.returned_reason && (
            <p className="text-sm text-indigo-600 dark:text-indigo-400 italic">"{assessment.returned_reason}"</p>
          )}
          <p className="text-xs text-indigo-500 dark:text-indigo-400">Please address the above, then resubmit for Authority approval.</p>
        </div>
      )}

      {/* Rule check */}
      {!allScored && (
        <div className="flex items-center gap-2 p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-500 dark:text-slate-400">
          <Lock className="w-4 h-4 flex-shrink-0" />
          All three scoring forms (AEA, AIS, SPI) must be completed before submission.
        </div>
      )}

      {allScored && (!eligibleTier || eligibleTier === "FAIL") && (
        <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-sm text-red-700 dark:text-red-400">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          Current scores result in FAIL (CCS: {ccs?.toFixed(1) ?? "—"}). Review the Rule Enforcement panel and correct the scores.
        </div>
      )}

      {/* Ethics Gate — always shown to assessor */}
      <EthicsGate checked={ethicsChecked} onChange={setEthicsChecked} />

      {/* Submit Button */}
      <div className="flex justify-end">
        <Button
          onClick={handleSubmitForApproval}
          disabled={!canSubmit || saving}
          className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white px-8 shadow-lg disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Send className="w-4 h-4 mr-2" />}
          Submit for C.A.S. Authority Approval
        </Button>
      </div>
    </div>
  );
}