import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  ShieldCheck, Loader2, Check, X, Clock, AlertCircle,
} from "lucide-react";
import { canApproveExports } from "@/lib/roles";

const EXPORT_TYPE_LABELS = {
  assessment: "Assessment",
  enterprise_assessment: "Enterprise Assessment",
  economic_impact_analysis: "Economic Impact Analysis",
  economic_impact_comparison: "Economic Impact Comparison",
};

const STATUS_COLORS = {
  pending: "bg-amber-900/40 text-amber-300 border-amber-700",
  approved: "bg-emerald-900/40 text-emerald-300 border-emerald-700",
  rejected: "bg-red-900/40 text-red-300 border-red-700",
};

export default function ExportApprovals() {
  const [user, setUser] = useState(null);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("pending");
  const [active, setActive] = useState(null);
  const [decision, setDecision] = useState(null); // "approved" | "rejected"
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const list = await base44.entities.ExportApproval.list("-created_date", 200);
      if (!cancelled) {
        setRows(list || []);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [refreshTick]);

  const isApprover = canApproveExports(user);

  // For requesters: show only their own requests. For approvers: show everyone's.
  const visibleRows = isApprover
    ? rows
    : rows.filter((r) => r.requester_email === user?.email);

  const filtered = visibleRows.filter((r) => r.status === tab);

  const openDecision = (row, type) => {
    setActive(row);
    setDecision(type);
    setNotes("");
  };

  const submitDecision = async () => {
    if (!active || !decision) return;
    setBusy(true);
    try {
      await base44.entities.ExportApproval.update(active.id, {
        status: decision,
        reviewer_email: user.email,
        reviewer_name: user.full_name || user.email,
        review_notes: notes.trim(),
        reviewed_at: new Date().toISOString(),
      });
      setActive(null);
      setDecision(null);
      setNotes("");
      setRefreshTick((t) => t + 1);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-full p-6 md:p-8 bg-slate-950">
      <div className="max-w-7xl mx-auto space-y-5">
        <div className="flex items-center gap-3 pb-3 border-b border-slate-800">
          <ShieldCheck className="w-6 h-6 text-indigo-400" />
          <div>
            <h1 className="text-xl font-bold text-slate-100">Export Approval Queue</h1>
            <p className="text-xs text-slate-400">
              {isApprover
                ? "Review and approve export requests submitted by Enterprise Assessors."
                : "Your submitted export requests. Approved requests can be downloaded from the original report page."}
            </p>
          </div>
        </div>

        {!isApprover && user && !["enterprise_assessor"].includes(user.role) && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-slate-900/60 border border-slate-800 text-xs text-slate-300">
            <AlertCircle className="w-4 h-4 mt-0.5 text-slate-500 flex-shrink-0" />
            You are viewing this page in read-only mode. Only Enterprise Assessors submit export
            requests; only Super Admins and Lead Enterprise Assessors approve them.
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-2 border-b border-slate-800">
          {["pending", "approved", "rejected"].map((t) => {
            const count = visibleRows.filter((r) => r.status === t).length;
            return (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`px-4 py-2 text-sm font-medium transition-colors ${
                  tab === t
                    ? "text-indigo-300 border-b-2 border-indigo-500"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {t.charAt(0).toUpperCase() + t.slice(1)}{" "}
                <span className="text-xs text-slate-500">({count})</span>
              </button>
            );
          })}
        </div>

        <Card className="bg-slate-900/50 border-slate-800">
          <CardHeader className="pb-3">
            <CardTitle className="text-slate-100 text-sm">
              {filtered.length} {tab} request{filtered.length === 1 ? "" : "s"}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-10 flex justify-center">
                <Loader2 className="w-5 h-5 text-indigo-400 animate-spin" />
              </div>
            ) : filtered.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">
                No {tab} requests.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-900/70 text-[11px] uppercase tracking-wide text-slate-400">
                    <tr>
                      <th className="text-left py-2.5 px-4">Report</th>
                      <th className="text-left py-2.5 px-4">Type</th>
                      <th className="text-left py-2.5 px-4">Requester</th>
                      <th className="text-left py-2.5 px-4">Justification</th>
                      <th className="text-left py-2.5 px-4">Status</th>
                      <th className="text-left py-2.5 px-4">Submitted</th>
                      {tab === "pending" && isApprover && (
                        <th className="text-right py-2.5 px-4">Action</th>
                      )}
                      {tab !== "pending" && (
                        <th className="text-left py-2.5 px-4">Reviewer</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((row) => (
                      <tr key={row.id} className="border-t border-slate-800 hover:bg-slate-800/30">
                        <td className="py-3 px-4 text-slate-100">
                          {row.target_label || row.target_id}
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <Badge className="bg-slate-800 text-slate-200 border-slate-700 text-[10px]">
                            {EXPORT_TYPE_LABELS[row.export_type] || row.export_type}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-slate-300 text-xs">
                          {row.requester_name}
                          <p className="text-[10px] text-slate-500">{row.requester_email}</p>
                        </td>
                        <td className="py-3 px-4 text-slate-400 text-xs max-w-[260px] truncate">
                          {row.justification || "—"}
                        </td>
                        <td className="py-3 px-4">
                          <Badge className={`${STATUS_COLORS[row.status]} border text-[10px]`}>
                            {row.status}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-slate-400 text-xs">
                          {row.created_date
                            ? new Date(row.created_date).toLocaleString()
                            : "—"}
                        </td>
                        {tab === "pending" && isApprover && (
                          <td className="py-3 px-4 text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                size="sm"
                                onClick={() => openDecision(row, "approved")}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
                              >
                                <Check className="w-3 h-3 mr-1" /> Approve
                              </Button>
                              <Button
                                size="sm"
                                onClick={() => openDecision(row, "rejected")}
                                className="bg-red-600 hover:bg-red-700 text-white text-xs"
                              >
                                <X className="w-3 h-3 mr-1" /> Reject
                              </Button>
                            </div>
                          </td>
                        )}
                        {tab !== "pending" && (
                          <td className="py-3 px-4 text-xs">
                            <p className="text-slate-300">{row.reviewer_name || "—"}</p>
                            {row.review_notes && (
                              <p className="text-[10px] text-slate-500 italic mt-1 max-w-[220px] truncate">
                                "{row.review_notes}"
                              </p>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={!!active && !!decision} onOpenChange={(open) => { if (!open) { setActive(null); setDecision(null); } }}>
        <DialogContent className="bg-slate-900 border-slate-700 text-slate-100">
          <DialogHeader>
            <DialogTitle className="text-slate-100">
              {decision === "approved" ? "Approve Export Request" : "Reject Export Request"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {active && (
              <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700">
                <p className="text-xs text-slate-400">
                  <span className="font-semibold text-slate-200">{active.requester_name}</span>{" "}
                  is requesting to export:
                </p>
                <p className="text-sm text-slate-100 mt-1">
                  {active.target_label || active.target_id}
                </p>
                {active.justification && (
                  <p className="text-xs text-slate-400 mt-2 italic">
                    "{active.justification}"
                  </p>
                )}
              </div>
            )}
            <div>
              <label className="text-xs text-slate-400 mb-1 block">Review notes (optional)</label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={decision === "approved"
                  ? "Optional context for the requester..."
                  : "Reason for rejection..."}
                className="bg-slate-950 border-slate-700 text-slate-100 min-h-[80px]"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => { setActive(null); setDecision(null); }}
              className="text-slate-300"
            >
              Cancel
            </Button>
            <Button
              onClick={submitDecision}
              disabled={busy}
              className={decision === "approved"
                ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                : "bg-red-600 hover:bg-red-700 text-white"}
            >
              {busy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              Confirm {decision === "approved" ? "Approval" : "Rejection"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}