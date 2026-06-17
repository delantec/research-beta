import React, { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { DollarSign, RefreshCw } from "lucide-react";
import { computeEconomicImpact } from "@/lib/economicImpact";
import EconomicImpactInputs from "./EconomicImpactInputs";
import EconomicImpactResults from "./EconomicImpactResults";
import EconomicImpactAIPanel from "./EconomicImpactAIPanel";
import EconomicImpactEstimatorPanel from "./EconomicImpactEstimatorPanel";

const DEFAULT_INPUTS = {
  aeaScore: "",
  aisScore: "",
  spiScore: "",
  ccsScore: "",
  monthlyTraffic: "",
  avgSessionDuration: "",
  bounceRate: "",
  conversionRate: "",
  avgRevenuePerConversion: "",
  avgHourlyWage: "22",
};

function toNum(v, fallback = 0) {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : fallback;
}

// Populate AEA / AIS / SPI / CCS directly from the selected enterprise
// assessment's scored result. CCS is composed from the underlying behavior
// variables (DI + AB) when not present as a top-level score.
function deriveScoresFromAssessment(assessment) {
  if (!assessment?.enterprise_result) return null;
  let r;
  try { r = JSON.parse(assessment.enterprise_result); } catch { return null; }
  const v = r.Variables || {};
  const round = (x) => Math.round(Math.min(100, Math.max(0, Number(x) || 0)));
  const pct01 = (x) => round(Math.min(1, Math.max(0, x ?? 0)) * 100);
  return {
    aeaScore: round(r.CAS_Score),
    aisScore: round(r.ASM_Score),
    spiScore: round(r.SIA_Score),
    ccsScore: pct01(((v.DI ?? 0) + (v.AB ?? 0)) / 2),
  };
}

export default function EconomicImpactPanel({ refreshKey }) {
  const [assessments, setAssessments] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [inputs, setInputs] = useState(DEFAULT_INPUTS);

  useEffect(() => {
    let cancelled = false;
    base44.entities.Assessment
      .filter({ is_enterprise: true }, "-enterprise_scored_at", 25)
      .then((rows) => {
        if (cancelled) return;
        setAssessments(rows.filter((r) => r.enterprise_result));
      });
    return () => { cancelled = true; };
  }, [refreshKey]);

  const handleSelectAssessment = (id) => {
    setSelectedId(id);
    const a = assessments.find((x) => x.id === id);
    const derived = deriveScoresFromAssessment(a);
    if (derived) setInputs((prev) => ({ ...prev, ...derived }));
  };

  const canCompute = useMemo(() => {
    // Results render as soon as traffic + revenue mechanics are present.
    // C.A.S. scores default to 0 if not yet entered so users see live impact.
    const required = [
      "monthlyTraffic", "avgSessionDuration",
      "bounceRate", "conversionRate", "avgRevenuePerConversion",
    ];
    return required.every((k) => inputs[k] !== "" && inputs[k] !== null);
  }, [inputs]);

  const impact = useMemo(() => {
    if (!canCompute) return null;
    return computeEconomicImpact({
      aeaScore: toNum(inputs.aeaScore),
      aisScore: toNum(inputs.aisScore),
      spiScore: toNum(inputs.spiScore),
      ccsScore: toNum(inputs.ccsScore),
      monthlyTraffic: toNum(inputs.monthlyTraffic),
      avgSessionDuration: toNum(inputs.avgSessionDuration),
      bounceRate: toNum(inputs.bounceRate),
      conversionRate: toNum(inputs.conversionRate),
      avgRevenuePerConversion: toNum(inputs.avgRevenuePerConversion),
      avgHourlyWage: toNum(inputs.avgHourlyWage, 22),
    });
  }, [inputs, canCompute]);

  return (
    <Card className="bg-slate-900/50 border-slate-800">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between gap-2 text-slate-100">
          <span className="flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-emerald-400" /> Economic Impact Analysis
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => { setInputs(DEFAULT_INPUTS); setSelectedId(""); }}
            className="text-xs text-slate-400 hover:text-slate-200"
          >
            <RefreshCw className="w-3 h-3 mr-1" /> Reset
          </Button>
        </CardTitle>
        <p className="text-xs text-slate-500">
          Estimate the daily, weekly, monthly, and annual financial cost of attentional
          and equity harm across your enterprise system.
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        {assessments.length > 0 && (
          <div>
            <Label className="text-slate-300 text-xs">
              Pre-fill from a recent enterprise assessment (optional)
            </Label>
            <Select value={selectedId} onValueChange={handleSelectAssessment}>
              <SelectTrigger className="bg-slate-950 border-slate-700 text-slate-100">
                <SelectValue placeholder="Select an assessment..." />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {assessments.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.organization_name} — {a.system_product_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <EconomicImpactInputs inputs={inputs} setInputs={setInputs} />
          <EconomicImpactResults impact={impact} />
        </div>

        <EconomicImpactEstimatorPanel
          inputs={{
            monthlyTraffic: inputs.monthlyTraffic,
            avgSessionDuration: inputs.avgSessionDuration,
            bounceRate: inputs.bounceRate,
            conversionRate: inputs.conversionRate,
            avgRevenuePerConversion: inputs.avgRevenuePerConversion,
            avgHourlyWage: inputs.avgHourlyWage,
            aisScore: inputs.aisScore,
          }}
        />

        <EconomicImpactAIPanel
          assessmentId={selectedId}
          assessment={assessments.find((a) => a.id === selectedId)}
          aeaScore={toNum(inputs.aeaScore)}
          aisScore={toNum(inputs.aisScore)}
          spiScore={toNum(inputs.spiScore)}
          ccsScore={toNum(inputs.ccsScore)}
          inputs={{
            monthlyTraffic: toNum(inputs.monthlyTraffic),
            avgSessionDuration: toNum(inputs.avgSessionDuration),
            bounceRate: toNum(inputs.bounceRate),
            conversionRate: toNum(inputs.conversionRate),
            avgRevenuePerConversion: toNum(inputs.avgRevenuePerConversion),
            avgHourlyWage: toNum(inputs.avgHourlyWage, 22),
          }}
          impact={impact}
          canRun={!!impact}
          disabledReason={!impact ? "Complete all inputs above to enable analysis." : null}
        />
      </CardContent>
    </Card>
  );
}