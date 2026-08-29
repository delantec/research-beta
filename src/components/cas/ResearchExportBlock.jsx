import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Download, Clock, ShieldCheck, Lock, CheckCircle2, Loader2, ExternalLink, AlertCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { useToast } from "@/components/ui/use-toast";

export default function ResearchExportBlock({ assessment, user, exporting, onExport, onRefresh }) {
  const [submitting, setSubmitting] = useState(false);
  const { toast } = useToast();
  const isResearch = assessment.assessment_type === "Research";
  const isAdmin = user?.role === "admin";

  // ── Admin bypasses all approval requirements for research ────────────────────
  if (isResearch && isAdmin) {
    return (
      <div className="space-y-4">
        <div className="p-4 rounded-lg bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-indigo-600 dark:text-indigo-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-indigo-900 dark:text-indigo-200 text-sm font-semibold">Admin Export — No Approval Required</p>
            <p className="text-indigo-800 dark:text-indigo-300 text-xs mt-0.5">As an admin, you can export this research assessment directly.</p>
          </div>
        </div>
        <Button onClick={onExport} disabled={exporting} className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700">
          <Download className="w-4 h-4" />
          {exporting ? "Exporting..." : "Export Research Report (PDF)"}
        </Button>
      </div>
    );
  }

  // ── Non-research: standard export flow ──────────────────────────────────────
  if (!isResearch) {
    if (assessment.status === "certified" || assessment.license_status === "active") {
      return (
        <div className="space-y-4">
          <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800">
            <p className="text-emerald-900 dark:text-emerald-200 text-sm font-medium">✓ Assessment Certified</p>
            <p className="text-emerald-800 dark:text-emerald-300 text-xs mt-1">
              Completed on {assessment.certification_issued_at ? new Date(assessment.certification_issued_at).toLocaleDateString() : "N/A"}
            </p>
          </div>
          <p className="text-slate-600 dark:text-slate-300 text-sm">
            Export this complete assessment as a PDF document to share with your organization.
          </p>
          <Button onClick={onExport} disabled={exporting} className="flex items-center gap-2">
            <Download className="w-4 h-4" />
            {exporting ? "Exporting..." : "Export to PDF"}
          </Button>
        </div>
      );
    }
    if (assessment.status === "denied" || assessment.authority_decision === "denied") {
      return (
        <div className="space-y-4">
          <div className="p-4 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
            <p className="text-red-800 dark:text-red-300 text-sm font-bold">⚠ Certification Denied</p>
            <p className="text-red-700 dark:text-red-400 text-xs mt-1">
              This assessment was denied. The denial record, violation notes, and full findings will be included in the exported report.
            </p>
          </div>
          <Button onClick={onExport} disabled={exporting} className="flex items-center gap-2 bg-red-600 hover:bg-red-700">
            <Download className="w-4 h-4" />
            {exporting ? "Exporting..." : "Export Denial Report (PDF)"}
          </Button>
        </div>
      );
    }
    return (
      <div className="space-y-4">
        <div className="p-4 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
          <p className="text-slate-700 dark:text-slate-300 text-sm font-medium">Assessment In Progress</p>
          <p className="text-slate-600 dark:text-slate-400 text-xs mt-2">
            Current status: <span className="font-semibold">{assessment.status.replace(/_/g, " ").toUpperCase()}</span>. You can still export a draft report at any stage.
          </p>
        </div>
        <Button onClick={onExport} disabled={exporting} variant="outline" className="flex items-center gap-2">
          <Download className="w-4 h-4" />
          {exporting ? "Exporting..." : "Export Draft Report (PDF)"}
        </Button>
      </div>
    );
  }

  // ── Research: approved — allow download ─────────────────────────────────────
  if (assessment.status === "research_approved") {
    return (
      <div className="space-y-4">
        <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-emerald-900 dark:text-emerald-200 text-sm font-semibold">Admin Approved</p>
            <p className="text-emerald-800 dark:text-emerald-300 text-xs mt-0.5">
              This research assessment has been reviewed and cleared for export.
              {assessment.research_approved_at && (
                <span> Approved on {new Date(assessment.research_approved_at).toLocaleDateString()}.</span>
              )}
            </p>
          </div>
        </div>
        <Button onClick={onExport} disabled={exporting} className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700">
          <Download className="w-4 h-4" />
          {exporting ? "Exporting..." : "Export Research Report (PDF)"}
        </Button>
      </div>
    );
  }

  // ── Research: already submitted for approval ─────────────────────────────────
  if (assessment.status === "pending_approval") {
    return (
      <div className="space-y-4">
        <div className="p-4 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-300 dark:border-amber-700 flex items-start gap-3">
          <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-amber-900 dark:text-amber-200 text-sm font-semibold">Admin Approval Needed</p>
            <p className="text-amber-800 dark:text-amber-300 text-xs mt-1">
              This research assessment has been submitted to the Approval Queue and is awaiting admin review. Once cleared, you will be able to download the report.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 p-3 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
          <Lock className="w-4 h-4 text-slate-400 flex-shrink-0" />
          <p className="text-slate-500 dark:text-slate-400 text-sm">Download is locked until an admin approves this assessment.</p>
        </div>
        <Link to="/approval-queue">
          <Button variant="outline" size="sm" className="gap-2 border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-600 dark:text-amber-300 dark:hover:bg-amber-900/20">
            <ExternalLink className="w-4 h-4" />
            View in Approval Queue
          </Button>
        </Link>
      </div>
    );
  }

  // ── Research: submit-to-approval handler (shared by draft + denied) ────────
  const handleSubmitForApproval = async () => {
    setSubmitting(true);
    try {
      await base44.entities.Assessment.update(assessment.id, {
        status: "pending_approval",
        authority_decision: "pending",
      });
      await base44.functions.invoke("logAction", {
        action: "submitted_research_for_approval",
        entity_type: "Assessment",
        entity_id: assessment.id,
        details: JSON.stringify({ organization: assessment.organization_name, researcher: assessment.researcher_full_name }),
      });
      toast({ title: "Submitted for Admin Approval", description: "An admin will review and clear the export." });
      onRefresh?.();
    } catch (err) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  // ── Research: denied — show fix-and-resubmit prompt ─────────────────────────
  if (assessment.status === "denied") {
    return (
      <div className="space-y-4">
        <div className="p-4 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-red-900 dark:text-red-200 text-sm font-semibold">Assessment Denied — Fixes Required</p>
            <p className="text-red-800 dark:text-red-300 text-xs mt-1">
              Review the admin notes at the top of this page, update your intake form and scoring as needed, then resubmit for approval.
            </p>
          </div>
        </div>
        <Button
          onClick={handleSubmitForApproval}
          disabled={submitting}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700"
        >
          {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
          {submitting ? "Submitting..." : "Resubmit for Admin Approval"}
        </Button>
      </div>
    );
  }

  // ── Research: not yet submitted (draft) — submit to approval queue ──────────
  return (
    <div className="space-y-4">
      <div className="p-4 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 flex items-start gap-3">
        <Lock className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-blue-900 dark:text-blue-200 text-sm font-semibold">Admin Approval Required to Export</p>
          <p className="text-blue-800 dark:text-blue-300 text-xs mt-1">
            Research assessments require admin approval before the report can be downloaded. Click below to submit this assessment to the Approval Queue.
          </p>
        </div>
      </div>
      <Button
        onClick={handleSubmitForApproval}
        disabled={submitting}
        className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700"
      >
        {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
        {submitting ? "Submitting..." : "Request Admin Approval"}
      </Button>
    </div>
  );
}