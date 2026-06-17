import React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function NumberField({ label, value, onChange, placeholder, suffix, hint }) {
  return (
    <div>
      <Label className="text-slate-300 text-xs">{label}</Label>
      <div className="relative">
        <Input
          type="number"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="bg-slate-950 border-slate-700 text-slate-100 pr-12"
        />
        {suffix && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-500">
            {suffix}
          </span>
        )}
      </div>
      {hint && <p className="text-[10px] text-slate-500 mt-1">{hint}</p>}
    </div>
  );
}

export default function EconomicImpactInputs({ inputs, setInputs }) {
  const update = (patch) => setInputs({ ...inputs, ...patch });

  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-semibold text-slate-200 mb-2">Traffic &amp; Behavior</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <NumberField
            label="Monthly Traffic"
            value={inputs.monthlyTraffic}
            onChange={(v) => update({ monthlyTraffic: v })}
            placeholder="250000"
            suffix="visits"
          />
          <NumberField
            label="Avg Session Duration"
            value={inputs.avgSessionDuration}
            onChange={(v) => update({ avgSessionDuration: v })}
            placeholder="180"
            suffix="sec"
          />
          <NumberField
            label="Bounce Rate"
            value={inputs.bounceRate}
            onChange={(v) => update({ bounceRate: v })}
            placeholder="55"
            suffix="%"
          />
          <NumberField
            label="Conversion Rate"
            value={inputs.conversionRate}
            onChange={(v) => update({ conversionRate: v })}
            placeholder="2.5"
            suffix="%"
          />
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold text-slate-200 mb-2">Revenue &amp; Labor</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <NumberField
            label="Avg Revenue / Conversion"
            value={inputs.avgRevenuePerConversion}
            onChange={(v) => update({ avgRevenuePerConversion: v })}
            placeholder="48"
            suffix="$"
          />
          <NumberField
            label="Avg Hourly Wage"
            value={inputs.avgHourlyWage}
            onChange={(v) => update({ avgHourlyWage: v })}
            placeholder="22"
            suffix="$"
            hint="Default: $22/hr"
          />
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold text-slate-200 mb-2">C.A.S. Scores</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <NumberField
            label="AEA"
            value={inputs.aeaScore}
            onChange={(v) => update({ aeaScore: v })}
            placeholder="65"
            suffix="/100"
          />
          <NumberField
            label="AIS"
            value={inputs.aisScore}
            onChange={(v) => update({ aisScore: v })}
            placeholder="40"
            suffix="/100"
          />
          <NumberField
            label="SPI"
            value={inputs.spiScore}
            onChange={(v) => update({ spiScore: v })}
            placeholder="55"
            suffix="/100"
          />
          <NumberField
            label="CCS"
            value={inputs.ccsScore}
            onChange={(v) => update({ ccsScore: v })}
            placeholder="50"
            suffix="/100"
          />
        </div>
      </div>
    </div>
  );
}