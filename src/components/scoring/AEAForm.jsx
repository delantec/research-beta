import React, { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Save, Loader2, Info, Sparkles, RotateCcw, AlertTriangle, CheckCircle2 } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import ScoreRerunModal from "./ScoreRerunModal";

const DIMENSIONS = [
  {
    name: "Attention Load",
    questions: [
      "The system presents only information relevant to the current user task.",
      "Visual clutter or competing elements are minimised on each screen.",
      "The interface avoids simultaneous audio, motion, and text cues.",
      "Content density is calibrated to the user's context and device.",
    ],
  },
  {
    name: "Cognitive Continuity",
    questions: [
      "Users can resume interrupted tasks without loss of context.",
      "Navigation paths are consistent and predictable across sessions.",
      "System state changes are clearly communicated to the user.",
      "Error recovery is straightforward and does not require restarting flows.",
    ],
  },
  {
    name: "Attentional Equity",
    questions: [
      "The design accommodates users with varied attention capacities.",
      "No design feature disproportionately burdens a specific user group.",
      "Adjustable pacing or reading modes are available where relevant.",
      "Notifications and interruptions are controllable by the user.",
    ],
  },
  {
    name: "Transparency of Demand",
    questions: [
      "The system accurately signals the effort required to complete each task.",
      "Time estimates or progress indicators are displayed where appropriate.",
      "Users are informed before entering high-demand interaction sequences.",
      "Consent mechanisms are simple, not buried in attention-intensive flows.",
    ],
  },
];

// Flatten all questions with dimension index for grouping
const ALL_QUESTIONS = DIMENSIONS.flatMap((dim, di) =>
  dim.questions.map((q, qi) => ({ dim: di, dimName: dim.name, qi, text: q, idx: di * 4 + qi }))
);

export default function AEAForm({ assessmentId, assessorEmail, existingScore, onSaved }) {
  const [scores, setScores] = useState(() =>
    Object.fromEntries(ALL_QUESTIONS.map((q) => [q.idx, null]))
  );
  const initialized = useRef(false);
  const [saving, setSaving] = useState(false);
  const [autoScoring, setAutoScoring] = useState(false);
  const [autoRationale, setAutoRationale] = useState(null);
  const [showRerunModal, setShowRerunModal] = useState(false);

  const isPendingRerun = existingScore?.rerun_status === 'pending_approval';
  const isRejectedRerun = existingScore?.rerun_status === 'rejected_rerun';
  const isApprovedRerun = existingScore?.rerun_status === 'approved_rerun';

  useEffect(() => {
    if (existingScore?.scores && !initialized.current) {
      initialized.current = true;
      setScores(JSON.parse(existingScore.scores));
    }
  }, [existingScore]);
  const { toast } = useToast();

  const setScore = (idx, val) => setScores((s) => ({ ...s, [idx]: val }));

  const handleAutoScore = async () => {
    setAutoScoring(true);
    setAutoRationale(null);
    try {
      const res = await base44.functions.invoke("autoScoreAssessment", { assessment_id: assessmentId, form_type: "AEA" });
      const { scores: newScores, rationale } = res.data?.result || {};
      if (newScores) setScores(newScores);
      if (rationale) setAutoRationale(rationale);
      toast({ title: "AEA Auto-Scored", description: "Review scores and save when ready." });
    } catch (err) {
      toast({ title: "Auto-score failed", description: err.message, variant: "destructive" });
    } finally {
      setAutoScoring(false);
    }
  };

  const dimAverages = DIMENSIONS.map((_, di) => {
    const qs = ALL_QUESTIONS.filter((q) => q.dim === di);
    const vals = qs.map((q) => scores[q.idx]).filter((v) => v !== null && v !== undefined);
    if (vals.length === 0) return null;
    return +(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2);
  });

  const allAnswered = ALL_QUESTIONS.every((q) => scores[q.idx] !== null && scores[q.idx] !== undefined);
  const total = allAnswered
    ? +ALL_QUESTIONS.reduce((sum, q) => sum + scores[q.idx], 0).toFixed(2)
    : null;

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        assessment_id: assessmentId,
        form_type: "AEA",
        assessor_email: assessorEmail,
        scores: JSON.stringify(scores),
        total: total ?? 0,
        dimension_averages: JSON.stringify(dimAverages),
        saved_at: new Date().toISOString(),
        rerun_status: 'none',
      };
      if (existingScore?.id) {
        await base44.entities.Score.update(existingScore.id, payload);
      } else {
        await base44.entities.Score.create(payload);
        const current = await base44.entities.Assessment.get(assessmentId);
        if (current.status === "intake_complete") {
          await base44.entities.Assessment.update(assessmentId, { status: "scoring" });
        }
      }
      await base44.functions.invoke("logAction", { action: "saved_aea_scores", entity_type: "Score", entity_id: assessmentId });
      // Auto-submit to approval queue if all 3 forms are complete
      await base44.functions.invoke("handleScoreRerun", { action: "check_and_submit_to_approval", assessmentId });
      toast({ title: "AEA scores saved" });
      onSaved?.();
    } catch (err) {
      toast({ title: "Save failed", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* AI Auto-Score Banner */}
      <div className="flex items-start justify-between gap-3 p-3 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-700 rounded-lg">
        <div className="flex items-start gap-2 flex-1">
          <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400 mt-0.5 flex-shrink-0" />
          <div className="text-sm text-indigo-700 dark:text-indigo-300">
            {autoRationale ? <span><strong>AI Rationale:</strong> {autoRationale}</span> : <span><strong>Auto-Score:</strong> AI analyzes the crawled system using the official ASM framework to complete all 16 questions.</span>}
          </div>
        </div>
        <Button size="sm" onClick={handleAutoScore} disabled={autoScoring} className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs h-8 flex-shrink-0">
          {autoScoring ? <><Loader2 className="w-3 h-3 animate-spin mr-1" />Scoring...</> : <><Sparkles className="w-3 h-3 mr-1" />Auto-Score</>}
        </Button>
      </div>
      {/* Notice */}
      <div className="flex items-start gap-2 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg text-sm text-blue-700 dark:text-blue-300">
        <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
        Score each question 1–5. Totals are calculated automatically. The platform does not interpret scores.
      </div>

      {DIMENSIONS.map((dim, di) => (
        <Card key={dim.name} className="border border-slate-200 dark:border-slate-700 shadow-sm">
          <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-700">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base text-slate-800 dark:text-slate-100">{dim.name}</CardTitle>
              <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-900/40 px-2 py-1 rounded-full">
                Avg: {dimAverages[di] !== null ? dimAverages[di] : "—"}
              </span>
            </div>
          </CardHeader>
          <CardContent className="pt-4 space-y-6">
            {dim.questions.map((q, qi) => {
              const idx = di * 4 + qi;
              const val = scores[idx];
              return (
                <div key={idx} className="space-y-2">
                  <div className="flex items-start justify-between gap-4">
                    <Label className="text-sm text-slate-700 dark:text-slate-200 leading-snug flex-1">
                      <span className="font-semibold text-slate-400 dark:text-slate-500 mr-2">{idx + 1}.</span>
                      {q}
                    </Label>
                    <span className="text-lg font-bold text-indigo-600 dark:text-indigo-400 w-8 text-center flex-shrink-0">
                      {val ?? "—"}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-slate-400 dark:text-slate-500 w-4">1</span>
                    <Slider
                      min={1} max={5} step={1}
                      value={val !== null && val !== undefined ? [val] : [1]}
                      onValueChange={([v]) => setScore(idx, v)}
                      className="flex-1"
                    />
                    <span className="text-xs text-slate-400 dark:text-slate-500 w-4">5</span>
                  </div>
                  {(val === null || val === undefined) && (
                    <p className="text-xs text-amber-500">Not yet scored</p>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      ))}

      {/* Rerun status banners */}
      {isPendingRerun && (
        <div className="flex items-start gap-2 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-300 dark:border-amber-600 rounded-lg text-sm text-amber-800 dark:text-amber-300">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Rerun Pending Admin Approval</p>
            <p className="text-xs mt-0.5">Scores are locked until an admin reviews this rerun request. Reason: <em>"{existingScore.rerun_reason}"</em></p>
          </div>
        </div>
      )}
      {isRejectedRerun && (
        <div className="flex items-start gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-300 dark:border-red-600 rounded-lg text-sm text-red-800 dark:text-red-300">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Rerun Rejected</p>
            <p className="text-xs mt-0.5">Scores reverted to previous values. {existingScore.admin_rerun_notes && <span>Admin notes: <em>"{existingScore.admin_rerun_notes}"</em></span>}</p>
          </div>
        </div>
      )}
      {isApprovedRerun && (
        <div className="flex items-start gap-2 p-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-300 dark:border-emerald-600 rounded-lg text-sm text-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <p className="font-semibold">Rerun Approved by Admin</p>
        </div>
      )}

      {/* Totals Summary */}
      <Card className="border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-900/20">
        <CardContent className="pt-5 pb-5">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <p className="text-sm font-semibold text-indigo-700 dark:text-indigo-300 mb-1">AEA Total Score</p>
              <p className="text-3xl font-bold text-indigo-900 dark:text-indigo-100">{total ?? "—"} <span className="text-base font-medium text-indigo-400 dark:text-indigo-500">/ 80</span></p>
              <p className="text-xs text-indigo-500 dark:text-indigo-400 mt-1">{allAnswered ? "All questions answered" : `${ALL_QUESTIONS.filter(q => scores[q.idx] !== null && scores[q.idx] !== undefined).length} / ${ALL_QUESTIONS.length} answered`}</p>
            </div>
            <div className="flex gap-2 flex-wrap">
              {existingScore?.id && !isPendingRerun && (
                <Button onClick={() => setShowRerunModal(true)} disabled={!allAnswered} variant="outline"
                  className="border-amber-400 text-amber-700 hover:bg-amber-50 dark:border-amber-600 dark:text-amber-400 dark:hover:bg-amber-900/20 gap-2">
                  <RotateCcw className="w-4 h-4" /> Request Rerun
                </Button>
              )}
              {!isPendingRerun && (
                <Button onClick={handleSave} disabled={saving || !allAnswered}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-md">
                  {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                  Save AEA Scores
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <ScoreRerunModal
        open={showRerunModal}
        onClose={() => setShowRerunModal(false)}
        existingScore={existingScore}
        formType="AEA"
        newScores={JSON.stringify(scores)}
        newTotal={total ?? 0}
        newDimensionAverages={JSON.stringify(dimAverages)}
        onSubmitted={onSaved}
      />
    </div>
  );
}