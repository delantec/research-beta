import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  ClipboardCheck, ArrowRight, AlertCircle, Clock,
  CheckCircle2, XCircle, Lock, User, RotateCcw, ChevronDown, ChevronUp, Loader2, Columns2, FlaskConical, GraduationCap, Mail
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import AssessmentStatusBadge from "@/components/cas/AssessmentStatusBadge";
import AssessmentComparePanel from "@/components/cas/AssessmentComparePanel";
import OverrideApprovalCard from "@/components/cas/OverrideApprovalCard";
import { useToast } from "@/components/ui/use-toast";
import { getCertificationTier } from "@/lib/casScoring";

export default function ApprovalQueue() {
  const [filter, setFilter] = useState("all");
  const [expandedReturn, setExpandedReturn] = useState(null);
  const [returnTarget, setReturnTarget] = useState({});
  const [returning, setReturning] = useState(null);
  const [compareIds, setCompareIds] = useState({ left: null, right: null });
  const [showCompare, setShowCompare] = useState(false);
  const [currentUser, setCurrentUser] = React.useState(null);
  const [rerunActionId, setRerunActionId] = useState(null);
  const [rerunAdminNotes, setRerunAdminNotes] = useState({});

  React.useEffect(() => {
    base44.auth.me().then(setCurrentUser).catch(() => {});
  }, []);

  const isAdmin = currentUser?.role === "admin";

  const toggleCompare = (assessmentId) => {
    setCompareIds((prev) => {
      if (prev.left === assessmentId) return { ...prev, left: null };
      if (prev.right === assessmentId) return { ...prev, right: null };
      if (!prev.left) return { ...prev, left: assessmentId };
      if (!prev.right) return { ...prev, right: assessmentId };
      return { left: assessmentId, right: prev.right }; // replace left
    });
    setShowCompare(true);
  };

  const deselect = (side) => {
    setCompareIds((prev) => ({ ...prev, [side]: null }));
  };
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: assessments = [], isLoading: loadingAssessments } = useQuery({
    queryKey: ["approval-queue-assessments"],
    queryFn: () => base44.entities.Assessment.list("-updated_date", 100),
  });

  const { data: siaHolds = [], isLoading: loadingSIA } = useQuery({
    queryKey: ["approval-queue-sia"],
    queryFn: () => base44.entities.SIARecord.filter({ mode: "B_exempt", status: "in_progress" }, "-created_date", 50),
  });

  const { data: allScores = [], isLoading: loadingScores, refetch: refetchScores } = useQuery({
    queryKey: ["approval-queue-scores"],
    queryFn: () => base44.entities.Score.list("-updated_date", 200),
  });

  const pendingRerunScores = allScores.filter(s => s.rerun_status === 'pending_approval');

  const { data: users = [] } = useQuery({
    queryKey: ["all-users"],
    queryFn: async () => {
      const res = await base44.functions.invoke("manageUsers", { action: "list" });
      return res?.data?.users || [];
    },
  });

  // Build a map of email → full_name for quick lookup
  const userMap = Object.fromEntries(users.map((u) => [u.email, u.full_name || u.email]));
  const assessorUsers = users.filter((u) => u.role === "assessor" || u.role === "user");

  const pendingAssessments = assessments.filter((a) => a.status === "pending_approval" && a.assessment_type !== "Research");
  // All research assessments awaiting review — including drafts and incomplete/open ones
  const pendingResearch = assessments.filter(
    (a) => a.assessment_type === "Research" && !["research_approved", "denied"].includes(a.status)
  );
  const pendingOverrides = assessments.filter((a) => a.variance_override_status === "requested");

  const handleReturn = async (assessmentId) => {
    const { email, reason } = returnTarget[assessmentId] || {};
    if (!email || !reason?.trim()) return;
    setReturning(assessmentId);
    try {
      await base44.entities.Assessment.update(assessmentId, {
        status: "returned",
        returned_reason: reason,
        returned_at: new Date().toISOString(),
        assessor_email: email,
        authority_decision: "pending",
      });
      await base44.functions.invoke("logAction", {
        action: "returned_to_assessor",
        entity_type: "Assessment",
        entity_id: assessmentId,
        details: JSON.stringify({ reason, assessor_email: email, timestamp: new Date().toISOString() }),
      });
      toast({ title: "Assessment Returned", description: `Returned to ${userMap[email] || email} for resubmission.` });
      queryClient.invalidateQueries({ queryKey: ["approval-queue-assessments"] });
      setExpandedReturn(null);
    } catch (err) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setReturning(null);
    }
  };

  // Enrich SIA holds with assessment info
  const siaHoldsEnriched = siaHolds.map((s) => {
    const linked = assessments.find((a) => a.id === s.assessment_id);
    return { ...s, _assessment: linked };
  });

  const isLoading = loadingAssessments || loadingSIA || loadingScores;

  const handleRerunDecision = async (scoreId, action, assessmentId) => {
    setRerunActionId(scoreId + action);
    try {
      const notes = rerunAdminNotes[scoreId] || '';
      await base44.functions.invoke("handleScoreRerun", {
        action,
        scoreId,
        assessmentId,
        adminNotes: notes,
      });
      toast({ title: action === 'approve_rerun' ? 'Rerun Approved' : 'Rerun Rejected', description: action === 'approve_rerun' ? 'Scores updated and assessment progressed.' : 'Scores reverted to previous values.' });
      queryClient.invalidateQueries({ queryKey: ["approval-queue-scores"] });
      queryClient.invalidateQueries({ queryKey: ["approval-queue-assessments"] });
    } catch (err) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setRerunActionId(null);
    }
  };

  const [approvingResearch, setApprovingResearch] = useState(null);
  const [decidingId, setDecidingId] = useState(null);
  const [adminNotes, setAdminNotes] = useState({});
  const [denyingId, setDenyingId] = useState(null);
  const totalPending = pendingAssessments.length + pendingResearch.length + siaHoldsEnriched.length + pendingRerunScores.length + pendingOverrides.length;

  const handleCertificationDecision = async (assessment, decision) => {
    setDecidingId(assessment.id + decision);
    try {
      const user = await base44.auth.me();
      const now = new Date().toISOString();
      const notes = (adminNotes[assessment.id] || "").trim();
      const updates = {
        authority_decision: decision,
        authority_notes: notes || assessment.authority_notes || "",
      };
      if (decision === "approved") {
        updates.status = "certified";
        updates.license_status = "active";
        updates.certification_issued_at = now;
        // Compute & persist the certification tier from the assessment's scores
        const aScores = allScores.filter((s) => s.assessment_id === assessment.id);
        const aeaTotal = aScores.find((s) => s.form_type === "AEA")?.total ?? null;
        const aisTotal = aScores.find((s) => s.form_type === "AIS")?.total ?? null;
        const spiTotal = aScores.find((s) => s.form_type === "SPI")?.total ?? null;
        if (aeaTotal !== null && aisTotal !== null && spiTotal !== null) {
          const overrideApproved = assessment.variance_override_status === "approved";
          updates.certification_tier = getCertificationTier(aeaTotal, aisTotal, spiTotal, overrideApproved);
        }
      } else {
        // Deny requires notes so the assessor knows what to fix
        if (!notes) {
          toast({ title: "Notes required", description: "Please add notes explaining why the assessment is being denied.", variant: "destructive" });
          setDecidingId(null);
          return;
        }
        updates.status = "denied";
        updates.license_status = "inactive";
      }
      await base44.entities.Assessment.update(assessment.id, updates);
      await base44.functions.invoke("logAction", {
        action: decision === "approved" ? "certified_assessment" : "denied_assessment",
        entity_type: "Assessment",
        entity_id: assessment.id,
        details: JSON.stringify({ decidedBy: user.email, timestamp: now }),
      });
      toast({
        title: decision === "approved" ? "Assessment Certified" : "Assessment Denied",
        description: decision === "approved"
          ? `${assessment.system_product_name} has been certified.`
          : `${assessment.system_product_name} has been denied.`,
      });
      queryClient.invalidateQueries({ queryKey: ["approval-queue-assessments"] });
    } catch (err) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setDecidingId(null);
    }
  };

  const handleApproveResearch = async (assessment) => {
    setApprovingResearch(assessment.id);
    try {
      const user = await base44.auth.me();
      await base44.entities.Assessment.update(assessment.id, {
        status: "research_approved",
        authority_decision: "approved",
        research_approved_at: new Date().toISOString(),
        research_approved_by: user.email,
      });
      await base44.functions.invoke("logAction", {
        action: "approved_research_assessment",
        entity_type: "Assessment",
        entity_id: assessment.id,
        details: JSON.stringify({ approvedBy: user.email }),
      });
      toast({ title: "Research Assessment Approved", description: "It is now available in the Export Center." });
      queryClient.invalidateQueries({ queryKey: ["approval-queue-assessments"] });
    } catch (err) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setApprovingResearch(null);
    }
  };

  const handleDenyResearch = async (assessment) => {
    const notes = (adminNotes[assessment.id] || "").trim();
    if (!notes) {
      toast({ title: "Notes required", description: "Please add notes explaining why the research assessment is being denied.", variant: "destructive" });
      return;
    }
    setDenyingId(assessment.id);
    try {
      const user = await base44.auth.me();
      await base44.entities.Assessment.update(assessment.id, {
        status: "denied",
        authority_decision: "denied",
        authority_notes: notes,
      });
      await base44.functions.invoke("logAction", {
        action: "denied_research_assessment",
        entity_type: "Assessment",
        entity_id: assessment.id,
        details: JSON.stringify({ deniedBy: user.email, notes }),
      });
      toast({ title: "Research Assessment Denied", description: "Notes have been saved for the assessor to review." });
      queryClient.invalidateQueries({ queryKey: ["approval-queue-assessments"] });
    } catch (err) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setDenyingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-amber-50/20 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 p-6 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-amber-500 to-orange-600 rounded-xl flex items-center justify-center shadow-lg">
              <ClipboardCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Approval Queue</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {totalPending} item{totalPending !== 1 ? "s" : ""} pending review
                {!isAdmin && <span className="ml-2 text-xs text-amber-600 dark:text-amber-400 font-medium">· Admin approval required to act</span>}
              </p>
            </div>
          </div>
          {pendingAssessments.length >= 2 && (
            <Button
              variant={showCompare ? "default" : "outline"}
              size="sm"
              className={`gap-2 ${showCompare ? "bg-purple-600 hover:bg-purple-700 text-white" : "border-purple-300 text-purple-700 hover:bg-purple-50 dark:border-purple-600 dark:text-purple-300 dark:hover:bg-purple-900/30"}`}
              onClick={() => setShowCompare((v) => !v)}
            >
              <Columns2 className="w-4 h-4" />
              {showCompare ? "Hide Comparison" : "Compare Assessments"}
            </Button>
          )}
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <Card className="border-none shadow-md overflow-hidden">
            <CardContent className="p-0">
              <div className="bg-gradient-to-br from-amber-500 to-orange-600 p-4 text-white flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium opacity-80 mb-1">Pending Certification</p>
                  <p className="text-3xl font-bold">{pendingAssessments.length}</p>
                </div>
                <Clock className="w-8 h-8 opacity-60" />
              </div>
            </CardContent>
          </Card>
          <Card className="border-none shadow-md overflow-hidden">
            <CardContent className="p-0">
              <div className="bg-gradient-to-br from-amber-600 to-yellow-600 p-4 text-white flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium opacity-80 mb-1">Research Pending</p>
                  <p className="text-3xl font-bold">{pendingResearch.length}</p>
                </div>
                <FlaskConical className="w-8 h-8 opacity-60" />
              </div>
            </CardContent>
          </Card>
          <Card className="border-none shadow-md overflow-hidden">
            <CardContent className="p-0">
              <div className="bg-gradient-to-br from-rose-500 to-red-600 p-4 text-white flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium opacity-80 mb-1">AER Holds (SIA)</p>
                  <p className="text-3xl font-bold">{siaHoldsEnriched.length}</p>
                </div>
                <Lock className="w-8 h-8 opacity-60" />
              </div>
            </CardContent>
          </Card>
          <Card className="border-none shadow-md overflow-hidden">
            <CardContent className="p-0">
              <div className="bg-gradient-to-br from-purple-500 to-violet-600 p-4 text-white flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium opacity-80 mb-1">Score Reruns</p>
                  <p className="text-3xl font-bold">{pendingRerunScores.length}</p>
                </div>
                <RotateCcw className="w-8 h-8 opacity-60" />
              </div>
            </CardContent>
          </Card>
          <Card className="border-none shadow-md overflow-hidden">
            <CardContent className="p-0">
              <div className="bg-gradient-to-br from-amber-500 to-yellow-600 p-4 text-white flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium opacity-80 mb-1">Stability Overrides</p>
                  <p className="text-3xl font-bold">{pendingOverrides.length}</p>
                </div>
                <AlertCircle className="w-8 h-8 opacity-60" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Compare Panel */}
        {showCompare && (
          <AssessmentComparePanel
            leftId={compareIds.left}
            rightId={compareIds.right}
            userMap={userMap}
            onDeselect={(side) => {
              deselect(side);
              if (!compareIds.left && !compareIds.right) setShowCompare(false);
            }}
          />
        )}

        {/* Filter tabs */}
        <div className="flex gap-2 items-center flex-wrap">
          {[
            { key: "all", label: "All" },
            { key: "certification", label: "Certification Approvals" },
            { key: "overrides", label: `Stability Overrides${pendingOverrides.length > 0 ? ` (${pendingOverrides.length})` : ""}` },
            { key: "reruns", label: `Score Reruns${pendingRerunScores.length > 0 ? ` (${pendingRerunScores.length})` : ""}` },
            { key: "aer", label: "AER Holds" },
          ].map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                filter === f.key
                  ? "bg-indigo-600 text-white shadow"
                  : "bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="flex justify-center py-16">
            <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
          </div>
        ) : (
          <div className="space-y-4">

            {/* === Research — Pending Approval (shown ABOVE certification) === */}
            {(filter === "all" || filter === "certification") && (
              <section className="space-y-3">
                <h2 className="text-sm font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-2">
                  <FlaskConical className="w-4 h-4 text-amber-500" />
                  Research — Pending Approval
                </h2>

                {pendingResearch.length === 0 ? (
                  <Card className="border-dashed border-slate-200 dark:border-slate-700">
                    <CardContent className="py-8 text-center text-slate-400 dark:text-slate-500 text-sm">
                      No research assessments awaiting approval.
                    </CardContent>
                  </Card>
                ) : (
                  pendingResearch.map((a) => {
                    const runByEmail = a.assessor_email || a.created_by;
                    const runByName = a.researcher_full_name || userMap[runByEmail] || runByEmail;
                    const submittedAt = a.intake_completed_at || a.created_date;
                    return (
                      <Card key={a.id} className="border border-amber-300 dark:border-amber-700 bg-amber-50/60 dark:bg-amber-900/10 shadow-sm">
                        <CardContent className="p-4 space-y-3">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <FlaskConical className="w-4 h-4 text-amber-500 flex-shrink-0" />
                                <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">{a.system_product_name}</p>
                                <Badge className="bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300 text-xs border-0">Research</Badge>
                                <AssessmentStatusBadge status={a.status} />
                              </div>
                              <p className="text-sm text-slate-500 dark:text-slate-400">{a.organization_name}</p>
                              <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-slate-500 dark:text-slate-400">
                                <span className="flex items-center gap-1">
                                  <User className="w-3 h-3" /> Run by: <span className="font-semibold text-slate-600 dark:text-slate-300">{runByName}</span>
                                </span>
                                <span className="flex items-center gap-1">
                                  <ClipboardCheck className="w-3 h-3" /> Entity: <span className="font-semibold text-slate-600 dark:text-slate-300">{a.system_product_name}</span>
                                </span>
                                {submittedAt && (
                                  <span className="flex items-center gap-1">
                                    <Clock className="w-3 h-3" /> {new Date(submittedAt).toLocaleString()}
                                  </span>
                                )}
                              </div>
                              {a.researcher_school && (
                                <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 flex items-center gap-1">
                                  <GraduationCap className="w-3 h-3" /> {a.researcher_school}
                                </p>
                              )}
                              {a.status === "denied" && a.authority_notes && (
                                <div className="mt-2 p-2 bg-red-50 dark:bg-red-900/20 rounded border border-red-200 dark:border-red-700">
                                  <p className="text-xs font-semibold text-red-700 dark:text-red-300 mb-0.5">See notes:</p>
                                  <p className="text-xs text-red-600 dark:text-red-400 italic">"{a.authority_notes}"</p>
                                </div>
                              )}
                            </div>
                            <div className="flex gap-2 flex-shrink-0">
                              <Link to={`/assessment/${a.id}`}>
                                <Button size="sm" variant="outline" className="gap-1 border-slate-300 text-slate-600 dark:border-slate-600 dark:text-slate-300">
                                  View <ArrowRight className="w-3.5 h-3.5" />
                                </Button>
                              </Link>
                              {isAdmin ? (
                                <>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="border-red-400 text-red-600 hover:bg-red-50 dark:border-red-600 dark:text-red-400 dark:hover:bg-red-900/20 gap-1"
                                    disabled={denyingId === a.id}
                                    onClick={() => handleDenyResearch(a)}
                                  >
                                    {denyingId === a.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <XCircle className="w-3.5 h-3.5" />}
                                    Deny
                                  </Button>
                                  <Button
                                    size="sm"
                                    className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                                    disabled={approvingResearch === a.id}
                                    onClick={() => handleApproveResearch(a)}
                                  >
                                    {approvingResearch === a.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                                    Approve
                                  </Button>
                                </>
                              ) : (
                                <span className="text-xs text-slate-400 dark:text-slate-500 italic flex items-center gap-1 px-2">
                                  <Lock className="w-3 h-3" /> Admin only
                                </span>
                              )}
                            </div>
                          </div>

                          {isAdmin && (
                            <div className="border-t border-amber-200 dark:border-amber-700 pt-3 space-y-2">
                              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide flex items-center gap-1">
                                <Mail className="w-3.5 h-3.5 text-amber-500" /> Admin Notes for Assessor
                              </label>
                              <Textarea
                                rows={2}
                                placeholder="Notes for the assessor — what needs to be fixed (not included in the assessment itself)…"
                                value={adminNotes[a.id] || ""}
                                onChange={(e) => setAdminNotes((prev) => ({ ...prev, [a.id]: e.target.value }))}
                                className="text-sm"
                              />
                              <p className="text-xs text-slate-400 dark:text-slate-500">These notes are visible to the assessor but are not part of the assessment content.</p>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })
                )}
              </section>
            )}

            {/* === Certification Approvals === */}
            {(filter === "all" || filter === "certification") && (
              <section className="space-y-3">
                <h2 className="text-sm font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-500" />
                  Pending Certification Decisions
                </h2>

                {pendingAssessments.length === 0 ? (
                  <Card className="border-dashed border-slate-200 dark:border-slate-700">
                    <CardContent className="py-8 text-center text-slate-400 dark:text-slate-500 text-sm">
                      No assessments awaiting certification approval.
                    </CardContent>
                  </Card>
                ) : (
                  pendingAssessments.map((a) => {
                    const isExpanded = expandedReturn === a.id;
                    const target = returnTarget[a.id] || {};
                    return (
                      <Card key={a.id} className="border border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-900/10 shadow-sm hover:shadow-md transition-shadow">
                        <CardContent className="p-4 space-y-3">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <AlertCircle className="w-4 h-4 text-amber-500 flex-shrink-0" />
                                <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                                  {a.system_product_name}
                                </p>
                                <AssessmentStatusBadge status={a.status} />
                              </div>
                              <p className="text-sm text-slate-500 dark:text-slate-400">
                                {a.organization_name} · {a.assessment_type}
                              </p>
                              {a.assessor_email && (
                                <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 flex items-center gap-1">
                                  <User className="w-3 h-3" />
                                  Submitted by: <span className="font-semibold text-slate-600 dark:text-slate-300">{userMap[a.assessor_email] || a.assessor_email}</span>
                                  {userMap[a.assessor_email] && userMap[a.assessor_email] !== a.assessor_email && (
                                    <span className="text-slate-400">({a.assessor_email})</span>
                                  )}
                                </p>
                              )}
                            </div>
                            <div className="flex gap-2 flex-shrink-0">
                              <Button
                                size="sm"
                                variant="outline"
                                className={`gap-1 ${compareIds.left === a.id || compareIds.right === a.id
                                  ? "border-purple-400 bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300 dark:border-purple-600"
                                  : "border-slate-300 text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
                                }`}
                                onClick={() => { toggleCompare(a.id); }}
                              >
                                <Columns2 className="w-3.5 h-3.5" />
                                {compareIds.left === a.id || compareIds.right === a.id ? "Selected" : "Compare"}
                              </Button>
                              {isAdmin && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="border-indigo-300 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-600 dark:text-indigo-300 dark:hover:bg-indigo-900/30 gap-1"
                                  onClick={() => setExpandedReturn(isExpanded ? null : a.id)}
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  Return
                                  {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                                </Button>
                              )}
                              <Link to={`/assessment/${a.id}`}>
                                <Button size="sm" variant="outline" className="border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700 gap-1">
                                  Review <ArrowRight className="w-3.5 h-3.5" />
                                </Button>
                              </Link>
                              {isAdmin && (
                                <>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="border-red-400 text-red-600 hover:bg-red-50 dark:border-red-600 dark:text-red-400 dark:hover:bg-red-900/20 gap-1"
                                    disabled={decidingId === a.id + "denied"}
                                    onClick={() => handleCertificationDecision(a, "denied")}
                                  >
                                    {decidingId === a.id + "denied" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <XCircle className="w-3.5 h-3.5" />}
                                    Deny
                                  </Button>
                                  <Button
                                    size="sm"
                                    className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                                    disabled={decidingId === a.id + "approved"}
                                    onClick={() => handleCertificationDecision(a, "approved")}
                                  >
                                    {decidingId === a.id + "approved" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                                    Approve
                                  </Button>
                                </>
                              )}
                            </div>
                          </div>

                          {/* Inline Return Panel */}
                          {isExpanded && (
                            <div className="border-t border-amber-200 dark:border-amber-700 pt-3 space-y-3">
                              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide flex items-center gap-1">
                                <RotateCcw className="w-3.5 h-3.5 text-indigo-500" /> Return to Assessor
                              </p>
                              <div>
                                <label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">Select Assessor to Return To</label>
                                <Select
                                  value={target.email || a.assessor_email || ""}
                                  onValueChange={(val) => setReturnTarget((prev) => ({ ...prev, [a.id]: { ...prev[a.id], email: val } }))}
                                >
                                  <SelectTrigger className="h-8 text-sm">
                                    <SelectValue placeholder="Select assessor…" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {users.length === 0 && (
                                      <SelectItem value="_loading" disabled>Loading users…</SelectItem>
                                    )}
                                    {users.map((u) => (
                                      <SelectItem key={u.email} value={u.email}>
                                        {u.full_name || u.email} {u.full_name ? `(${u.email})` : ""}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                              <div>
                                <label className="text-xs text-slate-500 dark:text-slate-400 mb-1 block">Reason / Feedback (required)</label>
                                <Textarea
                                  rows={2}
                                  placeholder="Explain what needs to be addressed before resubmission…"
                                  value={target.reason || ""}
                                  onChange={(e) => setReturnTarget((prev) => ({ ...prev, [a.id]: { ...prev[a.id], reason: e.target.value } }))}
                                  className="text-sm"
                                />
                              </div>
                              <Button
                                size="sm"
                                disabled={!target.email || !target.reason?.trim() || returning === a.id}
                                onClick={() => handleReturn(a.id)}
                                className="bg-indigo-600 hover:bg-indigo-700 text-white gap-1 w-full"
                              >
                                {returning === a.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
                                Send Back to Assessor
                              </Button>
                            </div>
                          )}

                          {/* Admin Notes for Assessor */}
                          {isAdmin && (
                            <div className="border-t border-amber-200 dark:border-amber-700 pt-3 space-y-2">
                              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide flex items-center gap-1">
                                <Mail className="w-3.5 h-3.5 text-amber-500" /> Admin Notes for Assessor
                              </label>
                              <Textarea
                                rows={2}
                                placeholder="Notes for the assessor — what's wrong and what to fix (not included in the assessment itself). Required to deny."
                                value={adminNotes[a.id] || ""}
                                onChange={(e) => setAdminNotes((prev) => ({ ...prev, [a.id]: e.target.value }))}
                                className="text-sm"
                              />
                              <p className="text-xs text-slate-400 dark:text-slate-500">These notes are visible to the assessor but are not part of the assessment content. Required when denying.</p>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })
                )}
              </section>
            )}

            {/* === Stability Safeguard Override Requests === */}
            {(filter === "all" || filter === "overrides") && pendingOverrides.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-sm font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-500" />
                  Stability Safeguard Override Requests
                </h2>
                {pendingOverrides.map((a) => (
                  <OverrideApprovalCard
                    key={a.id}
                    assessment={a}
                    userMap={userMap}
                    currentUser={currentUser}
                    onDecided={() => queryClient.invalidateQueries({ queryKey: ["approval-queue-assessments"] })}
                  />
                ))}
              </section>
            )}
            {filter === "overrides" && pendingOverrides.length === 0 && (
              <Card className="border-dashed border-slate-200 dark:border-slate-700">
                <CardContent className="py-8 text-center text-slate-400 dark:text-slate-500 text-sm">
                  No stability safeguard override requests pending.
                </CardContent>
              </Card>
            )}

            {/* === Score Reruns === */}
            {(filter === "all" || filter === "reruns") && (
              <section className="space-y-3">
                <h2 className="text-sm font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-2">
                  <RotateCcw className="w-4 h-4 text-purple-500" />
                  Score Reruns — Pending Admin Approval
                </h2>
                {pendingRerunScores.length === 0 ? (
                  <Card className="border-dashed border-slate-200 dark:border-slate-700">
                    <CardContent className="py-8 text-center text-slate-400 dark:text-slate-500 text-sm">
                      No score reruns currently awaiting approval.
                    </CardContent>
                  </Card>
                ) : (
                  pendingRerunScores.map((score) => {
                    const linkedAssessment = assessments.find(a => a.id === score.assessment_id);
                    let original = {};
                    try { original = JSON.parse(score.original_score_snapshot || '{}'); } catch (_) {}
                    const isHigher = score.total > (original.total ?? score.total);
                    const isLower = score.total < (original.total ?? score.total);
                    return (
                      <Card key={score.id} className="border border-purple-200 dark:border-purple-800 bg-purple-50/50 dark:bg-purple-900/10 shadow-sm">
                        <CardContent className="p-4 space-y-3">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1 flex-wrap">
                                <RotateCcw className="w-4 h-4 text-purple-500 flex-shrink-0" />
                                <span className="font-semibold text-slate-900 dark:text-slate-100">
                                  {score.form_type} Score Rerun
                                </span>
                                <Badge className="bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300 text-xs border-0">Pending</Badge>
                                {isHigher && <Badge className="bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300 text-xs border-0">Score Increased ↑</Badge>}
                                {isLower && <Badge className="bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300 text-xs border-0">Score Decreased ↓</Badge>}
                              </div>
                              {linkedAssessment && (
                                <p className="text-sm text-slate-500 dark:text-slate-400">
                                  {linkedAssessment.system_product_name} — {linkedAssessment.organization_name}
                                </p>
                              )}
                              <div className="flex items-center gap-4 mt-2">
                                <div className="text-center">
                                  <p className="text-xs text-slate-400 dark:text-slate-500">Previous</p>
                                  <p className="text-xl font-bold text-slate-600 dark:text-slate-300">{original.total ?? "—"}</p>
                                </div>
                                <span className="text-slate-400">→</span>
                                <div className="text-center">
                                  <p className="text-xs text-slate-400 dark:text-slate-500">New</p>
                                  <p className={`text-xl font-bold ${isHigher ? 'text-red-600 dark:text-red-400' : isLower ? 'text-blue-600 dark:text-blue-400' : 'text-slate-600 dark:text-slate-300'}`}>{score.total ?? "—"}</p>
                                </div>
                              </div>
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                                <span className="font-semibold">Submitted by:</span> {score.rerun_submitted_by_email}
                                {score.rerun_submitted_at && <span> · {new Date(score.rerun_submitted_at).toLocaleDateString()}</span>}
                              </p>
                              {score.rerun_reason && (
                                <div className="mt-2 p-2 bg-white dark:bg-slate-800 rounded border border-purple-200 dark:border-purple-700">
                                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-0.5">Assessor's Reason:</p>
                                  <p className="text-xs text-slate-500 dark:text-slate-400 italic">"{score.rerun_reason}"</p>
                                </div>
                              )}
                            </div>
                            {linkedAssessment && (
                              <Link to={`/assessment/${score.assessment_id}`} className="flex-shrink-0">
                                <Button size="sm" variant="outline" className="gap-1 text-xs">
                                  View <ArrowRight className="w-3 h-3" />
                                </Button>
                              </Link>
                            )}
                          </div>

                          {isAdmin && (
                            <div className="border-t border-purple-200 dark:border-purple-700 pt-3 space-y-2">
                              <label className="text-xs text-slate-500 dark:text-slate-400">Admin Notes (optional)</label>
                              <Textarea
                                rows={2}
                                placeholder="Add notes for the assessor about your decision…"
                                value={rerunAdminNotes[score.id] || ''}
                                onChange={(e) => setRerunAdminNotes(prev => ({ ...prev, [score.id]: e.target.value }))}
                                className="text-sm"
                              />
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1 flex-1"
                                  disabled={rerunActionId === score.id + 'approve_rerun'}
                                  onClick={() => handleRerunDecision(score.id, 'approve_rerun', score.assessment_id)}
                                >
                                  {rerunActionId === score.id + 'approve_rerun' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                                  Approve Rerun
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="border-red-400 text-red-600 hover:bg-red-50 dark:border-red-600 dark:text-red-400 dark:hover:bg-red-900/20 gap-1 flex-1"
                                  disabled={rerunActionId === score.id + 'reject_rerun'}
                                  onClick={() => handleRerunDecision(score.id, 'reject_rerun', score.assessment_id)}
                                >
                                  {rerunActionId === score.id + 'reject_rerun' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <XCircle className="w-3.5 h-3.5" />}
                                  Reject & Revert
                                </Button>
                              </div>
                            </div>
                          )}
                          {!isAdmin && (
                            <p className="text-xs text-slate-400 dark:text-slate-500 italic flex items-center gap-1 pt-1 border-t border-purple-200 dark:border-purple-700">
                              <Lock className="w-3 h-3" /> Only admins can approve or reject score reruns.
                            </p>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })
                )}
              </section>
            )}

            {/* === AER Holds === */}
            {(filter === "all" || filter === "aer") && (
              <section className="space-y-3">
                <h2 className="text-sm font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-2">
                  <Lock className="w-4 h-4 text-rose-500" />
                  AER Holds — Mandatory Authority Sign-Off
                </h2>

                {siaHoldsEnriched.length === 0 ? (
                  <Card className="border-dashed border-slate-200 dark:border-slate-700">
                    <CardContent className="py-8 text-center text-slate-400 dark:text-slate-500 text-sm">
                      No SIA reports currently held for Authority review.
                    </CardContent>
                  </Card>
                ) : (
                  siaHoldsEnriched.map((s) => {
                    let aerEntry = null;
                    try { aerEntry = JSON.parse(s.aer_entries)?.[0]; } catch {}
                    return (
                      <Card key={s.id} className="border border-rose-200 dark:border-rose-800 bg-rose-50/50 dark:bg-rose-900/10 shadow-sm hover:shadow-md transition-shadow">
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <Lock className="w-4 h-4 text-rose-500 flex-shrink-0" />
                                <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                                  {s._assessment?.system_product_name ?? `Assessment ${s.assessment_id}`}
                                </p>
                                <Badge className="bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300 text-xs border-0">
                                  AER Hold
                                </Badge>
                              </div>
                              {s._assessment && (
                                <p className="text-sm text-slate-500 dark:text-slate-400">
                                  {s._assessment.organization_name} · {s._assessment.assessment_type}
                                </p>
                              )}
                              {aerEntry?.platform && (
                                <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                                  Platform: <strong>{aerEntry.platform}</strong> · Category: {aerEntry.category}
                                </p>
                              )}
                              {aerEntry?.justification && (
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 italic line-clamp-2">
                                  "{aerEntry.justification}"
                                </p>
                              )}
                              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 flex items-center gap-1">
                                <User className="w-3 h-3" />
                                Assessor: <span className="font-semibold text-slate-600 dark:text-slate-300">{userMap[s.assessor_email] || s.assessor_email}</span>
                              </p>
                            </div>
                            {s._assessment && (
                              <Link to={`/assessment/${s.assessment_id}`} className="flex-shrink-0">
                                <Button size="sm" variant="outline" className="border-rose-300 text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:border-rose-700 dark:hover:bg-rose-900/30 gap-1">
                                  View <ArrowRight className="w-3.5 h-3.5" />
                                </Button>
                              </Link>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })
                )}
              </section>
            )}

            {totalPending === 0 && filter === "all" && (
              <div className="text-center py-16 text-slate-400 dark:text-slate-500">
                <CheckCircle2 className="w-12 h-12 mx-auto mb-3 text-emerald-400" />
                <p className="font-semibold text-slate-600 dark:text-slate-300">All clear!</p>
                <p className="text-sm mt-1">No items currently require Authority action.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}