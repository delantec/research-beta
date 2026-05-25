import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle2, MinusCircle, AlertTriangle } from "lucide-react";

export default function SIAActivation({ onSelect }) {
  return (
    <div className="space-y-6">
      <div className="p-4 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 rounded-xl">
        <p className="text-sm font-bold text-indigo-800 dark:text-indigo-200 mb-1">SIA Activation Required</p>
        <p className="text-sm text-indigo-700 dark:text-indigo-300">
          At the start of every CAS assessment, the assessor must choose whether to include or exempt the Sociological Impact Assessment (SIA).
          <strong> There is no default and no silent skip.</strong>
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card
          className="border-2 border-emerald-200 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-900/20 cursor-pointer hover:shadow-lg transition-all"
          onClick={() => onSelect("A_include")}
        >
          <CardContent className="pt-6 pb-6 flex flex-col items-center text-center gap-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-600" />
            <div>
              <p className="font-bold text-emerald-800 dark:text-emerald-200 text-lg">Mode A — Include SIA</p>
              <p className="text-sm text-emerald-700 dark:text-emerald-300 mt-1">
                Run the full Sociological Impact Assessment alongside AEA/AIS/SPI scoring.
              </p>
            </div>
            <Button className="bg-emerald-600 hover:bg-emerald-700 text-white mt-2 w-full">
              Include SIA
            </Button>
          </CardContent>
        </Card>

        <Card
          className="border-2 border-amber-200 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/20 cursor-pointer hover:shadow-lg transition-all"
          onClick={() => onSelect("B_exempt")}
        >
          <CardContent className="pt-6 pb-6 flex flex-col items-center text-center gap-3">
            <MinusCircle className="w-10 h-10 text-amber-600" />
            <div>
              <p className="font-bold text-amber-800 dark:text-amber-200 text-lg">Mode B — Exempt SIA</p>
              <p className="text-sm text-amber-700 dark:text-amber-300 mt-1">
                Exempt requires mandatory AER documentation. No silent exemptions permitted.
              </p>
            </div>
            <Button variant="outline" className="border-amber-500 text-amber-700 hover:bg-amber-100 mt-2 w-full">
              Exempt (Document via AER)
            </Button>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-start gap-2 p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-600 dark:text-slate-400">
        <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-500" />
        SIA runs in parallel with AEA/AIS/SPI. It does not alter CAS scores or certification tiers. It identifies who could be harmed by this system's design choices.
      </div>
    </div>
  );
}