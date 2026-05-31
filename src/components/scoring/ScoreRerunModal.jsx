import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertTriangle, Loader2, RotateCcw } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

export default function ScoreRerunModal({ open, onClose, existingScore, formType, newScores, newTotal, newDimensionAverages, newHighestBurdenGroup, onSubmitted }) {
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { toast } = useToast();

  const charCount = reason.trim().length;
  const isValid = charCount >= 50;

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      await base44.functions.invoke("handleScoreRerun", {
        action: "submit_rerun",
        scoreId: existingScore.id,
        assessmentId: existingScore.assessment_id,
        formType,
        newScores,
        newTotal,
        newDimensionAverages: newDimensionAverages ?? null,
        newHighestBurdenGroup: newHighestBurdenGroup ?? null,
        rerunReason: reason,
      });
      toast({ title: `${formType} Rerun Submitted`, description: "An admin must approve before scores are finalized." });
      setReason("");
      onSubmitted?.();
      onClose();
    } catch (err) {
      toast({ title: "Submission failed", description: err.message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
            <RotateCcw className="w-5 h-5" />
            Request {formType} Score Rerun
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-start gap-2 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-lg text-sm text-amber-800 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold mb-1">Admin Approval Required</p>
              <p>All score reruns — regardless of direction — require admin approval. Your new scores will be saved but held as <strong>pending</strong> until an admin reviews and approves them. If rejected, scores revert to the previous values.</p>
            </div>
          </div>

          {existingScore && (
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="p-3 bg-slate-100 dark:bg-slate-800 rounded-lg text-center">
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Current Score</p>
                <p className="text-2xl font-bold text-slate-700 dark:text-slate-200">{existingScore.total ?? "—"}</p>
              </div>
              <div className="p-3 bg-indigo-50 dark:bg-indigo-900/30 rounded-lg text-center border border-indigo-200 dark:border-indigo-700">
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">New Score</p>
                <p className="text-2xl font-bold text-indigo-700 dark:text-indigo-300">{newTotal ?? "—"}</p>
              </div>
            </div>
          )}

          <div>
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-200 block mb-1.5">
              Detailed Reason for Rerun <span className="text-red-500">*</span>
            </label>
            <Textarea
              rows={5}
              placeholder="Provide a detailed explanation of why this score needs to be rerun. Include what changed, what evidence was re-examined, and why the previous score was inaccurate. Minimum 50 characters required."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className={`text-sm ${!isValid && reason.length > 0 ? "border-red-400" : ""}`}
            />
            <p className={`text-xs mt-1 ${isValid ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400 dark:text-slate-500"}`}>
              {charCount} / 50 minimum characters {isValid ? "✓" : ""}
            </p>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={submitting}>Cancel</Button>
          <Button
            onClick={handleSubmit}
            disabled={!isValid || submitting}
            className="bg-amber-600 hover:bg-amber-700 text-white gap-2"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
            Submit Rerun for Approval
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}