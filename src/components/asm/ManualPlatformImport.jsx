/**
 * ManualPlatformImport — Task 2
 * Allows an assessor to manually add a social media platform or URL.
 * Each imported platform gets a full panel with ASM scoring + SIA findings.
 * Panels persist in SocialPressureInput with platform="Custom".
 */
import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Plus, Globe, Loader2, Save, Play, RefreshCw, Trash2 } from "lucide-react";
import { calculateAPI, API_RISK_LEVEL, ASM_REGULATION_LEVEL, BEHAVIOR_LABELS, runCASSimulation, getZeroPlatformValues } from "@/lib/casASM";
import { mapCrawlerDataToCAS } from "@/lib/crawlerToCAS";
import SIAPanelFindings from "@/components/sia/SIAPanelFindings";
import { useToast } from "@/components/ui/use-toast";
import { getContentFrequencyColor, getAPIColor, getMetricColor } from "@/lib/colorUtils";

// Parse crawler_metrics from the record and derive CAS values if present
function deriveValuesFromRecord(record) {
  // If crawler_metrics already stored, use them
  if (record.crawler_metrics) {
    try {
      const metrics = JSON.parse(record.crawler_metrics);
      // Reconstruct signals shape for mapCrawlerDataToCAS
      const crawlerData = {
        pages_crawled: metrics.pages_crawled ?? 0,
        has_robots_txt: metrics.has_robots_txt ?? false,
        has_sitemap: metrics.has_sitemap ?? false,
        pages: [],
      };
      const signals = {
        total: metrics.total_signals ?? 0,
        aea: Array(metrics.aea_signals ?? 0).fill({}),
        ais: Array(metrics.ais_signals ?? 0).fill({}),
        spi: Array(metrics.spi_signals ?? 0).fill({}),
      };
      const derived = mapCrawlerDataToCAS(crawlerData, signals);
      return { ...derived, platform: "Website" };
    } catch {}
  }
  // Fallback: use stored numeric values if already non-zero
  if (record.content_frequency > 0 || record.algorithmic_amplification > 0) {
    return {
      content_frequency: record.content_frequency || 0,
      algorithmic_amplification: record.algorithmic_amplification || 0,
      emotional_salience: record.emotional_salience || 0,
      engagement_velocity: record.engagement_velocity || 0,
      feedback_intensity: record.feedback_intensity || 0,
      platform: "Website",
    };
  }
  return { content_frequency: 0, algorithmic_amplification: 0, emotional_salience: 0, engagement_velocity: 0, feedback_intensity: 0, platform: "Website" };
}

function CustomPlatformCard({ record, onSaved }) {
  const { toast } = useToast();
  const [values, setValues] = useState(() => deriveValuesFromRecord(record));
  const [metrics, setMetrics] = useState(() => {
    try { return record.crawler_metrics ? JSON.parse(record.crawler_metrics) : null; } catch { return null; }
  });
  const [simulationResults, setSimulationResults] = useState(null);
  const [running, setRunning] = useState(false);
  const [crawling, setCrawling] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const api = calculateAPI(values);
  const risk = API_RISK_LEVEL(api);

  // Derive current ASM score from latest simulation result for SIA auto-population
  const lastSimCycle = simulationResults?.[0]?.cycles?.slice(-1)[0];
  const currentAsmScore = lastSimCycle?.asm_score;

  const handleChange = (field, val) => {
    setValues((prev) => ({ ...prev, [field]: val[0] ?? val }));
    setSimulationResults(null);
  };

  // Fetch public HTML for the URL and populate sliders from the crawl result
  const handleCrawlAndPopulate = async () => {
    if (!record.website_url) {
      toast({ title: "No URL set", description: "Add a URL to this platform to crawl it.", variant: "destructive" });
      return;
    }
    setCrawling(true);
    try {
      const response = await base44.functions.invoke("crawlWebsite", {
        url: record.website_url,
        depth_mode: "unlimited",
      });
      const crawlResult = response.data;
      // crawlWebsite returns: { origin, pages_crawled, pages, robots_txt, sitemap_xml, ... }
      const crawlerData = {
        pages_crawled: crawlResult?.pages_crawled ?? crawlResult?.pages?.length ?? 0,
        has_robots_txt: !!crawlResult?.robots_txt,
        has_sitemap: !!crawlResult?.sitemap_xml,
        pages: crawlResult?.pages ?? [],
      };
      // Signal detection from lib/signalDetection — run client-side from extracted text
      const allText = (crawlResult?.pages ?? []).map((p) => p.extracted_text || "").join(" ");
      const detectedSignals = { aea: [], ais: [], spi: [], total: 0 };

      const derived = mapCrawlerDataToCAS(crawlerData, detectedSignals);
      const newValues = { ...derived, platform: "Website" };
      setValues(newValues);
      setSimulationResults(null);

      // Parse and store metrics for display
      const parsedMetrics = JSON.parse(derived.crawler_metrics);
      setMetrics(parsedMetrics);

      // Persist back to DB so next load auto-populates
      await base44.entities.SocialPressureInput.update(record.id, {
        ...newValues,
        attention_pressure_index: calculateAPI(newValues),
        crawler_metrics: derived.crawler_metrics,
      });

      toast({ title: "Site crawled", description: `${parsedMetrics.pages_crawled} pages · ${parsedMetrics.total_signals} signals detected. Sliders populated.` });
    } catch (e) {
      toast({ title: "Crawl failed", description: e.message, variant: "destructive" });
    }
    setCrawling(false);
  };

  const handleRunSimulation = async () => {
    // If URL exists but no crawl data yet, auto-crawl first
    if (record.website_url && !metrics) {
      await handleCrawlAndPopulate();
    }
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
      toast({ title: "ASM Models complete", description: `ASM score: ${last.asm_score}` });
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

  const handleDelete = async () => {
    if (!window.confirm(`Delete "${record.website_label || 'Custom Platform'}"?`)) return;
    setDeleting(true);
    try {
      await base44.entities.SocialPressureInput.delete(record.id);
      toast({ title: "Deleted", description: `${record.website_label || 'Custom Platform'} removed.` });
      onSaved?.();
    } catch (e) {
      toast({ title: "Delete failed", description: e.message, variant: "destructive" });
    }
    setDeleting(false);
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
            className={`h-2 rounded-full transition-all duration-500 ${getAPIColor(api).bar}`}
            style={{ width: `${api}%` }}
          />
        </div>
      </div>

      {/* Crawl button — fetch public HTML and populate sliders */}
      {record.website_url && (
        <Button
          size="sm"
          variant="outline"
          className="w-full text-xs"
          onClick={handleCrawlAndPopulate}
          disabled={crawling || running}
        >
          {crawling ? <><Loader2 className="w-3 h-3 mr-1 animate-spin" /> Crawling site…</> : <><RefreshCw className="w-3 h-3 mr-1" /> Pull Data from Site</>}
        </Button>
      )}

      {/* Crawler-derived metrics chips */}
      {metrics && (
        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            { label: "Pages", value: metrics.pages_crawled },
            { label: "Signals", value: metrics.total_signals },
            { label: "AEA/AIS/SPI", value: `${metrics.aea_signals}/${metrics.ais_signals}/${metrics.spi_signals}` },
          ].map(({ label, value }) => (
            <div key={label} className="bg-white/60 dark:bg-slate-800/60 rounded-lg p-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Sliders */}
      <div className="space-y-3">
        {[
          { key: "content_frequency", label: "Content Frequency", max: 100, unit: "/hr" },
          { key: "algorithmic_amplification", label: "Algorithmic Amplification", max: 10 },
          { key: "emotional_salience", label: "Emotional Salience", max: 10 },
          { key: "engagement_velocity", label: "Engagement Velocity", max: 10 },
          { key: "feedback_intensity", label: "Feedback Intensity", max: 10 },
        ].map(({ key, label, max, unit }) => {
          const color = key === "content_frequency"
            ? getContentFrequencyColor(values[key])
            : getMetricColor(values[key]);
          return (
          <div key={key}>
            <div className={`flex justify-between text-xs mb-1 ${color.color}`}>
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
          );
        })}
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        <Button
          size="sm"
          className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white"
          onClick={handleRunSimulation}
          disabled={running}
        >
          {running ? <><Loader2 className="w-4 h-4 mr-1 animate-spin" /> Running…</> : <><Play className="w-4 h-4 mr-1" /> Run ASM Models</>}
        </Button>
        <Button size="sm" variant="outline" onClick={handleSave} disabled={saving}>
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="text-red-600 hover:text-red-700 hover:border-red-300 border-red-200"
          onClick={handleDelete}
          disabled={deleting}
          title="Delete this platform"
        >
          {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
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

      {/* SIA Findings — algorithmically scored from API, ASM, behaviors, and crawler signals */}
      <SIAPanelFindings
        platform="Website"
        apiScore={api}
        asmScore={currentAsmScore}
        behaviors={lastSimCycle?.behaviors ?? []}
        crawlerMetrics={metrics}
      />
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