import React, { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Save, Loader2, Info, Sparkles } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

const QUESTIONS = [
  "The system's attentional demands differ significantly across user groups.",
  "Users with lower digital literacy face disproportionate cognitive burden.",
  "Users with disabilities encounter additional attentional friction.",
  "Non-native speakers are exposed to higher linguistic processing loads.",
  "Older users face interface elements that increase attentional strain.",
  "Users on low-bandwidth connections experience degraded attentional experiences.",
  "The highest-burden group is identifiable through current analytics or research.",
  "Design decisions have been tested with the highest-burden group.",
  "Feedback from the highest-burden group has informed interface changes.",
  "The system has no mechanism to adapt to user-specific attentional needs.",
  "Attentional inequity is acknowledged in the system's governance documentation.",
  "There is an active plan to reduce attentional inequity within the next cycle.",
];

export default function AISForm({ assessmentId, assessorEmail, existingScore, onSaved }) {
  const [scores, setScores] = useState(() =>
    Object.fromEntries(QUESTIONS.map((_, i) => [i, null]))
  );
  const [burdenGroup, setBurdenGroup] = useState("");
  const initialized = useRef(false);
  const [saving, setSaving] = useState(false);
  const [autoScoring, setAutoScoring] = useState(false);
  const [autoRationale, setAutoRationale] = useState(null);

  useEffect(() => {
    if (existingScore && !initialized.current) {
      initialized.current = true;
      if (existingScore.scores) setScores(JSON.parse(existingScore.scores));
      if (existingScore.highest_burden_group) setBurdenGroup(existingScore.highest_burden_group);
    }
  }, [existingScore]);
  const { toast } = useToast();

  const setScore = (idx, val) => setScores((s) => ({ ...s, [idx]: val }));

  const handleAutoScore = async () => {
    setAutoScoring(true);
    setAutoRationale(null);
    try {
      const res = await base44.functions.invoke("autoScoreAssessment", { assessment_id: assessmentId, form_type: "AIS" });
      const { scores: newScores, highest_burden_group, rationale } = res.data?.result || {};
      if (newScores) setScores(newScores);
      if (highest_burden_group) setBurdenGroup(highest_burden_group);
      if (rationale) setAutoRationale(rationale);
      toast({ title: "AIS Auto-Scored", description: "Review scores and save when ready." });
    } catch (err) {
      toast({ title: "Auto-score failed", description: err.message, variant: "destructive" });
    } finally {
      setAutoScoring(false);
    }
  };

  const allAnswered = QUESTIONS.every((_, i) => scores[i] !== null && scores[i] !== undefined);
  const total = allAnswered ? QUESTIONS.reduce((sum, _, i) => sum + scores[i], 0) : null;

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        assessment_id: assessmentId,
        form_type: "AIS",
        assessor_email: assessorEmail,
        scores: JSON.stringify(scores),
        highest_burden_group: burdenGroup,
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
        action: "saved_ais_scores",
        entity_type: "Score",
        entity_id: assessmentId,
      });
      toast({ title: "AIS scores saved" });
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
      <div className="flex items-start justify-between gap-3 p-3 bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700 rounded-lg">
        <div className="flex items-start gap-2 flex-1">
          <Sparkles className="w-4 h-4 text-violet-600 dark:text-violet-400 mt-0.5 flex-shrink-0" />
          <div className="text-sm text-violet-700 dark:text-violet-300">
            {autoRationale ? <span><strong>AI Rationale:</strong> {autoRationale}</span> : <span><strong>Auto-Score:</strong> AI analyzes the system to complete all 12 AIS questions and identify the highest-burden group.</span>}
          </div>
        </div>
        <Button size="sm" onClick={handleAutoScore} disabled={autoScoring} className="bg-violet-600 hover:bg-violet-700 text-white text-xs h-8 flex-shrink-0">
          {autoScoring ? <><Loader2 className="w-3 h-3 animate-spin mr-1" />Scoring...</> : <><Sparkles className="w-3 h-3 mr-1" />Auto-Score</>}
        </Button>
      </div>
      <div className="flex items-start gap-2 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg text-sm text-blue-700 dark:text-blue-300">
        <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
        Score each question 0–5. Totals are calculated automatically. The platform does not interpret scores.
      </div>

      {/* Highest Burden Group */}
      <Card className="border border-slate-200 dark:border-slate-700 shadow-sm">
        <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-700">
          <CardTitle className="text-base text-slate-800 dark:text-slate-100">Highest-Burden Group</CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <Label className="text-sm text-slate-700 dark:text-slate-200 mb-1.5 block">
            Identify the user group experiencing the highest attentional burden <span className="text-red-500">*</span>
          </Label>
          <Input
            placeholder="e.g. users with low digital literacy, older adults, non-native speakers..."
            value={burdenGroup}
            onChange={(e) => setBurdenGroup(e.target.value)}
          />
        </CardContent>
      </Card>

      {/* Questions */}
      <Card className="border border-slate-200 dark:border-slate-700 shadow-sm">
        <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-700">
          <CardTitle className="text-base text-slate-800 dark:text-slate-100">AIS Questions</CardTitle>
        </CardHeader>
        <CardContent className="pt-4 space-y-6">
          {QUESTIONS.map((q, i) => {
            const val = scores[i];
            return (
              <div key={i} className="space-y-2">
                <div className="flex items-start justify-between gap-4">
                  <Label className="text-sm text-slate-700 dark:text-slate-200 leading-snug flex-1">
                    <span className="font-semibold text-slate-400 dark:text-slate-500 mr-2">{i + 1}.</span>{q}
                  </Label>
                  <span className="text-lg font-bold text-violet-600 dark:text-violet-400 w-8 text-center flex-shrink-0">
                    {val ?? "—"}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-400 dark:text-slate-500 w-4">0</span>
                  <Slider
                    min={0} max={5} step={1}
                    value={val !== null && val !== undefined ? [val] : [0]}
                    onValueChange={([v]) => setScore(i, v)}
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

      {/* Totals */}
      <Card className="border-violet-200 dark:border-violet-800 bg-violet-50 dark:bg-violet-900/20">
        <CardContent className="pt-5 pb-5">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <p className="text-sm font-semibold text-violet-700 dark:text-violet-300 mb-1">AIS Total Score</p>
              <p className="text-3xl font-bold text-violet-900 dark:text-violet-100">{total ?? "—"} <span className="text-base font-medium text-violet-400 dark:text-violet-500">/ 60</span></p>
              <p className="text-xs text-violet-500 dark:text-violet-400 mt-1">{allAnswered ? "All questions answered" : `${QUESTIONS.filter((_, i) => scores[i] !== null && scores[i] !== undefined).length} / ${QUESTIONS.length} answered`}</p>
            </div>
            <Button onClick={handleSave} disabled={saving || !allAnswered || !burdenGroup.trim()}
              className="bg-violet-600 hover:bg-violet-700 text-white shadow-md">
              {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
              Save AIS Scores
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}