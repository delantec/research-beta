import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectGroup, SelectItem, SelectLabel,
  SelectTrigger, SelectValue
} from "@/components/ui/select";
import { Upload, Loader2, Zap, Globe, Sparkles } from "lucide-react";
import { PROFILE_CATEGORIES } from "@/lib/enterpriseSystemProfiles";

export default function EnterpriseIntakePanel({ onRun, onRunURL, isRunning }) {
  const [orgName, setOrgName] = useState("");
  const [systemName, setSystemName] = useState("");
  const [profile, setProfile] = useState("");
  const [file, setFile] = useState(null);
  const [url, setUrl] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!orgName || !systemName || !profile || !file) return;
    onRun({ orgName, systemName, profile, file });
  };

  const handleURLSubmit = (e) => {
    e.preventDefault();
    if (!url) return;
    onRunURL({ orgName, url });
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
            <Label className="text-slate-300 text-xs">System Profile</Label>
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
              Recognized fields: avgSessionTime, completionRate, stepsPerTask, notificationsPerHour, taskSwitchingRate, interruptionsRate, totalUsers, diversityIndex.
            </p>
          </div>

          <Button
            type="submit"
            disabled={!orgName || !systemName || !profile || !file || isRunning}
            className="w-full bg-indigo-600 hover:bg-indigo-500 text-white"
          >
            {isRunning ? (
              <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Running Pipeline...</>
            ) : (
              <>Run Enterprise CAS Pipeline</>
            )}
          </Button>
        </form>

        <div className="flex items-center gap-3 my-5">
          <div className="flex-1 h-px bg-slate-800" />
          <span className="text-[11px] uppercase tracking-wide text-slate-500">or</span>
          <div className="flex-1 h-px bg-slate-800" />
        </div>

        <form onSubmit={handleURLSubmit} className="space-y-3">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-cyan-400" />
            <Label className="text-slate-200 text-sm font-semibold">URL Auto-Score</Label>
            <Badge className="bg-violet-900/40 text-violet-300 border border-violet-700/40 text-[10px]">
              <Sparkles className="w-3 h-3 mr-1" /> Claude Opus 4.7
            </Badge>
          </div>
          <Input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com"
            className="bg-slate-950 border-slate-700 text-slate-100"
          />
          <p className="text-[11px] text-slate-500">
            Fetches the live page, extracts text, and runs the full CAS scoring via LLM — no file or profile required.
          </p>
          <Button
            type="submit"
            disabled={!url || isRunning}
            className="w-full bg-cyan-600 hover:bg-cyan-500 text-white"
          >
            {isRunning ? (
              <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Scoring URL...</>
            ) : (
              <>Run URL Auto-Score</>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}