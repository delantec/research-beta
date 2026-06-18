import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import {
  Download, Lock, Loader2, CheckCircle2, Clock, XCircle,
} from "lucide-react";
import {
  canExportReports, mustRequestExportApproval, canApproveExports,
} from "@/lib/roles";

/**
 * One button that handles 3 cases:
 *  1. Privileged user (Super Admin / Lead Enterprise Assessor / admin) → exports directly.
 *  2. Enterprise Assessor → first request approval, then download once approved.
 *  3. Anyone else → "Not Authorized" (disabled).
 *
 * Props:
 *  - exportType: "assessment" | "enterprise_assessment" | "economic_impact_analysis" | "economic_impact_comparison"
 *  - targetId: string (Assessment.id or EconomicImpactComparison.id)
 *  - targetLabel: short human-readable label of what's being exported
 *  - functionName: backend function to invoke
 *  - functionPayload: object payload for that function
 *  - filename: download filename
 *  - className / size / label: optional UI customizations
 */
export default function ExportGuardButton({
  exportType,
  targetId,
  targetLabel,
  functionName,
  functionPayload,
  filename = "report.pdf",
  className = "bg-indigo-600 hover:bg-indigo-700 text-white",
  size = "sm",
  label = "Export PDF",
}) {
  const [user, setUser] = useState(null);
  const [pending, setPending] = useState(null); // existing pending/approved record
  const [busy, setBusy] = useState(false);
  const [showDialog, setShowDialog] = useState(false);
  const [justification, setJustification] = useState("");
  const [error, setError] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    base44.auth.me().then((u) => { if (!cancelled) setUser(u); }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  // Look up any existing approval record by this user for this target
  useEffect(() => {
    if (!user?.email || !targetId) return;
    let cancelled = false;
    (async () => {
      const list = await base44.entities.ExportApproval.filter({
        requester_email: user.email,
        target_id: targetId,
        export_type: exportType,
      }, "-created_date", 5);
      if (!cancelled) {
        const active = (list || []).find((r) => r.status === "approved" || r.status === "pending");
        setPending(active || null);
      }
    })();
    return () => { cancelled = true; };
  }, [user?.email, targetId, exportType, refreshTick]);

  const downloadDirect = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await base44.functions.invoke(functionName, functionPayload, {
        responseType: "blob",
      });
      const data = res?.data ?? res;

      // If backend returned a JSON error (still as a Blob), surface it
      if (data instanceof Blob && data.type && data.type.includes("json")) {
        const text = await data.text();
        try {
          const parsed = JSON.parse(text);
          throw new Error(parsed.error || "Export failed");
        } catch {
          throw new Error(text || "Export failed");
        }
      }

      // Normalize to a Blob and trigger download
      const blob =
        data instanceof Blob
          ? data
          : new Blob([data], { type: "application/pdf" });

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(e.message || "Export failed");
    } finally {
      setBusy(false);
    }
  };

  const submitRequest = async () => {
    setBusy(true);
    setError(null);
    try {
      await base44.entities.ExportApproval.create({
        export_type: exportType,
        target_id: targetId,
        target_label: targetLabel || "",
        function_name: functionName,
        requester_email: user?.email,
        requester_name: user?.full_name || user?.email,
        requester_role: user?.role || "",
        justification: justification.trim(),
        status: "pending",
      });
      setShowDialog(false);
      setJustification("");
      setRefreshTick((t) => t + 1);
    } catch (e) {
      setError(e.message || "Failed to submit request");
    } finally {
      setBusy(false);
    }
  };

  if (!user) {
    return (
      <Button size={size} disabled className={className}>
        <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> Loading
      </Button>
    );
  }

  // 1. Privileged: direct export
  if (canExportReports(user)) {
    return (
      <>
        <Button onClick={downloadDirect} disabled={busy} size={size} className={className}>
          {busy ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Download className="w-3.5 h-3.5 mr-1" />}
          {label}
        </Button>
        {error && <p className="text-xs text-red-400 mt-1">{error}</p>}
      </>
    );
  }

  // 2. Enterprise Assessor: must request approval
  if (mustRequestExportApproval(user)) {
    if (pending?.status === "approved") {
      return (
        <Button onClick={downloadDirect} disabled={busy} size={size} className="bg-emerald-600 hover:bg-emerald-700 text-white">
          {busy ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5 mr-1" />}
          Approved — Download
        </Button>
      );
    }
    if (pending?.status === "pending") {
      return (
        <Button disabled size={size} className="bg-amber-600/80 text-white cursor-not-allowed">
          <Clock className="w-3.5 h-3.5 mr-1" /> Awaiting Approval
        </Button>
      );
    }
    return (
      <>
        <Button
          onClick={() => setShowDialog(true)}
          size={size}
          className="bg-indigo-600 hover:bg-indigo-700 text-white"
        >
          <Lock className="w-3.5 h-3.5 mr-1" /> Request Export Approval
        </Button>

        <Dialog open={showDialog} onOpenChange={setShowDialog}>
          <DialogContent className="bg-slate-900 border-slate-700 text-slate-100">
            <DialogHeader>
              <DialogTitle className="text-slate-100">Request Export Approval</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <p className="text-xs text-slate-400">
                You are an Enterprise Assessor. Exports must be approved by a Lead Enterprise
                Assessor or Super Admin before you can download them.
              </p>
              {targetLabel && (
                <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700">
                  <p className="text-[10px] uppercase tracking-wide text-slate-500">Target</p>
                  <p className="text-sm text-slate-100">{targetLabel}</p>
                </div>
              )}
              <div>
                <label className="text-xs text-slate-400 mb-1 block">
                  Justification (optional)
                </label>
                <Textarea
                  value={justification}
                  onChange={(e) => setJustification(e.target.value)}
                  placeholder="Why do you need this report exported?"
                  className="bg-slate-950 border-slate-700 text-slate-100 min-h-[80px]"
                />
              </div>
              {error && <p className="text-xs text-red-400">{error}</p>}
            </div>
            <DialogFooter>
              <Button
                variant="ghost"
                onClick={() => setShowDialog(false)}
                className="text-slate-300"
              >
                Cancel
              </Button>
              <Button
                onClick={submitRequest}
                disabled={busy}
                className="bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                {busy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                Submit Request
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  // 3. Anyone else
  return (
    <Button disabled size={size} className="bg-slate-700 text-slate-300 cursor-not-allowed" title="You do not have permission to export reports.">
      <XCircle className="w-3.5 h-3.5 mr-1" /> Not Authorized
    </Button>
  );
}