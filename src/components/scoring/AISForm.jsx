import React, { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Save, Loader2, Info, Sparkles, RotateCcw, AlertTriangle, CheckCircle2 } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import ScoreRerunModal from "./ScoreRerunModal";
import { computeAIS, getAISClassification } from "@/lib/casScoring";

const AIS_METRICS = [
  {
    key: "OAB",
    label: "Outcome Allocation Bias (OAB)",
    description: "Degree to which algorithmic outcomes are allocated inequitably across groups.",
    weight: "30%",
  },
  {
    key: "RDI",
    label: "Recommendation Disparity Index (RDI)",
    description: "Disparity in the quality and relevance of recommendations across user demographics.",
    weight: "25%",
  },
  {
    key: "IEB",
    label: "Interaction Exposure Bias (IEB)",
    description: "Bias in which content or features different user groups are exposed to via interaction patterns.",
    weight: "20%",
  },
  {
    key: "VSB",
    label: "Visibility Suppression Bias (VSB)",
    description: "Extent to which certain content or users experience unjustified visibility suppression.",
    weight: "15%",
  },
  {
    key: "TLI",
    label: "Transparency Limitation Index (TLI)",
    description: "Degree to which transparency mechanisms fail to expose algorithmic decision-making.",
    weight: "10%",
  },
];

const DEFAULT_VALUES = { OAB: 50, RDI: 50, IEB: 50, VSB: 50, TLI: 50 };

export default function AISForm({ assessmentId, assessorEmail, existingScore, onSaved }) {
  const [metrics, setMetrics] = useState(DEFAULT_VALUES);
  const [burdenGroup, setBurdenGroup] = useState("");
  const initialized = useRef(false);
  const [saving, setSaving] = useState(false);
  const [autoScoring, setAutoScoring] = useState(false);
  const [autoRationale, setAutoRationale] = useState(null);
  const [autoNarratives, setAutoNarratives] = useState({});
  const [showRerunModal, setShowRerunModal] = useState(false);
  const { toast } = useToast();

  const isPendingRerun = existingScore?.rerun_status === 'pending_approval';
  const isRejectedRerun = existingScore?.rerun_status === 'rejected_rerun';
  const isApprovedRerun = existingScore?.rerun_status === 'approved_rerun';

  useEffect(() => {
    if (existingScore && !initialized.current) {
      initialized.current = true;
      if (existingScore.scores) {
        try {
          const parsed = JSON.parse(existingScore.scores);
          if (parsed.OAB !== undefined) setMetrics(parsed);
        } catch (_) {}
      }
      if (existingScore.highest_burden_group) setBurdenGroup(existingScore.highest_burden_group);
    }
  }, [existingScore]);

  const setMetric = (key, val) => setMetrics(m => ({ ...m, [key]: val }));

  const aisScore = computeAIS(metrics);
  const classification = getAISClassification(aisScore);
  const allSignalsLow = Object.values(metrics).every(v => v < 30);

  const handleAutoScore = async () => {
    setAutoScoring(true);
    setAutoRationale(null);
    try {
      const res = await base44.functions.invoke("autoScoreAssessment", { assessment_id: assessmentId, form_type: "AIS" });
      const { scores: newScores, narratives, highest_burden_group, rationale } = res.data?.result || {};
      if (newScores?.OAB !== undefined) setMetrics(newScores);
      if (narratives) setAutoNarratives(narratives);
      if (highest_burden_group) setBurdenGroup(highest_burden_group);
      if (rationale) setAutoRationale(rationale);
      toast({ title: "AIS Auto-Scored", description: "Review sub-metric scores and save when ready." });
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
        form_type: "AIS",
        assessor_email: assessorEmail,
        scores: JSON.stringify(metrics),
        highest_burden_group: burdenGroup,
        total: aisScore,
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
      await base44.functions.invoke("logAction", { action: "saved_ais_scores", entity_type: "Score", entity_id: assessmentId });
      await base44.functions.invoke("handleScoreRerun", { action: "check_and_submit_to_approval", assessmentId });
      toast({ title: "AIS scores saved" });
      onSaved?.();
    } catch (err) {
      toast({ title: "Save failed", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const classColor = {
    red: "text-red-600 dark:text-red-400",
    amber: "text-amber-600 dark:text-amber-400",
    emerald: "text-emerald-600 dark:text-emerald-400",
  }[classification.color];

  return (
    <div className="space-y-6">
      {/* AI Auto-Score Banner */}
      <div className="flex items-start justify-between gap-3 p-3 bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700 rounded-lg">
        <div className="flex items-start gap-2 flex-1">
          <Sparkles className="w-4 h-4 text-violet-600 dark:text-violet-400 mt-0.5 flex-shrink-0" />
          <div className="text-sm text-violet-700 dark:text-violet-300">
            {autoRationale
              ? <span><strong>AI Rationale:</strong> {autoRationale}</span>
              : <span><strong>Auto-Score:</strong> CAS evaluates OAB, RDI, IEB, VSB, and TLI bias signals using the AIS weighted formula.</span>}
          </div>
        </div>
        <Button size="sm" onClick={handleAutoScore} disabled={autoScoring} className="bg-violet-600 hover:bg-violet-700 text-white text-xs h-8 flex-shrink-0">
          {autoScoring ? <><Loader2 className="w-3 h-3 animate-spin mr-1" />Scoring...</> : <><Sparkles className="w-3 h-3 mr-1" />Auto-Score</>}
        </Button>
      </div>

      {/* Formula Info */}
      <div className="flex items-start gap-2 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg text-sm text-blue-700 dark:text-blue-300">
        <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
        <div>
          <strong>AIS Formula:</strong> (0.30×OAB) + (0.25×RDI) + (0.20×IEB) + (0.15×VSB) + (0.10×TLI) — each metric scored 0–100.
          Critical fix: IF all bias signals &lt; 30, AIS floored at Moderate baseline (41).
        </div>
      </div>

      {allSignalsLow && (
        <div className="flex items-center gap-2 p-2.5 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-lg text-xs text-amber-700 dark:text-amber-300">
          <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
          All bias signals are below 30 — AIS score floored at Moderate baseline (41) per critical fix.
        </div>
      )}

      {/* Highest Burden Group */}
      <Card className="border border-slate-200 dark:border-slate-700 shadow-sm">
        <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-700">
          <CardTitle className="text-base text-slate-800 dark:text-slate-100">Highest-Burden Group</CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <Label className="text-sm text-slate-700 dark:text-slate-200 mb-1.5 block">
            Identify the user group experiencing the highest algorithmic inequity <span className="text-red-500">*</span>
          </Label>
          <Input
            placeholder="e.g. users with low digital literacy, older adults, non-native speakers..."
            value={burdenGroup}
            onChange={(e) => setBurdenGroup(e.target.value)}
          />
        </CardContent>
      </Card>

      {/* Sub-metric sliders */}
      <Card className="border border-slate-200 dark:border-slate-700 shadow-sm">
        <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-700">
          <CardTitle className="text-base text-slate-800 dark:text-slate-100">AIS Bias Signal Sub-Metrics</CardTitle>
        </CardHeader>
        <CardContent className="pt-4 space-y-8">
          {AIS_METRICS.map(({ key, label, description, weight }) => (
            <div key={key} className="space-y-2">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <Label className="text-sm font-semibold text-slate-700 dark:text-slate-200">{label}</Label>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{description}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <span className={`text-xl font-bold ${metrics[key] < 30 ? 'text-emerald-600 dark:text-emerald-400' : metrics[key] > 70 ? 'text-red-600 dark:text-red-400' : 'text-violet-600 dark:text-violet-400'}`}>
                    {metrics[key]}
                  </span>
                  <p className="text-xs text-slate-400 dark:text-slate-500">Weight: {weight}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-400 w-4">0</span>
                <Slider
                  min={0} max={100} step={1}
                  value={[metrics[key]]}
                  onValueChange={([v]) => setMetric(key, v)}
                  className="flex-1"
                />
                <span className="text-xs text-slate-400 w-8">100</span>
              </div>
              <div className="flex justify-between text-xs text-slate-400 dark:text-slate-500">
                <span>Low Inequity</span>
                <span>Moderate</span>
                <span>Significant</span>
              </div>
              {autoNarratives[key] && (
                <p className="text-xs text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-900/20 rounded p-2 mt-1 italic">
                  📋 <strong>Evidence:</strong> {autoNarratives[key]}
                </p>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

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
            <p className="text-xs mt-0.5">Scores reverted. {existingScore.admin_rerun_notes && <span>Admin notes: <em>"{existingScore.admin_rerun_notes}"</em></span>}</p>
          </div>
        </div>
      )}
      {isApprovedRerun && (
        <div className="flex items-start gap-2 p-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-300 dark:border-emerald-600 rounded-lg text-sm text-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <p className="font-semibold">Rerun Approved by Admin</p>
        </div>
      )}

      {/* Score Summary */}
      <Card className="border-violet-200 dark:border-violet-800 bg-violet-50 dark:bg-violet-900/20">
        <CardContent className="pt-5 pb-5">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <p className="text-sm font-semibold text-violet-700 dark:text-violet-300 mb-1">AIS Composite Score</p>
              <p className="text-3xl font-bold text-violet-900 dark:text-violet-100">
                {aisScore.toFixed(1)} <span className="text-base font-medium text-violet-400 dark:text-violet-500">/ 100</span>
              </p>
              <p className={`text-sm font-semibold mt-1 ${classColor}`}>{classification.label}</p>
              <p className="text-xs text-violet-400 dark:text-violet-500 mt-0.5">0–40 = Low Inequity · 41–70 = Moderate · 71–100 = Significant</p>
            </div>
            <div className="flex gap-2 flex-wrap">
              {existingScore?.id && !isPendingRerun && (
                <Button onClick={() => setShowRerunModal(true)} disabled={!burdenGroup.trim()} variant="outline"
                  className="border-amber-400 text-amber-700 hover:bg-amber-50 dark:border-amber-600 dark:text-amber-400 dark:hover:bg-amber-900/20 gap-2">
                  <RotateCcw className="w-4 h-4" /> Request Rerun
                </Button>
              )}
              {!isPendingRerun && (
                <Button onClick={handleSave} disabled={saving || !burdenGroup.trim()}
                  className="bg-violet-600 hover:bg-violet-700 text-white shadow-md">
                  {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                  Save AIS Scores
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
        formType="AIS"
        newScores={JSON.stringify(metrics)}
        newTotal={aisScore}
        newHighestBurdenGroup={burdenGroup}
        onSubmitted={onSaved}
      />
    </div>
  );
}