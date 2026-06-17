import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Globe, Loader2, Sparkles, AlertCircle } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { TIER_COLORS } from "@/lib/enterpriseCAS";

export default function EnterpriseURLScorePanel({ onScored }) {
  const [orgName, setOrgName] = useState("");
  const [url, setUrl] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const handleScore = async (e) => {
    e.preventDefault();
    setError(null);
    setResult(null);
    setIsRunning(true);
    try {
      // 1. Create a stub Assessment to link the LLM result to
      const stub = await base44.entities.Assessment.create({
        organization_name: orgName || new URL(url).hostname,
        system_product_name: url,
        system_type: "Website",
        primary_url: url,
        assessment_type: "Pilot",
        scope_description: "Enterprise URL auto-score via LLM",
        included_components: "Live page content",
        excluded_components: "N/A",
        status: "scoring",
        is_enterprise: true,
        enterprise_system_profile: "URL Auto-Score",
      });

      // 2. Call backend LLM scorer (Opus 4.7)
      const res = await base44.functions.invoke("runAutoURLScore", {
        url,
        assessment_id: stub.id,
      });
      const data = res?.data || res;
      if (!data?.success) throw new Error(data?.error || "Scoring failed");

      // 3. Mirror result into enterprise_result so it appears in monitor/history
      const enterpriseResult = {
        CAS_Score: data.scores.CAS,
        ASM_Score: data.scores.ASM,
        SIA_Score: data.scores.SIA,
        Tier: data.preliminary_tier,
        Variables: data.variables,
        Profile: "URL Auto-Score",
        URL: url,
        reasoning: data.reasoning,
        anchor_applied: data.anchor_applied,
      };
      await base44.entities.Assessment.update(stub.id, {
        enterprise_result: JSON.stringify(enterpriseResult),
        enterprise_scored_at: new Date().toISOString(),
      });

      setResult(enterpriseResult);
      onScored?.();
    } catch (err) {
      setError(err.message || "URL scoring failed");
    } finally {
      setIsRunning(false);
    }
  };

  const tierClass = result ? (TIER_COLORS[result.Tier] || "bg-slate-200 text-slate-800") : "";

  return (
    <Card className="bg-slate-900/50 border-slate-800">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-slate-100">
          <Globe className="w-5 h-5 text-cyan-400" /> URL Auto-Score
          <Badge className="ml-2 bg-violet-900/40 text-violet-300 border border-violet-700/40 text-[10px]">
            <Sparkles className="w-3 h-3 mr-1" /> Claude Opus 4.7
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleScore} className="space-y-3">
          <div>
            <Label className="text-slate-300 text-xs">Organization (optional)</Label>
            <Input
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder="Auto-detected from URL if blank"
              className="bg-slate-950 border-slate-700 text-slate-100"
            />
          </div>
          <div>
            <Label className="text-slate-300 text-xs">URL to Score</Label>
            <Input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com"
              required
              className="bg-slate-950 border-slate-700 text-slate-100"
            />
          </div>
          <Button
            type="submit"
            disabled={!url || isRunning}
            className="w-full bg-cyan-600 hover:bg-cyan-500 text-white"
          >
            {isRunning ? (
              <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Fetching & Scoring...</>
            ) : (
              <>Score URL with LLM</>
            )}
          </Button>
        </form>

        {error && (
          <div className="mt-3 flex items-start gap-2 p-2 bg-red-900/30 border border-red-800 rounded">
            <AlertCircle className="w-4 h-4 text-red-400 mt-0.5 flex-shrink-0" />
            <p className="text-xs text-red-300">{error}</p>
          </div>
        )}

        {result && (
          <div className="mt-4 space-y-3 p-3 bg-slate-950 border border-slate-800 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] text-slate-500 uppercase">Preliminary Tier</p>
                <Badge className={`${tierClass} border text-xs mt-1`}>{result.Tier}</Badge>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-slate-500 uppercase">CAS</p>
                <p className="text-2xl font-bold text-slate-100 tabular-nums">{result.CAS_Score}</p>
              </div>
            </div>
            <div className="grid grid-cols-5 gap-2 text-center">
              {["AL", "EI", "CS", "DI", "AB"].map((k) => (
                <div key={k} className="bg-slate-900 border border-slate-800 rounded p-2">
                  <p className="text-[10px] text-slate-500">{k}</p>
                  <p className="text-sm font-semibold text-slate-100 tabular-nums">
                    {Number(result.Variables[k]).toFixed(2)}
                  </p>
                </div>
              ))}
            </div>
            {result.reasoning && (
              <div>
                <p className="text-[11px] text-slate-500 uppercase mb-1">LLM Reasoning</p>
                <p className="text-xs text-slate-300 leading-relaxed">{result.reasoning}</p>
                {result.anchor_applied && result.anchor_applied !== "none" && (
                  <p className="text-[11px] text-violet-400 mt-1">Anchor applied: {result.anchor_applied}</p>
                )}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}