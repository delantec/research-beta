import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  ShieldCheck, ShieldX, CheckCircle2, Loader2, ArrowRight, User, FileText, Clock,
} from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

/**
 * Authority-facing card for approving/denying a Stability Safeguard Override request.
 * Shows the assessor's justification and lets the Authority approve or deny inline.
 */
export default function OverrideApprovalCard({ assessment, userMap, currentUser, onDecided }) {
  const [notes, setNotes] = useState("");
  const [actionId, setActionId] = useState(null);
  const { toast } = useToast();

  const canDecide = currentUser?.role === "admin" || currentUser?.role === "authority";

  const decide = async (decision) => {
    setActionId(decision);
    try {
      await base44.entities.Assessment.update(assessment.id, {
        variance_override_status: decision,
        variance_override_decided_by: currentUser.email,
        variance_override_decided_at: new Date().toISOString(),
        variance_override_decision_notes: notes.trim() || null,
      });
      await base44.functions.invoke("logAction", {
        action: `stability_override_${decision}`,
        entity_type: "Assessment",
        entity_id: assessment.id,
        details: JSON.stringify({ notes: notes.trim() }),
      }).catch(() => {});
      toast({
        title: decision === "approved" ? "Override Approved" : "Override Denied",
        description: decision === "approved"
          ? "Certification tier now follows the CCS composite score."
          : "Stability safeguard downgrade remains in effect.",
      });
      onDecided?.();
    } catch (err) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setActionId(null);
    }
  };

  return (
    <Card className="border border-amber-300 dark:border-amber-700 bg-amber-50/60 dark:bg-amber-900/10 shadow-sm">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <ShieldCheck className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {assessment.system_product_name}
              </p>
              <Badge className="bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300 text-xs border-0">
                Stability Override Requested
              </Badge>
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {assessment.organization_name} · {assessment.assessment_type}
            </p>
            <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 flex items-center gap-1">
              <User className="w-3 h-3" />
              Requested by:{" "}
              <span className="font-semibold text-slate-600 dark:text-slate-300">
                {userMap?.[assessment.variance_override_requested_by] || assessment.variance_override_requested_by}
              </span>
              {assessment.variance_override_requested_at && (
                <span className="flex items-center gap-1 ml-1">
                  <Clock className="w-3 h-3" />
                  {new Date(assessment.variance_override_requested_at).toLocaleString()}
                </span>
              )}
            </p>
          </div>
          <Link to={`/assessment/${assessment.id}`} className="flex-shrink-0">
            <Button size="sm" variant="outline" className="gap-1">
              View <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>

        {/* Justification */}
        <div className="p-3 bg-white dark:bg-slate-800 border border-amber-200 dark:border-amber-700 rounded-lg">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 flex items-center gap-1">
            <FileText className="w-3 h-3 text-amber-500" /> Assessor Justification
          </p>
          <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
            {assessment.variance_override_justification}
          </p>
        </div>

        {canDecide ? (
          <div className="border-t border-amber-200 dark:border-amber-700 pt-3 space-y-2">
            <label className="text-xs text-slate-500 dark:text-slate-400">Decision Notes (optional)</label>
            <Textarea
              rows={2}
              placeholder="Brief rationale for your decision…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="text-sm"
            />
            <div className="flex gap-2">
              <Button
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1 flex-1"
                disabled={!!actionId}
                onClick={() => decide("approved")}
              >
                {actionId === "approved" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                Approve Override
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="border-red-400 text-red-600 hover:bg-red-50 dark:border-red-600 dark:text-red-400 dark:hover:bg-red-900/20 gap-1 flex-1"
                disabled={!!actionId}
                onClick={() => decide("denied")}
              >
                {actionId === "denied" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldX className="w-3.5 h-3.5" />}
                Deny
              </Button>
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-400 italic">Only Authority/Admin may decide on override requests.</p>
        )}
      </CardContent>
    </Card>
  );
}