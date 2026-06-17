import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectGroup, SelectItem, SelectLabel,
  SelectTrigger, SelectValue
} from "@/components/ui/select";
import { Upload, Loader2, Zap } from "lucide-react";
import { PROFILE_CATEGORIES } from "@/lib/enterpriseSystemProfiles";
import { Progress } from "@/components/ui/progress";

const PIPELINE_STAGES = [
  "Ingesting input",
  "Extracting signals",
  "Normalizing variables",
  "Computing ASM",
  "Computing SIA",
  "Finalizing CAS & Tier",
];

export default function EnterpriseIntakePanel({ onRun, onRunURL, isRunning }) {
  const [orgName, setOrgName] = useState("");
  const [systemName, setSystemName] = useState("");
  const [profile, setProfile] = useState("");
  const [file, setFile] = useState(null);
  const [url, setUrl] = useState("");
  const [stageIdx, setStageIdx] = useState(0);

  useEffect(() => {
    if (!isRunning) { setStageIdx(0); return; }
    setStageIdx(0);
    const t = setInterval(() => {
      setStageIdx((i) => (i < PIPELINE_STAGES.length - 1 ? i + 1 : i));
    }, 1200);
    return () => clearInterval(t);
  }, [isRunning]);

  const canSubmit = !!file || !!url;
  const progress = isRunning ? Math.min(95, ((stageIdx + 1) / PIPELINE_STAGES.length) * 100) : 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    if (file) {
      onRun({ orgName, systemName, profile, file });
    } else if (url) {
      onRunURL({ orgName, url });
    }
  };

  return (
    <Card className="bg-slate-900/50 border-slate-800">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-slate-100">
          <Zap className="w-5 h-5 text-indigo-400" /> New Assessment
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <Label className="text-slate-300 text-xs">Organization</Label>
              <Input
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder="Acme Health Network"
                className="bg-slate-950 border-slate-700 text-slate-100"
              />
            </div>
            <div>
              <Label className="text-slate-300 text-xs">System / Product</Label>
              <Input
                value={systemName}
                onChange={(e) => setSystemName(e.target.value)}
                placeholder="Patient Portal v3"
                className="bg-slate-950 border-slate-700 text-slate-100"
              />
            </div>
          </div>

          <div>
            <Label className="text-slate-300 text-xs">System Profile (optional for URL)</Label>
            <Select value={profile} onValueChange={setProfile}>
              <SelectTrigger className="bg-slate-950 border-slate-700 text-slate-100">
                <SelectValue placeholder="Choose a system profile..." />
              </SelectTrigger>
              <SelectContent className="max-h-80">
                {PROFILE_CATEGORIES.map((cat) => (
                  <SelectGroup key={cat.label}>
                    <SelectLabel>{cat.label}</SelectLabel>
                    {cat.profiles.map((p) => (
                      <SelectItem key={p} value={p}>{p}</SelectItem>
                    ))}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="text-slate-300 text-xs">URL</Label>
            <Input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com"
              className="bg-slate-950 border-slate-700 text-slate-100"
            />
          </div>

          <div>
            <Label className="text-slate-300 text-xs">Data File (CSV or JSON)</Label>
            <div className="flex items-center gap-3 mt-1">
              <label className="flex-1 flex items-center gap-2 px-3 py-2 bg-slate-950 border border-slate-700 rounded-md cursor-pointer hover:border-indigo-500 transition-colors">
                <Upload className="w-4 h-4 text-slate-400" />
                <span className="text-xs text-slate-300 truncate">
                  {file ? file.name : "Select a .csv or .json file..."}
                </span>
                <input
                  type="file"
                  accept=".csv,.json,application/json,text/csv"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Provide a URL or a data file — Auto-Score will use whichever is supplied.
            </p>
          </div>

          <Button
            type="submit"
            disabled={!canSubmit || isRunning}
            className="w-full bg-indigo-600 hover:bg-indigo-500 text-white"
          >
            {isRunning ? (
              <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Running Enterprise Pipeline...</>
            ) : (
              <>Run Enterprise Pipeline</>
            )}
          </Button>

          {isRunning && (
            <div className="space-y-2 p-3 bg-slate-950 border border-slate-800 rounded-lg">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-medium">
                  Stage {stageIdx + 1} of {PIPELINE_STAGES.length}: {PIPELINE_STAGES[stageIdx]}
                </span>
                <span className="text-indigo-400 tabular-nums">{Math.round(progress)}%</span>
              </div>
              <Progress value={progress} className="h-2 bg-slate-800" />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {PIPELINE_STAGES.map((s, i) => (
                  <span
                    key={s}
                    className={`text-[10px] px-2 py-0.5 rounded border ${
                      i < stageIdx
                        ? "bg-emerald-900/30 border-emerald-700/40 text-emerald-300"
                        : i === stageIdx
                        ? "bg-indigo-900/40 border-indigo-600/50 text-indigo-200 animate-pulse"
                        : "bg-slate-900 border-slate-800 text-slate-500"
                    }`}
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}
        </form>
      </CardContent>
    </Card>
  );
}