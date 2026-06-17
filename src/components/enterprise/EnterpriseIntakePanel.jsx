import React, { useState } from "react";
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

export default function EnterpriseIntakePanel({ onRun, isRunning }) {
  const [orgName, setOrgName] = useState("");
  const [systemName, setSystemName] = useState("");
  const [profile, setProfile] = useState("");
  const [file, setFile] = useState(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!orgName || !systemName || !profile || !file) return;
    onRun({ orgName, systemName, profile, file });
  };

  return (
    <Card className="bg-slate-900/50 border-slate-800">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-slate-100">
          <Zap className="w-5 h-5 text-indigo-400" /> Quick Access · New Enterprise Run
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
      </CardContent>
    </Card>
  );
}