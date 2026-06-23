import React, { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Save, Loader2, Info, Sparkles, RotateCcw, AlertTriangle, CheckCircle2 } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import ScoreRerunModal from "./ScoreRerunModal";
import { computeSPI, getSPIClassification } from "@/lib/casScoring";

const SPI_METRICS = [
  {
    key: "ERP",
    label: "Engagement Reinforcement Pressure (ERP)",
    description: "Degree to which the platform uses engagement mechanics to create compulsive participation loops.",
    weight: "30%",
  },
  {
    key: "SMP",
    label: "Social Metric Pressure (SMP)",
    description: "Pressure exerted by visible social metrics (likes, follower counts, shares) on user behavior.",
    weight: "25%",
  },
  {
    key: "NCF",
    label: "Norm Conformity Force (NCF)",
    description: "Strength of implicit or explicit forces pushing users toward socially normative behavior.",
    weight: "20%",
  },
  {
    key: "FOMO",
    label: "Fear of Missing Out Index (FOMO)",
    description: "Design features that exploit fear of missing out to drive compulsive usage.",
    weight: "15%",
  },
  {
    key: "RPI",
    label: "Reputation Pressure Index (RPI)",
    description: "Degree to which reputation mechanisms create harmful social pressure on users.",
    weight: "10%",
  },
];

const DEFAULT_VALUES = { ERP: 50, SMP: 50, NCF: 50, FOMO: 50, RPI: 50 };

export default function SPIForm({ assessmentId, assessorEmail, existingScore, onSaved }) {
  const [metrics, setMetrics] = useState(DEFAULT_VALUES);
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
    if (existingScore?.scores && !initialized.current) {
      initialized.current = true;
      try {
        const parsed = JSON.parse(existingScore.scores);
        if (parsed.ERP !== undefined) setMetrics(parsed);
      } catch (_) {}
    }
  }, [existingScore]);

  const setMetric = (key, val) => setMetrics(m => ({ ...m, [key]: val }));

  const spiScore = computeSPI(metrics);
  const classification = getSPIClassification(spiScore);
  const capActive = metrics.ERP < 40 && metrics.SMP < 40;

  const handleAutoScore = async () => {
    setAutoScoring(true);
    setAutoRationale(null);
    try {
      const res = await base44.functions.invoke("autoScoreAssessment", { assessment_id: assessmentId, form_type: "SPI" });
      const { scores: newScores, narratives, rationale } = res.data?.result || {};
      if (newScores?.ERP !== undefined) setMetrics(newScores);
      if (narratives) setAutoNarratives(narratives);
      if (rationale) setAutoRationale(rationale);
      toast({ title: "SPI Auto-Scored", description: "Review sub-metric scores and save when ready." });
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
        form_type: "SPI",
        assessor_email: assessorEmail,
        scores: JSON.stringify(metrics),
        total: spiScore,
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
      await base44.functions.invoke("logAction", { action: "saved_spi_scores", entity_type: "Score", entity_id: assessmentId });
      await base44.functions.invoke("handleScoreRerun", { action: "check_and_submit_to_approval", assessmentId });
      toast({ title: "SPI scores saved" });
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
      <div className="flex items-start justify-between gap-3 p-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-700 rounded-lg">
        <div className="flex items-start gap-2 flex-1">
          <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 flex-shrink-0" />
          <div className="text-sm text-emerald-700 dark:text-emerald-300">
            {autoRationale
              ? <span><strong>AI Rationale:</strong> {autoRationale}</span>
              : <span><strong>Auto-Score:</strong> AI evaluates ERP, SMP, NCF, FOMO, and RPI pressure signals using the SPI weighted formula.</span>}
          </div>
        </div>
        <Button size="sm" onClick={handleAutoScore} disabled={autoScoring} className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-8 flex-shrink-0">
          {autoScoring ? <><Loader2 className="w-3 h-3 animate-spin mr-1" />Scoring...</> : <><Sparkles className="w-3 h-3 mr-1" />Auto-Score</>}
        </Button>
      </div>

      {/* Formula Info */}
      <div className="flex items-start gap-2 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg text-sm text-blue-700 dark:text-blue-300">
        <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
        <div>
          <strong>SPI Formula:</strong> (0.30×ERP) + (0.25×SMP) + (0.20×NCF) + (0.15×FOMO) + (0.10×RPI) — each metric scored 0–100.
          Critical fix: IF ERP &lt; 40 AND SMP &lt; 40, SPI is capped at Moderate (≤70).
        </div>
      </div>

      {capActive && (
        <div className="flex items-center gap-2 p-2.5 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-lg text-xs text-blue-700 dark:text-blue-300">
          <Info className="w-3.5 h-3.5 flex-shrink-0" />
          ERP and SMP are both below 40 — SPI capped at Moderate (70) per critical fix.
        </div>
      )}

      {/* Sub-metric sliders */}
      <Card className="border border-slate-200 dark:border-slate-700 shadow-sm">
        <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-700">
          <CardTitle className="text-base text-slate-800 dark:text-slate-100">SPI Pressure Signal Sub-Metrics</CardTitle>
        </CardHeader>
        <CardContent className="pt-4 space-y-8">
          {SPI_METRICS.map(({ key, label, description, weight }) => (
            <div key={key} className="space-y-2">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <Label className="text-sm font-semibold text-slate-700 dark:text-slate-200">{label}</Label>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{description}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <span className={`text-xl font-bold ${metrics[key] <= 40 ? 'text-emerald-600 dark:text-emerald-400' : metrics[key] > 70 ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'}`}>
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
                <span>Low Pressure</span>
                <span>Moderate</span>
                <span>High Coercive</span>
              </div>
              {autoNarratives[key] && (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 rounded p-2 mt-1 italic">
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
      <Card className="border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20">
        <CardContent className="pt-5 pb-5">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300 mb-1">SPI Composite Score</p>
              <p className="text-3xl font-bold text-emerald-900 dark:text-emerald-100">
                {spiScore.toFixed(1)} <span className="text-base font-medium text-emerald-400 dark:text-emerald-500">/ 100</span>
              </p>
              <p className={`text-sm font-semibold mt-1 ${classColor}`}>{classification.label}</p>
              {spiScore <= 5 && (
                <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 mt-1 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> 0 = No pressure detected (compliant — not a failure)
                </p>
              )}
              <p className="text-xs text-emerald-400 dark:text-emerald-500 mt-0.5">0–40 = Low Pressure (compliant) · 41–70 = Moderate · 71–100 = High Coercive</p>
            </div>
            <div className="flex gap-2 flex-wrap">
              {existingScore?.id && !isPendingRerun && (
                <Button onClick={() => setShowRerunModal(true)} variant="outline"
                  className="border-amber-400 text-amber-700 hover:bg-amber-50 dark:border-amber-600 dark:text-amber-400 dark:hover:bg-amber-900/20 gap-2">
                  <RotateCcw className="w-4 h-4" /> Request Rerun
                </Button>
              )}
              {!isPendingRerun && (
                <Button onClick={handleSave} disabled={saving}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-md">
                  {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                  Save SPI Scores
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
        formType="SPI"
        newScores={JSON.stringify(metrics)}
        newTotal={spiScore}
        onSubmitted={onSaved}
      />
    </div>
  );
}