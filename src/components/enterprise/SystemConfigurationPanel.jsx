import React, { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from "@/components/ui/select";
import { Settings2, Loader2 } from "lucide-react";
import { calculateCAS, systemProfiles } from "@/lib/enterpriseCASv2";
import { TIER_COLORS } from "@/lib/enterpriseCAS";

const PIPELINE_STAGES = [
  "Ingesting input",
  "Extracting signals",
  "Normalizing variables",
  "Computing ASM",
  "Computing SIA",
  "Finalizing CAS & Tier",
];

const USER_VOLUMES = [
  { value: "Below 100", label: "Below 100" },
  { value: "100-1000", label: "100–1,000" },
  { value: "1000-10000", label: "1,000–10,000" },
  { value: "10000-100000", label: "10,000–100,000" },
  { value: "100000+", label: "100,000+" },
];

const SESSION = ["Short", "Moderate", "Long"];
const NOTIFICATIONS = ["Low", "Moderate", "High"];
const COMPLEXITY = ["Simple", "Moderate", "Complex"];

export default function SystemConfigurationPanel({ intake, onRunPipeline, isRunning }) {
  const systemTypes = Object.keys(systemProfiles);
  const [systemType, setSystemType] = useState(systemTypes[0]);
  const [userVolume, setUserVolume] = useState("1000-10000");
  const [manualUsers, setManualUsers] = useState("");
  const [session, setSession] = useState("Moderate");
  const [notifications, setNotifications] = useState("Moderate");
  const [complexity, setComplexity] = useState("Moderate");
  const [stageIdx, setStageIdx] = useState(0);

  useEffect(() => {
    if (!isRunning) { setStageIdx(0); return; }
    setStageIdx(0);
    const t = setInterval(() => {
      setStageIdx((i) => (i < PIPELINE_STAGES.length - 1 ? i + 1 : i));
    }, 1200);
    return () => clearInterval(t);
  }, [isRunning]);

  const result = useMemo(() => {
    try {
      return calculateCAS(
        systemType,
        { session, notifications, complexity },
        userVolume,
        manualUsers ? Number(manualUsers) : null
      );
    } catch {
      return null;
    }
  }, [systemType, session, notifications, complexity, userVolume, manualUsers]);

  const tierClass = result ? (TIER_COLORS[result.Tier] || "bg-slate-200 text-slate-800") : "";

  const intakeReady = !!(intake?.orgName && intake?.systemName && (intake?.file || intake?.url));
  const canRun = intakeReady && !!result && !isRunning;
  const progress = isRunning ? Math.min(95, ((stageIdx + 1) / PIPELINE_STAGES.length) * 100) : 0;

  const handleRun = () => {
    if (!canRun) return;
    onRunPipeline?.({
      systemConfig: {
        systemType,
        userVolume,
        manualUsers: manualUsers ? Number(manualUsers) : null,
        session,
        notifications,
        complexity,
        result,
      },
    });
  };

  return (
    <Card className="bg-slate-900/50 border-slate-800">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-slate-100">
          <Settings2 className="w-5 h-5 text-violet-400" /> System Configuration
          <Badge className="ml-2 bg-violet-900/40 text-violet-300 border border-violet-700/40 text-[10px]">
            V2.1 Engine
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Inputs */}
        <div className="space-y-4">
          <div>
            <Label className="text-slate-300 text-xs">System Type</Label>
            <Select value={systemType} onValueChange={setSystemType}>
              <SelectTrigger className="bg-slate-950 border-slate-700 text-slate-100">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-80">
                {systemTypes.map((t) => (
                  <SelectItem key={t} value={t}>{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-slate-300 text-xs">User Volume</Label>
              <Select value={userVolume} onValueChange={setUserVolume}>
                <SelectTrigger className="bg-slate-950 border-slate-700 text-slate-100">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {USER_VOLUMES.map((v) => (
                    <SelectItem key={v.value} value={v.value}>{v.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-slate-300 text-xs">Manual User Count (optional)</Label>
              <Input
                type="number"
                value={manualUsers}
                onChange={(e) => setManualUsers(e.target.value)}
                placeholder="e.g. 4200"
                className="bg-slate-950 border-slate-700 text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label className="text-slate-300 text-xs">Session Length</Label>
              <Select value={session} onValueChange={setSession}>
                <SelectTrigger className="bg-slate-950 border-slate-700 text-slate-100"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {SESSION.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-slate-300 text-xs">Notifications</Label>
              <Select value={notifications} onValueChange={setNotifications}>
                <SelectTrigger className="bg-slate-950 border-slate-700 text-slate-100"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {NOTIFICATIONS.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-slate-300 text-xs">Task Complexity</Label>
              <Select value={complexity} onValueChange={setComplexity}>
                <SelectTrigger className="bg-slate-950 border-slate-700 text-slate-100"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {COMPLEXITY.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Results */}
        <div className="space-y-3">
          {result ? (
            <>
              <div className="flex items-center justify-between p-4 bg-slate-950 border border-slate-800 rounded-lg">
                <div>
                  <p className="text-[11px] text-slate-500 uppercase">CAS Score</p>
                  <p className="text-4xl font-bold text-slate-100 tabular-nums">{result.CAS_Score}</p>
                </div>
                <Badge className={`${tierClass} border text-sm px-3 py-1`}>{result.Tier}</Badge>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-slate-950 border border-slate-800 rounded-lg">
                  <p className="text-[11px] text-slate-500 uppercase">ASM Score</p>
                  <p className="text-2xl font-semibold text-slate-100 tabular-nums">{result.ASM_Score}</p>
                </div>
                <div className="p-3 bg-slate-950 border border-slate-800 rounded-lg">
                  <p className="text-[11px] text-slate-500 uppercase">SIA Score</p>
                  <p className="text-2xl font-semibold text-slate-100 tabular-nums">{result.SIA_Score}</p>
                </div>
              </div>
              <div className="p-3 bg-slate-950 border border-slate-800 rounded-lg">
                <p className="text-[11px] text-slate-500 uppercase mb-2">Computed Variables</p>
                <div className="grid grid-cols-5 gap-2 text-center">
                  {["AL", "EI", "CS", "DI", "AB"].map((k) => (
                    <div key={k} className="bg-slate-900 border border-slate-800 rounded p-2">
                      <p className="text-[10px] text-slate-500">{k}</p>
                      <p className="text-sm font-semibold text-slate-100 tabular-nums">
                        {result.Computed[k].toFixed(2)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="p-6 bg-slate-950 border border-slate-800 rounded-lg text-center text-sm text-slate-500">
              Select a system type to compute scores.
            </div>
          )}
        </div>

        {/* Run Pipeline */}
        <div className="lg:col-span-2 space-y-3 pt-2 border-t border-slate-800">
          {!intakeReady && (
            <p className="text-[11px] text-amber-400">
              Complete the New Assessment section (Organization, System/Product, and a URL or file) to enable the pipeline.
            </p>
          )}
          <Button
            type="button"
            onClick={handleRun}
            disabled={!canRun}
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
        </div>
      </CardContent>
    </Card>
  );
}