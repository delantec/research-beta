import React, { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Save, Loader2, Info, Cpu, RotateCcw, AlertTriangle, CheckCircle2 } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import ScoreRerunModal from "./ScoreRerunModal";
import { computeAEA, getDomainClassification } from "@/lib/casScoring";

const AEA_METRICS = [
  { key: "NotificationPressure", label: "Notification Pressure", description: "Volume and urgency of push notifications designed to pull users back to the platform." },
  { key: "InfiniteScroll", label: "Infinite Scroll", description: "Presence and intensity of bottomless feed mechanics that remove natural stopping cues." },
  { key: "VariableRewards", label: "Variable Rewards", description: "Unpredictable reward intervals (likes, content) that create compulsive checking behavior." },
  { key: "EngagementLoops", label: "Engagement Loops", description: "Designed feedback loops that cycle users back into platform interactions." },
];

const LEVELS = [
  { value: 0, label: "None" },
  { value: 20, label: "Minimal" },
  { value: 40, label: "Low" },
  { value: 60, label: "Moderate" },
  { value: 80, label: "High" },
  { value: 100, label: "Severe" },
];

const DEFAULT_VALUES = { NotificationPressure: 0, InfiniteScroll: 0, VariableRewards: 0, EngagementLoops: 0 };

function levelLabel(v) {
  return LEVELS.find(l => l.value === v)?.label ?? v;
}

export default function AEAForm({ assessmentId, assessorEmail, existingScore, onSaved }) {
  const [metrics, setMetrics] = useState(DEFAULT_VALUES);
  const initialized = useRef(false);
  const [saving, setSaving] = useState(false);
  const [autoScoring, setAutoScoring] = useState(false);
  const [autoRationale, setAutoRationale] = useState(null);
  const [showRerunModal, setShowRerunModal] = useState(false);
  const { toast } = useToast();

  const isPendingRerun = existingScore?.rerun_status === 'pending_approval';
  const isRejectedRerun = existingScore?.rerun_status === 'rejected_rerun';
  const isApprovedRerun = existingScore?.rerun_status === 'approved_rerun';

  useEffect(() => {
    if (existingScore?.scores && !initialized.current) {
      initialized.current = true;
      try {
        const parsed = JSON.parse(existingScore.scores);
        if (parsed.NotificationPressure !== undefined) setMetrics(parsed);
      } catch (_) {}
    }
  }, [existingScore]);

  const setMetric = (key, val) => setMetrics(m => ({ ...m, [key]: val }));
  const aeaScore = computeAEA(metrics);
  const classification = getDomainClassification(aeaScore);

  const handleAutoScore = async () => {
    setAutoScoring(true);
    setAutoRationale(null);
    try {
      const res = await base44.functions.invoke("autoScoreAssessment", { assessment_id: assessmentId, form_type: "AEA" });
      const { scores: newScores, rationale } = res.data?.result || {};
      if (newScores?.NotificationPressure !== undefined) setMetrics(newScores);
      if (rationale) setAutoRationale(rationale);
      toast({ title: "AEA Auto-Scored", description: "Review indicators and save when ready." });
    } catch (err) {
      toast({ title: "Auto-score failed", description: err.message, variant: "destructive" });
    } finally {
      setAutoScoring(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        assessment_id: assessmentId,
        form_type: "AEA",
        assessor_email: assessorEmail,
        scores: JSON.stringify(metrics),
        total: parseFloat(aeaScore.toFixed(2)),
        dimension_averages: JSON.stringify(metrics),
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
      await base44.functions.invoke("handleScoreRerun", { action: "check_and_submit_to_approval", assessmentId });
      toast({ title: "AEA scores saved" });
      onSaved?.();
    } catch (err) {
      toast({ title: "Save failed", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const classColorMap = { emerald: "text-emerald-600 dark:text-emerald-400", green: "text-green-600 dark:text-green-400", amber: "text-amber-600 dark:text-amber-400", orange: "text-orange-600 dark:text-orange-400", red: "text-red-600 dark:text-red-400" };
  const classColor = classColorMap[classification.color] ?? "text-slate-600";

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3 p-3 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-700 rounded-lg">
        <div className="flex items-start gap-2 flex-1">
          <Cpu className="w-4 h-4 text-indigo-600 dark:text-indigo-400 mt-0.5 flex-shrink-0" />
          <div className="text-sm text-indigo-700 dark:text-indigo-300">
            {autoRationale ? <span><strong>C.A.S. Algorithm Rationale:</strong> {autoRationale}</span>
              : <span><strong>Auto-Score:</strong> C.A.S. Algorithm evaluates Notification Pressure, Infinite Scroll, Variable Rewards, and Engagement Loops.</span>}
          </div>
        </div>
        <Button size="sm" onClick={handleAutoScore} disabled={autoScoring} className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs h-8 flex-shrink-0">
          {autoScoring ? <><Loader2 className="w-3 h-3 animate-spin mr-1" />Scoring...</> : <><Cpu className="w-3 h-3 mr-1" />Auto-Score</>}
        </Button>
      </div>

      <div className="flex items-start gap-2 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg text-sm text-blue-700 dark:text-blue-300">
        <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
        <div><strong>AEA Formula:</strong> (NotificationPressure + InfiniteScroll + VariableRewards + EngagementLoops) ÷ 4 — each indicator: 0=None · 20=Minimal · 40=Low · 60=Moderate · 80=High · 100=Severe</div>
      </div>

      <Card className="border border-slate-200 dark:border-slate-700 shadow-sm">
        <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-700">
          <CardTitle className="text-base text-slate-800 dark:text-slate-100">AEA Indicators — Attention Extraction</CardTitle>
        </CardHeader>
        <CardContent className="pt-4 space-y-8">
          {AEA_METRICS.map(({ key, label, description }) => (
            <div key={key} className="space-y-2">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <Label className="text-sm font-semibold text-slate-700 dark:text-slate-200">{label}</Label>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{description}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <span className="text-xl font-bold text-indigo-600 dark:text-indigo-400">{metrics[key]}</span>
                  <p className="text-xs text-slate-400 dark:text-slate-500">{levelLabel(metrics[key])}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-400 w-6">0</span>
                <Slider min={0} max={100} step={20} value={[metrics[key]]} onValueChange={([v]) => setMetric(key, v)} className="flex-1" />
                <span className="text-xs text-slate-400 w-10">100</span>
              </div>
              <div className="flex justify-between text-xs text-slate-400 dark:text-slate-500 px-6">
                <span>None</span><span>Minimal</span><span>Low</span><span>Moderate</span><span>High</span><span>Severe</span>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {isPendingRerun && (
        <div className="flex items-start gap-2 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-300 dark:border-amber-600 rounded-lg text-sm text-amber-800 dark:text-amber-300">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <div><p className="font-semibold">Rerun Pending Admin Approval</p><p className="text-xs mt-0.5">Reason: <em>"{existingScore.rerun_reason}"</em></p></div>
        </div>
      )}
      {isRejectedRerun && (
        <div className="flex items-start gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-300 dark:border-red-600 rounded-lg text-sm text-red-800 dark:text-red-300">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <div><p className="font-semibold">Rerun Rejected</p><p className="text-xs mt-0.5">{existingScore.admin_rerun_notes && <span>Admin notes: <em>"{existingScore.admin_rerun_notes}"</em></span>}</p></div>
        </div>
      )}
      {isApprovedRerun && (
        <div className="flex items-start gap-2 p-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-300 dark:border-emerald-600 rounded-lg text-sm text-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" /><p className="font-semibold">Rerun Approved by Admin</p>
        </div>
      )}

      <Card className="border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-900/20">
        <CardContent className="pt-5 pb-5">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <p className="text-sm font-semibold text-indigo-700 dark:text-indigo-300 mb-1">AEA Domain Score</p>
              <p className="text-3xl font-bold text-indigo-900 dark:text-indigo-100">{aeaScore.toFixed(1)} <span className="text-base font-medium text-indigo-400">/100</span></p>
              <p className={`text-sm font-semibold mt-1 ${classColor}`}>{classification.label}</p>
              <p className="text-xs text-indigo-400 mt-0.5">0–19=Minimal · 20–39=Low · 40–59=Moderate · 60–79=Elevated · 80–89=Severe · 90–100=Critical</p>
            </div>
            <div className="flex gap-2 flex-wrap">
              {existingScore?.id && !isPendingRerun && (
                <Button onClick={() => setShowRerunModal(true)} variant="outline" className="border-amber-400 text-amber-700 hover:bg-amber-50 dark:border-amber-600 dark:text-amber-400 gap-2">
                  <RotateCcw className="w-4 h-4" /> Request Rerun
                </Button>
              )}
              {!isPendingRerun && (
                <Button onClick={handleSave} disabled={saving} className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-md">
                  {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />} Save AEA
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <ScoreRerunModal open={showRerunModal} onClose={() => setShowRerunModal(false)} existingScore={existingScore} formType="AEA" newScores={JSON.stringify(metrics)} newTotal={aeaScore} newDimensionAverages={JSON.stringify(metrics)} onSubmitted={onSaved} />
    </div>
  );
}