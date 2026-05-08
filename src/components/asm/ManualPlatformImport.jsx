/**
 * ManualPlatformImport — Task 2
 * Allows an assessor to manually add a social media platform or URL.
 * Each imported platform gets a full panel with ASM scoring + SIA findings.
 * Panels persist in SocialPressureInput with platform="Custom".
 */
import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Plus, Globe, Loader2, Save, Play } from "lucide-react";
import { calculateAPI, API_RISK_LEVEL, ASM_REGULATION_LEVEL, BEHAVIOR_LABELS, runCASSimulation, getZeroPlatformValues } from "@/lib/casASM";
import SIAPanelFindings from "@/components/sia/SIAPanelFindings";
import { useToast } from "@/components/ui/use-toast";

function CustomPlatformCard({ record, onSaved }) {
  const { toast } = useToast();
  const [values, setValues] = useState({
    content_frequency: record.content_frequency || 0,
    algorithmic_amplification: record.algorithmic_amplification || 0,
    emotional_salience: record.emotional_salience || 0,
    engagement_velocity: record.engagement_velocity || 0,
    feedback_intensity: record.feedback_intensity || 0,
    platform: "Custom",
  });
  const [simulationResults, setSimulationResults] = useState(null);
  const [running, setRunning] = useState(false);
  const [saving, setSaving] = useState(false);

  const api = calculateAPI(values);
  const risk = API_RISK_LEVEL(api);

  const handleChange = (field, val) => {
    setValues((prev) => ({ ...prev, [field]: val[0] ?? val }));
    setSimulationResults(null);
  };

  const handleRunSimulation = async () => {
    setRunning(true);
    const results = runCASSimulation([values], 5);
    setSimulationResults(results);

    try {
      const last = results[0].cycles[results[0].cycles.length - 1];
      await base44.entities.ASMScore.create({
        platform: "Website",
        snapshot_label: record.website_label || record.website_url,
        safeguard_activation_frequency: last.safeguard_activation_frequency,
        attention_load_volatility: last.attention_load_volatility,
        recovery_score: last.recovery_score,
        asm_behaviors: JSON.stringify(last.behaviors),
        asm_score: last.asm_score,
        attention_pressure_index: last.api,
        cas_cycle: last.cycle,
      });
      toast({ title: "Simulation complete", description: `ASM score: ${last.asm_score}` });
    } catch (e) {
      toast({ title: "Simulation error", description: e.message, variant: "destructive" });
    }
    setRunning(false);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await base44.entities.SocialPressureInput.update(record.id, {
        ...values,
        attention_pressure_index: api,
      });
      toast({ title: "Panel saved" });
      onSaved?.();
    } catch (e) {
      toast({ title: "Save failed", description: e.message, variant: "destructive" });
    }
    setSaving(false);
  };

  return (
    <div className={`rounded-xl border p-4 ${risk.bg} transition-all duration-300 space-y-4`}>
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Globe className="w-5 h-5 text-indigo-500 flex-shrink-0" />
          <div className="min-w-0">
            <p className="font-bold text-slate-800 dark:text-slate-100 text-sm truncate">
              {record.website_label || "Custom Platform"}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{record.website_url || "Manually imported"}</p>
            <Badge className="mt-1 text-xs bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300">Custom Import</Badge>
          </div>
        </div>
        <div className="text-right flex-shrink-0">
          <div className={`text-2xl font-bold ${risk.color}`}>{api}</div>
          <Badge className={`text-xs ${risk.color} bg-transparent border-current`}>{risk.label}</Badge>
        </div>
      </div>

      {/* API bar */}
      <div>
        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1 uppercase tracking-wider">
          Attention Pressure Index (API)
        </div>
        <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2">
          <div
            className={`h-2 rounded-full transition-all duration-500 ${
              api < 25 ? "bg-emerald-500" : api < 50 ? "bg-yellow-500" : api < 75 ? "bg-orange-500" : "bg-red-500"
            }`}
            style={{ width: `${api}%` }}
          />
        </div>
      </div>

      {/* Sliders */}
      <div className="space-y-3">
        {[
          { key: "content_frequency", label: "Content Frequency", max: 100, unit: "/hr" },
          { key: "algorithmic_amplification", label: "Algorithmic Amplification", max: 10 },
          { key: "emotional_salience", label: "Emotional Salience", max: 10 },
          { key: "engagement_velocity", label: "Engagement Velocity", max: 10 },
          { key: "feedback_intensity", label: "Feedback Intensity", max: 10 },
        ].map(({ key, label, max, unit }) => (
          <div key={key}>
            <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400 mb-1">
              <span>{label}</span>
              <span className="font-semibold">{values[key]}{unit || ""}</span>
            </div>
            <Slider
              value={[values[key]]}
              min={0}
              max={max}
              step={0.5}
              onValueChange={(v) => handleChange(key, v)}
              className="w-full"
            />
          </div>
        ))}
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        <Button
          size="sm"
          className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white"
          onClick={handleRunSimulation}
          disabled={running}
        >
          {running ? <><Loader2 className="w-4 h-4 mr-1 animate-spin" /> Running…</> : <><Play className="w-4 h-4 mr-1" /> Simulate</>}
        </Button>
        <Button size="sm" variant="outline" onClick={handleSave} disabled={saving}>
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
        </Button>
      </div>

      {/* Inline sim result */}
      {simulationResults && (() => {
        const last = simulationResults[0]?.cycles?.slice(-1)[0];
        if (!last) return null;
        const asmLevel = ASM_REGULATION_LEVEL(last.asm_score);
        return (
          <div className="bg-white/70 dark:bg-slate-800/70 rounded-xl p-3 space-y-2 border border-slate-200 dark:border-slate-700">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Simulation Result</p>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <div className={`text-lg font-bold ${API_RISK_LEVEL(last.api).color}`}>{last.api}</div>
                <div className="text-xs text-slate-400">API</div>
              </div>
              <div>
                <div className={`text-lg font-bold ${asmLevel.color}`}>{last.asm_score}</div>
                <div className="text-xs text-slate-400">ASM</div>
              </div>
              <div>
                <div className="text-lg font-bold text-slate-700 dark:text-slate-200">{last.recovery_score}</div>
                <div className="text-xs text-slate-400">Recovery</div>
              </div>
            </div>
            <Badge className={`text-xs w-full justify-center ${asmLevel.color} bg-transparent border-current`}>
              {asmLevel.label}
            </Badge>
            {last.behaviors.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {last.behaviors.map((b) => (
                  <span key={b} className="text-xs bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-full">
                    {BEHAVIOR_LABELS[b]}
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      })()}

      {/* SIA Findings — identical structure to all other panels */}
      <SIAPanelFindings platform="Website" apiScore={api} />
    </div>
  );
}

export default function ManualPlatformImport({ onImported }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [saving, setSaving] = useState(false);

  const handleAdd = async () => {
    if (!name.trim()) return;
    setSaving(true);
    const zeros = getZeroPlatformValues();
    try {
      await base44.entities.SocialPressureInput.create({
        platform: "Website",
        website_label: name.trim(),
        website_url: url.trim() || null,
        content_frequency: zeros.content_frequency,
        algorithmic_amplification: zeros.algorithmic_amplification,
        emotional_salience: zeros.emotional_salience,
        engagement_velocity: zeros.engagement_velocity,
        feedback_intensity: zeros.feedback_intensity,
        attention_pressure_index: 0,
        snapshot_label: "manual-import",
      });
      toast({ title: "Platform added", description: `"${name.trim()}" panel created.` });
      setName("");
      setUrl("");
      setOpen(false);
      onImported?.();
    } catch (e) {
      toast({ title: "Failed to add", description: e.message, variant: "destructive" });
    }
    setSaving(false);
  };

  return (
    <div>
      {!open ? (
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 px-4 py-2 border-2 border-dashed border-indigo-300 dark:border-indigo-700 rounded-xl text-sm text-indigo-600 dark:text-indigo-400 hover:border-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors w-full justify-center"
        >
          <Plus className="w-4 h-4" /> Add Platform or Site Manually
        </button>
      ) : (
        <div className="p-4 border border-indigo-200 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-900/20 rounded-xl space-y-3">
          <p className="text-sm font-bold text-indigo-700 dark:text-indigo-300">Add Platform / Website</p>
          <div className="space-y-2">
            <div className="space-y-1">
              <Label className="text-xs">Platform or Organization Name <span className="text-red-500">*</span></Label>
              <Input placeholder="e.g. LinkedIn, MyGov Portal, Custom App" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">URL <span className="text-slate-400">(optional)</span></Label>
              <Input placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} />
            </div>
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={handleAdd} disabled={saving || !name.trim()} className="bg-indigo-600 hover:bg-indigo-700 text-white">
              {saving ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Plus className="w-4 h-4 mr-1" />}
              Add Panel
            </Button>
            <Button size="sm" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </div>
      )}
    </div>
  );
}

export { CustomPlatformCard };