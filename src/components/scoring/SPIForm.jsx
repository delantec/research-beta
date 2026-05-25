import React, { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Save, Loader2, Info, Sparkles } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

const ITEMS = [
  "A plain-language summary of attentional demands is published.",
  "Users can access a simplified interface or reduced-load mode.",
  "A user-facing accessibility statement addresses cognitive load.",
  "The system has undergone attentional usability testing.",
  "Findings from attentional testing are documented and acted upon.",
  "There is a named role responsible for attentional design governance.",
  "Attentional design standards are included in internal style guides.",
  "Notifications are opt-in or easily managed by the user.",
  "Dark patterns that exploit attentional vulnerabilities are absent.",
  "User research includes participants with varied attentional profiles.",
  "The system provides clear exit paths from high-demand flows.",
  "There is a documented process for handling attentional harm complaints.",
  "The system's attentional design is reviewed on a regular cycle.",
  "Attentional equity is embedded in the product roadmap.",
];

export default function SPIForm({ assessmentId, assessorEmail, existingScore, onSaved }) {
  const [scores, setScores] = useState(() =>
    Object.fromEntries(ITEMS.map((_, i) => [i, null]))
  );
  const initialized = useRef(false);
  const [saving, setSaving] = useState(false);
  const [autoScoring, setAutoScoring] = useState(false);
  const [autoRationale, setAutoRationale] = useState(null);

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
      const res = await base44.functions.invoke("autoScoreAssessment", { assessment_id: assessmentId, form_type: "SPI" });
      const { scores: newScores, rationale } = res.data?.result || {};
      if (newScores) setScores(newScores);
      if (rationale) setAutoRationale(rationale);
      toast({ title: "SPI Auto-Scored", description: "Review scores and save when ready." });
    } catch (err) {
      toast({ title: "Auto-score failed", description: err.message, variant: "destructive" });
    } finally {
      setAutoScoring(false);
    }
  };

  const allAnswered = ITEMS.every((_, i) => scores[i] !== null && scores[i] !== undefined);
  const total = allAnswered ? ITEMS.reduce((sum, _, i) => sum + scores[i], 0) : null;

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        assessment_id: assessmentId,
        form_type: "SPI",
        assessor_email: assessorEmail,
        scores: JSON.stringify(scores),
        total: total ?? 0,
        saved_at: new Date().toISOString(),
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
      await base44.functions.invoke("logAction", {
        action: "saved_spi_scores",
        entity_type: "Score",
        entity_id: assessmentId,
      });
      toast({ title: "SPI scores saved" });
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
      <div className="flex items-start justify-between gap-3 p-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-700 rounded-lg">
        <div className="flex items-start gap-2 flex-1">
          <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 flex-shrink-0" />
          <div className="text-sm text-emerald-700 dark:text-emerald-300">
            {autoRationale ? <span><strong>AI Rationale:</strong> {autoRationale}</span> : <span><strong>Auto-Score:</strong> AI evaluates all 14 SPI safeguard items (0=Absent, 1=Partial, 2=Present) based on the system evidence.</span>}
          </div>
        </div>
        <Button size="sm" onClick={handleAutoScore} disabled={autoScoring} className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-8 flex-shrink-0">
          {autoScoring ? <><Loader2 className="w-3 h-3 animate-spin mr-1" />Scoring...</> : <><Sparkles className="w-3 h-3 mr-1" />Auto-Score</>}
        </Button>
      </div>
      <div className="flex items-start gap-2 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg text-sm text-blue-700 dark:text-blue-300">
        <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
        Score each item 0–2. Totals are calculated automatically. The platform does not interpret scores.
      </div>

      <Card className="border border-slate-200 dark:border-slate-700 shadow-sm">
        <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-700">
          <CardTitle className="text-base text-slate-800 dark:text-slate-100">SPI Items</CardTitle>
        </CardHeader>
        <CardContent className="pt-4 space-y-6">
          {ITEMS.map((item, i) => {
            const val = scores[i];
            const LABELS = ["0 — Absent", "1 — Partial", "2 — Present"];
            return (
              <div key={i} className="space-y-2">
                <div className="flex items-start justify-between gap-4">
                  <Label className="text-sm text-slate-700 dark:text-slate-200 leading-snug flex-1">
                    <span className="font-semibold text-slate-400 dark:text-slate-500 mr-2">{i + 1}.</span>{item}
                  </Label>
                  <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400 w-8 text-center flex-shrink-0">
                    {val ?? "—"}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-400 dark:text-slate-500 w-4">0</span>
                  <Slider
                    min={0} max={2} step={1}
                    value={val !== null && val !== undefined ? [val] : [0]}
                    onValueChange={([v]) => setScore(i, v)}
                    className="flex-1"
                  />
                  <span className="text-xs text-slate-400 dark:text-slate-500 w-4">2</span>
                </div>
                {val !== null && val !== undefined && (
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">{LABELS[val]}</p>
                )}
                {(val === null || val === undefined) && (
                  <p className="text-xs text-amber-500">Not yet scored</p>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* Totals */}
      <Card className="border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20">
        <CardContent className="pt-5 pb-5">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300 mb-1">SPI Total Score</p>
              <p className="text-3xl font-bold text-emerald-900 dark:text-emerald-100">{total ?? "—"} <span className="text-base font-medium text-emerald-400 dark:text-emerald-500">/ 28</span></p>
              <p className="text-xs text-emerald-500 dark:text-emerald-400 mt-1">{allAnswered ? "All items scored" : `${ITEMS.filter((_, i) => scores[i] !== null && scores[i] !== undefined).length} / ${ITEMS.length} scored`}</p>
            </div>
            <Button onClick={handleSave} disabled={saving || !allAnswered}
              className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-md">
              {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
              Save SPI Scores
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}