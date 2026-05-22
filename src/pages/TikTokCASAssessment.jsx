import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Play, Database, FileBarChart2, RefreshCw, AlertCircle, CheckCircle2
} from "lucide-react";
import FieldSelector from "@/components/tiktok/FieldSelector";
import CASScoreDisplay from "@/components/tiktok/CASScoreDisplay";

export default function TikTokCASAssessment() {
  const [selectedFields, setSelectedFields] = useState([
    "like_count", "comment_count", "share_count", "view_count",
    "total_session_duration", "items_served_per_minute",
    "notification_frequency_per_day", "engagement_rate_per_item"
  ]);
  const [running, setRunning] = useState(false);
  const [lastResult, setLastResult] = useState(null);
  const [error, setError] = useState(null);

  const { data: reports = [], refetch: refetchReports } = useQuery({
    queryKey: ["cas_reports"],
    queryFn: () => base44.entities.CASReport.list("-created_date", 20)
  });

  const { data: rawRecords = [] } = useQuery({
    queryKey: ["raw_platform_data"],
    queryFn: () => base44.entities.RawPlatformData.list("-created_date", 10)
  });

  const { data: processedRecords = [] } = useQuery({
    queryKey: ["asm_processed_data"],
    queryFn: () => base44.entities.ASMProcessedData.list("-created_date", 10)
  });

  const handleRunAssessment = async () => {
    setRunning(true);
    setError(null);
    setLastResult(null);
    try {
      const res = await base44.functions.invoke("runCAS_API_Assessment", {
        selectedFields
      });
      setLastResult(res.data);
      refetchReports();
    } catch (err) {
      setError(err?.response?.data?.error || err.message || "Assessment failed");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 p-6 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <div className="w-8 h-8 bg-black rounded-lg flex items-center justify-center">
                <span className="text-white text-xs font-black">TK</span>
              </div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">TikTok CAS Assessment</h1>
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400">Data-driven CAS scoring powered by live TikTok API inputs</p>
          </div>
          <Button
            onClick={handleRunAssessment}
            disabled={running || selectedFields.length === 0}
            className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white shadow-lg gap-2"
          >
            {running ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            {running ? "Running Pipeline..." : "Run CAS Assessment"}
          </Button>
        </div>

        {/* Pipeline Status */}
        {(lastResult || error) && (
          <Card className={`border-2 ${error ? "border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-900/20" : "border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-900/20"}`}>
            <CardContent className="flex items-start gap-3 p-5">
              {error
                ? <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
                : <CheckCircle2 className="w-5 h-5 text-emerald-600 mt-0.5 flex-shrink-0" />
              }
              <div>
                {error
                  ? <p className="text-sm font-semibold text-red-700 dark:text-red-400">{error}</p>
                  : <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                      Assessment pipeline completed successfully. Report ID: {lastResult?.report_id}
                    </p>
                }
              </div>
            </CardContent>
          </Card>
        )}

        <Tabs defaultValue="run">
          <TabsList className="bg-slate-100 dark:bg-slate-800">
            <TabsTrigger value="run">Run Assessment</TabsTrigger>
            <TabsTrigger value="reports">Reports ({reports.length})</TabsTrigger>
            <TabsTrigger value="raw">Raw Data ({rawRecords.length})</TabsTrigger>
            <TabsTrigger value="processed">Processed ({processedRecords.length})</TabsTrigger>
          </TabsList>

          {/* ── Run Tab ── */}
          <TabsContent value="run" className="space-y-6 mt-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

              {/* Field Selector */}
              <Card className="border-none shadow-lg">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Database className="w-4 h-4 text-indigo-500" />
                    Field Selection
                  </CardTitle>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Only selected fields will be requested from the TikTok API</p>
                </CardHeader>
                <CardContent className="max-h-[600px] overflow-y-auto">
                  <FieldSelector selectedFields={selectedFields} onChange={setSelectedFields} />
                </CardContent>
              </Card>

              {/* Result */}
              <div className="space-y-4">
                <Card className="border-none shadow-lg">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <FileBarChart2 className="w-4 h-4 text-purple-500" />
                      Pipeline Architecture
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {[
                        { step: "1", label: "API Key Retrieval", desc: "Reads TIKTOK_CLIENT_ID / KEY / SECRET from env vars" },
                        { step: "2", label: "API Data Fetch", desc: "Authenticates and queries TikTok Research API" },
                        { step: "3", label: "Raw Data Storage", desc: "Stores unmodified JSON in RawPlatformData" },
                        { step: "4", label: "ASM Processing", desc: "Transforms to 6 standardized ASM variables" },
                        { step: "5", label: "CAS Scoring", desc: "Normalizes to 0-10, applies equal 16.7% weighting" },
                        { step: "6", label: "Report Generation", desc: "Stores scores + classification in CASReport" }
                      ].map(s => (
                        <div key={s.step} className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                          <div className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">{s.step}</div>
                          <div>
                            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{s.label}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">{s.desc}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {lastResult && (
                  <CASScoreDisplay report={{
                    ...lastResult.cas_scores,
                    report_id: lastResult.report_id,
                    raw_data_id: lastResult.raw_data_id,
                    timestamp: lastResult.timestamp,
                    classification: lastResult.cas_scores.classification,
                    final_cas_score: lastResult.cas_scores.final_cas_score
                  }} />
                )}
              </div>
            </div>
          </TabsContent>

          {/* ── Reports Tab ── */}
          <TabsContent value="reports" className="mt-4">
            <div className="space-y-4">
              {reports.length === 0 ? (
                <Card className="border-none shadow"><CardContent className="text-center py-12 text-slate-400">No reports yet. Run an assessment to generate one.</CardContent></Card>
              ) : reports.map(r => (
                <CASScoreDisplay key={r.id} report={r} />
              ))}
            </div>
          </TabsContent>

          {/* ── Raw Data Tab ── */}
          <TabsContent value="raw" className="mt-4">
            <div className="space-y-3">
              {rawRecords.length === 0 ? (
                <Card className="border-none shadow"><CardContent className="text-center py-12 text-slate-400">No raw data stored yet.</CardContent></Card>
              ) : rawRecords.map(r => (
                <Card key={r.id} className="border-none shadow">
                  <CardContent className="p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm text-slate-800 dark:text-slate-100">{r.platform}</span>
                      <span className="text-xs text-slate-400">{new Date(r.timestamp).toLocaleString()}</span>
                    </div>
                    <p className="text-xs text-slate-500 font-mono">ID: {r.id}</p>
                    <details className="text-xs">
                      <summary className="cursor-pointer text-indigo-600 dark:text-indigo-400 font-medium">View raw JSON</summary>
                      <pre className="mt-2 p-3 bg-slate-100 dark:bg-slate-800 rounded overflow-auto max-h-48 text-xs">{(() => { try { return JSON.stringify(JSON.parse(r.raw_json), null, 2); } catch { return r.raw_json; } })()}</pre>
                    </details>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* ── Processed Tab ── */}
          <TabsContent value="processed" className="mt-4">
            <div className="space-y-3">
              {processedRecords.length === 0 ? (
                <Card className="border-none shadow"><CardContent className="text-center py-12 text-slate-400">No processed data yet.</CardContent></Card>
              ) : processedRecords.map(r => (
                <Card key={r.id} className="border-none shadow">
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm text-slate-800 dark:text-slate-100">{r.platform}</span>
                      <span className="text-xs text-slate-400">{new Date(r.timestamp).toLocaleString()}</span>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      {["content_frequency","session_depth","engagement_loop_intensity","recommendation_speed","notification_pressure","interaction_friction"].map(k => (
                        <div key={k} className="bg-slate-50 dark:bg-slate-800 rounded-lg p-3">
                          <p className="text-xs text-slate-500 font-mono mb-1">{k}</p>
                          <p className="text-lg font-bold text-slate-800 dark:text-slate-100">{r[k]?.toFixed(1) ?? "—"}</p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}