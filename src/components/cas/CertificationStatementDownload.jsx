import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Download, Award, CheckCircle2 } from "lucide-react";
import { base44 } from "@/api/base44Client";

export default function CertificationStatementDownload({ assessment }) {
  const [downloading, setDownloading] = useState(false);

  const isCertified =
    assessment?.status === "certified" ||
    assessment?.authority_decision === "approved" ||
    assessment?.license_status === "active";

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const response = await base44.functions.invoke("exportCertificationStatement", {
        assessmentId: assessment.id,
      });

      // response.data is an ArrayBuffer (binary PDF)
      const blob = new Blob([response.data], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${assessment.organization_name}-C.A.S.-Certification-Statement.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Download failed:", err);
      alert("Failed to generate certification statement. Please try again.");
    } finally {
      setDownloading(false);
    }
  };

  if (!isCertified) return null;

  return (
    <div className="mt-5 p-5 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-900/20 flex items-start gap-4">
      <div className="p-2.5 rounded-lg bg-emerald-100 dark:bg-emerald-800/50 flex-shrink-0">
        <Award className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          <span className="text-sm font-bold text-emerald-800 dark:text-emerald-200">
            C.A.S. Certification Statement Available
          </span>
        </div>
        <p className="text-xs text-emerald-700 dark:text-emerald-300 mb-3">
          This assessment is certified. Download the official C.A.S. Certification Statement PDF, 
          filled with all assessment details per the C.A.S. template.
        </p>
        <Button
          onClick={handleDownload}
          disabled={downloading}
          className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2 h-8 text-xs px-3"
        >
          <Download className="w-3.5 h-3.5" />
          {downloading ? "Generating PDF…" : "Download Certification Statement"}
        </Button>
      </div>
    </div>
  );
}