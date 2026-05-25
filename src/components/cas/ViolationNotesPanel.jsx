import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { AlertTriangle, Save, XCircle, Loader2 } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

export default function ViolationNotesPanel({ assessment, user, violations = [], onRefresh }) {
  const [notes, setNotes] = useState(assessment.violation_notes || "");
  const [saving, setSaving] = useState(false);
  const [denying, setDenying] = useState(false);
  const { toast } = useToast();

  const isAuthority = user?.role === "admin";
  const isDenied = assessment.status === "denied";

  const saveNotes = async () => {
    setSaving(true);
    try {
      await base44.entities.Assessment.update(assessment.id, { violation_notes: notes });
      toast({ title: "Notes saved", description: "Violation notes have been saved to this assessment." });
      onRefresh?.();
    } catch (err) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const certifyAsDenied = async () => {
    if (!isAuthority) return;
    setDenying(true);
    try {
      await base44.entities.Assessment.update(assessment.id, {
        status: "denied",
        authority_decision: "denied",
        license_status: "inactive",
        violation_notes: notes,
        authority_notes: assessment.authority_notes || notes,
      });
      await base44.functions.invoke("logAction", {
        action: "certified_as_denied",
        entity_type: "Assessment",
        entity_id: assessment.id,
        details: { reason: "Rule violations", violation_notes: notes, admin_email: user.email },
      });
      toast({ title: "Certification Denied", description: "Assessment has been marked as Certification Denied.", variant: "destructive" });
      onRefresh?.();
    } catch (err) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setDenying(false);
    }
  };

  if (violations.length === 0 && !isDenied && !assessment.violation_notes) return null;

  return (
    <div className="border border-red-200 dark:border-red-800 rounded-xl overflow-hidden">
      {/* Header */}
      <div className="bg-red-50 dark:bg-red-900/20 px-4 py-3 flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 flex-shrink-0" />
        <h3 className="font-bold text-red-700 dark:text-red-400 text-sm">
          {isDenied ? "Certification Denied — Violation Record" : "Rule Violation Notes"}
        </h3>
        {isDenied && (
          <span className="ml-auto px-2 py-0.5 bg-red-600 text-white text-xs font-bold rounded-full">DENIED</span>
        )}
      </div>

      <div className="p-4 space-y-4 bg-white dark:bg-slate-900">
        {/* Existing violations list */}
        {violations.length > 0 && (
          <div className="space-y-1.5">
            {violations.map((v) => (
              <div key={v.rule} className="text-xs text-red-700 dark:text-red-400 flex gap-1.5">
                <span className="font-bold shrink-0">[{v.rule}]</span>
                <span>{v.reason}</span>
              </div>
            ))}
          </div>
        )}

        {/* Notes textarea */}
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Violation Notes <span className="text-slate-400 font-normal">(will appear on the certification report)</span>
          </Label>
          <Textarea
            rows={4}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Document the specific rule violations, justification for denial, remediation requirements, or any other notes that should appear on the official report..."
            disabled={isDenied && !isAuthority}
            className="text-sm"
          />
        </div>

        {/* Actions */}
        {!isDenied && (
          <div className="flex gap-3 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={saveNotes}
              disabled={saving}
              className="border-slate-300 text-slate-700"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <Save className="w-3.5 h-3.5 mr-1.5" />}
              Save Notes
            </Button>

            {isAuthority && (
              <Button
                size="sm"
                onClick={certifyAsDenied}
                disabled={denying}
                className="bg-red-600 hover:bg-red-700 text-white"
              >
                {denying ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <XCircle className="w-3.5 h-3.5 mr-1.5" />}
                Certify as Denied
              </Button>
            )}
          </div>
        )}

        {isDenied && isAuthority && (
          <div className="flex gap-3">
            <Button variant="outline" size="sm" onClick={saveNotes} disabled={saving}>
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <Save className="w-3.5 h-3.5 mr-1.5" />}
              Update Notes
            </Button>
          </div>
        )}

        {isDenied && (
          <p className="text-xs text-red-500 dark:text-red-400 italic">
            These notes are recorded on the official certification report for this assessment.
          </p>
        )}
      </div>
    </div>
  );
}