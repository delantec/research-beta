import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle, Info, BookOpen } from "lucide-react";

export default function ComparisonContextPanel({ dataA, dataB }) {
  if (!dataA?.assessment || !dataB?.assessment) return null;

  return (
    <div className="space-y-4">
      {/* What You're Looking At */}
      <Card className="border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-900/20">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-bold text-blue-900 dark:text-blue-300 flex items-center gap-2">
            <Info className="w-4 h-4" /> Understanding This Comparison
          </CardTitle>
        </CardHeader>
        <CardContent className="text-xs space-y-3 text-blue-900 dark:text-blue-200">
          <p>
            This comparison evaluates two system assessments against the <strong>Cognitive Attentional Standard (CAS)</strong> framework. 
            The CAS framework measures how well a system safeguards user attention and cognitive autonomy through three complementary evaluation domains:
          </p>
          
          <div className="space-y-2 pl-2">
            <div>
              <p className="font-semibold text-blue-800 dark:text-blue-300">Algorithm Extraction Assessment (AEA)</p>
              <p className="text-xs">Measures the extent to which system algorithms are designed to capture, manipulate, or exploit user attention. Lower scores are better.</p>
            </div>
            <div>
              <p className="font-semibold text-blue-800 dark:text-blue-300">Algorithm Inference/Surveillance (AIS)</p>
              <p className="text-xs">Evaluates how invasively the system infers personal information, creates detailed user profiles, and uses surveillance mechanisms. Lower scores indicate better privacy protection.</p>
            </div>
            <div>
              <p className="font-semibold text-blue-800 dark:text-blue-300">Subjective Impact Inquiry (SPI)</p>
              <p className="text-xs">Assesses safeguards that protect vulnerable populations and provide user control. Higher scores indicate stronger protections.</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* What The Numbers Mean */}
      <Card className="border border-slate-200 dark:border-slate-700">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
            <BookOpen className="w-4 h-4" /> Score Interpretation Guide
          </CardTitle>
        </CardHeader>
        <CardContent className="text-xs space-y-2 text-slate-700 dark:text-slate-300">
          <p><strong>AEA Scores:</strong> 0–40 (Excellent) | 41–60 (Good) | 61–80 (Fair) | 81–100 (Poor). Measures algorithmic extraction risk.</p>
          <p><strong>AIS Scores:</strong> 0–40 (Strong Privacy) | 41–60 (Adequate) | 61–80 (Invasive) | 81–100 (Excessive). Measures surveillance depth.</p>
          <p><strong>SPI Scores:</strong> 0–40 (Weak) | 41–60 (Moderate) | 61–80 (Strong) | 81–100 (Excellent). Measures user safeguards.</p>
          <p className="pt-1 text-slate-600 dark:text-slate-400"><em>Flag Counts (AIO, DDIO, RSIO):</em> Fewer flags = better. Flags indicate structural vulnerabilities or harm pathways identified in Social Impact Analysis.</p>
        </CardContent>
      </Card>

      {/* Key Metrics Explained */}
      <Card className="border border-slate-200 dark:border-slate-700">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-bold text-slate-700 dark:text-slate-200">What To Focus On</CardTitle>
        </CardHeader>
        <CardContent className="text-xs space-y-3 text-slate-700 dark:text-slate-300">
          <div>
            <p className="font-semibold">1. Which system extracts more attention?</p>
            <p className="text-xs text-slate-600 dark:text-slate-400">Compare AEA scores. Higher AEA = more aggressive algorithmic attention-capture.</p>
          </div>
          <div>
            <p className="font-semibold">2. Which system invades privacy more?</p>
            <p className="text-xs text-slate-600 dark:text-slate-400">Compare AIS scores. Higher AIS = deeper profiling, more surveillance, less user control over data.</p>
          </div>
          <div>
            <p className="font-semibold">3. Which system protects vulnerable users better?</p>
            <p className="text-xs text-slate-600 dark:text-slate-400">Compare SPI scores. Higher SPI = better safeguards for minors, users with attention disorders, and other at-risk populations.</p>
          </div>
          <div>
            <p className="font-semibold">4. What structural harms were identified?</p>
            <p className="text-xs text-slate-600 dark:text-slate-400">Compare AIO/DDIO/RSIO flags. More flags = more identified pathways for harm; TRE fixes = design changes to mitigate those harms.</p>
          </div>
        </CardContent>
      </Card>

      {/* Data Limitations */}
      <Card className="border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-bold text-amber-900 dark:text-amber-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" /> Important Notes
          </CardTitle>
        </CardHeader>
        <CardContent className="text-xs space-y-2 text-amber-900 dark:text-amber-200">
          <p>• Scores reflect the system as <strong>assessed at the time of evaluation</strong>. Systems evolve; scores may not reflect current state.</p>
          <p>• CAS assessments are point-in-time snapshots. Behavioral changes, algorithm updates, or policy shifts are not automatically captured.</p>
          <p>• This comparison is for <strong>internal review only</strong> and does not constitute a formal CAS certification or regulatory decision.</p>
          <p>• SIA flags (AIO/DDIO/RSIO) represent identified vulnerabilities, not confirmed harms. TRE mitigation tracks proposed design fixes.</p>
        </CardContent>
      </Card>
    </div>
  );
}