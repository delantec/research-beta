import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { ArrowLeft, Download, AlertCircle, DollarSign, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import EconomicImpactReportView from "@/components/enterprise/EconomicImpactReportView";

export default function EconomicImpactDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [assessment, setAssessment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const list = await base44.entities.Assessment.filter({ id });
        if (!cancelled) {
          if (!list || list.length === 0) setError("Assessment not found.");
          else setAssessment(list[0]);
        }
      } catch (e) {
        if (!cancelled) setError(e.message || "Failed to load assessment");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id]);

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await base44.functions.invoke("exportEconomicImpactPDF", { assessment_id: id });
      const data = res?.data || res;
      if (data instanceof Blob) {
        const url = URL.createObjectURL(data);
        const a = document.createElement("a");
        a.href = url;
        a.download = `Economic-Impact-${assessment?.organization_name || id}.pdf`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      } else if (data?.file_url) {
        window.open(data.file_url, "_blank");
      }
    } catch (e) {
      setError(e.message || "PDF export failed");
    } finally {
      setExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-full p-8 bg-slate-950 flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-emerald-400 animate-spin" />
      </div>
    );
  }

  let report = null;
  try {
    report = assessment?.economic_impact_report
      ? JSON.parse(assessment.economic_impact_report)
      : null;
  } catch { /* */ }

  if (error || !assessment || !report) {
    return (
      <div className="min-h-full p-8 bg-slate-950">
        <div className="max-w-4xl mx-auto">
          <Button variant="ghost" onClick={() => navigate(-1)} className="mb-4 text-slate-300">
            <ArrowLeft className="w-4 h-4 mr-1" /> Back
          </Button>
          <div className="flex items-start gap-2 p-4 bg-red-900/30 border border-red-800 rounded-lg">
            <AlertCircle className="w-5 h-5 text-red-400 mt-0.5" />
            <p className="text-sm text-red-300">
              {error || "No economic impact analysis available for this assessment."}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full p-6 md:p-8 bg-slate-950">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800">
          <Button variant="ghost" onClick={() => navigate(-1)} className="text-slate-300">
            <ArrowLeft className="w-4 h-4 mr-1" /> Back
          </Button>
          <Button
            onClick={handleExport}
            disabled={exporting}
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            {exporting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
            Export Analysis PDF
          </Button>
        </div>

        {/* Cover */}
        <div className="bg-slate-900/50 border border-slate-800 rounded-lg p-6">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-600/20 border border-emerald-600/40 flex items-center justify-center flex-shrink-0">
              <DollarSign className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-wide text-slate-500 mb-1">
                Economic Impact Analysis
              </p>
              <h1 className="text-xl font-bold text-slate-100 truncate">
                {assessment.organization_name}
              </h1>
              <p className="text-sm text-slate-400 truncate">{assessment.system_product_name}</p>
            </div>
          </div>
        </div>

        {/* The analysis itself */}
        <div className="bg-slate-900/50 border border-slate-800 rounded-lg p-6">
          <EconomicImpactReportView report={report} />
        </div>

        <p className="text-[10px] text-slate-600 text-center pt-2">
          Report ID: {assessment.id} · C.A.S. Enterprise Platform Beta V1.0
        </p>
      </div>
    </div>
  );
}