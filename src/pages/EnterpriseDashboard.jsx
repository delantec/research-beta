import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { runCASPipeline } from "@/lib/enterpriseCAS";
import EnterpriseIntakePanel from "@/components/enterprise/EnterpriseIntakePanel";
import EnterpriseResultCard from "@/components/enterprise/EnterpriseResultCard";
import EnterpriseLiveMonitor from "@/components/enterprise/EnterpriseLiveMonitor";
import EnterpriseRunHistory from "@/components/enterprise/EnterpriseRunHistory";
import SystemConfigurationPanel from "@/components/enterprise/SystemConfigurationPanel";
import EnterpriseStatsCards from "@/components/enterprise/EnterpriseStatsCards";
import ComplianceAlertsBar from "@/components/enterprise/ComplianceAlertsBar";
import RecentActivityPanel from "@/components/enterprise/RecentActivityPanel";
import RecentAssessmentsPanel from "@/components/enterprise/RecentAssessmentsPanel";
import AssessmentSummaryPanel from "@/components/enterprise/AssessmentSummaryPanel";
import EconomicImpactPanel from "@/components/enterprise/EconomicImpactPanel";
import { Building2, AlertCircle } from "lucide-react";

function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

export default function EnterpriseDashboard() {
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState(null);
  const [currentRun, setCurrentRun] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [intake, setIntake] = useState({
    orgName: "",
    systemName: "",
    profile: "",
    file: null,
    url: "",
  });

  const handleRunPipeline = () => {
    if (intake.file) {
      handleRun({
        orgName: intake.orgName,
        systemName: intake.systemName,
        profile: intake.profile,
        file: intake.file,
      });
    } else if (intake.url) {
      handleRunURL({ orgName: intake.orgName, url: intake.url });
    }
  };

  const handleRunURL = async ({ orgName, url }) => {
    setError(null);
    setIsRunning(true);
    try {
      const hostname = (() => { try { return new URL(url).hostname; } catch { return url; } })();
      const stub = await base44.entities.Assessment.create({
        organization_name: orgName || hostname,
        system_product_name: url,
        system_type: "Website",
        primary_url: url,
        assessment_type: "Pilot",
        scope_description: "Enterprise URL auto-score via LLM (Claude Opus 4.7)",
        included_components: "Live page content",
        excluded_components: "N/A",
        status: "scoring",
        is_enterprise: true,
        enterprise_system_profile: "URL Auto-Score",
      });

      const res = await base44.functions.invoke("runAutoURLScore", { url, assessment_id: stub.id });
      const data = res?.data || res;
      if (!data?.success) throw new Error(data?.error || "Scoring failed");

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

      setCurrentRun({
        result: enterpriseResult,
        profile: "URL Auto-Score",
        organizationName: orgName || hostname,
        systemName: url,
        recordId: stub.id,
      });
      setRefreshKey((k) => k + 1);
    } catch (e) {
      setError(e.message || "URL scoring failed");
    } finally {
      setIsRunning(false);
    }
  };

  const handleRun = async ({ orgName, systemName, profile, file }) => {
    setError(null);
    setIsRunning(true);
    try {
      const text = await readFileAsText(file);
      const { result } = runCASPipeline({ fileContent: text, profileName: profile });

      const { file_url } = await base44.integrations.Core.UploadFile({ file });

      const record = await base44.entities.Assessment.create({
        organization_name: orgName,
        system_product_name: systemName,
        system_type: "Platform",
        primary_url: "https://enterprise.asmcas.com",
        assessment_type: "Pilot",
        scope_description: `Enterprise V4.0 automated run for profile: ${profile}`,
        included_components: "Uploaded telemetry file",
        excluded_components: "N/A",
        status: "intake_complete",
        is_enterprise: true,
        enterprise_system_profile: profile,
        enterprise_file_url: file_url,
        enterprise_file_name: file.name,
        enterprise_result: JSON.stringify(result),
        enterprise_scored_at: new Date().toISOString(),
      });

      setCurrentRun({ result, profile, organizationName: orgName, systemName, recordId: record.id });
      setRefreshKey((k) => k + 1);
    } catch (e) {
      setError(e.message || "Pipeline failed");
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="min-h-full p-6 md:p-8 bg-slate-950">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-800">
          <div className="w-10 h-10 rounded-lg bg-indigo-600/20 border border-indigo-600/40 flex items-center justify-center">
            <Building2 className="w-5 h-5 text-indigo-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-100">Enterprise Dashboard</h1>
            <p className="text-xs text-slate-500">C.A.S. Enterprise Platform Beta V1.0</p>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2 p-3 bg-red-900/30 border border-red-800 rounded-lg">
            <AlertCircle className="w-4 h-4 text-red-400 mt-0.5 flex-shrink-0" />
            <p className="text-sm text-red-300">{error}</p>
          </div>
        )}

        <EnterpriseStatsCards refreshKey={refreshKey} />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <EnterpriseIntakePanel intake={intake} setIntake={setIntake} />
          {currentRun ? (
            <EnterpriseResultCard
              result={currentRun.result}
              profile={currentRun.profile}
              organizationName={currentRun.organizationName}
              systemName={currentRun.systemName}
            />
          ) : (
            <div className="bg-slate-900/50 border border-dashed border-slate-800 rounded-lg flex items-center justify-center p-12">
              <p className="text-sm text-slate-500 text-center">
                Submit a run to see the latest CAS result here.
              </p>
            </div>
          )}
        </div>

        <SystemConfigurationPanel
          intake={intake}
          onRunPipeline={handleRunPipeline}
          isRunning={isRunning}
        />

        <ComplianceAlertsBar refreshKey={refreshKey} />

        <EnterpriseLiveMonitor key={`monitor-${refreshKey}`} />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <RecentActivityPanel refreshKey={refreshKey} />
          <div className="lg:col-span-2">
            <RecentAssessmentsPanel refreshKey={refreshKey} />
          </div>
        </div>

        <AssessmentSummaryPanel refreshKey={refreshKey} />

        <EconomicImpactPanel refreshKey={refreshKey} />

        <EnterpriseRunHistory refreshKey={refreshKey} />
      </div>
    </div>
  );
}