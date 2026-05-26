import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ArrowLeft, ClipboardList, Upload, FileText,
  ExternalLink, Shield, Lock, Award, Globe, FileSearch, Download, Users, ScanSearch
} from "lucide-react";
import { Link } from "react-router-dom";
import AssessmentStatusBadge from "../components/cas/AssessmentStatusBadge";
import EvidenceUploader from "../components/cas/EvidenceUploader";
import RoleBadge from "../components/cas/RoleBadge";
import AccessDenied from "../components/cas/AccessDenied";
import { canUploadEvidence, canEnterScores, canApprove, isIntakeComplete } from "@/lib/roles";
import { getViolations } from "@/lib/casRules";
import AEAForm from "../components/scoring/AEAForm";
import AISForm from "../components/scoring/AISForm";
import SPIForm from "../components/scoring/SPIForm";
import RuleEnforcementPanel from "../components/cas/RuleEnforcementPanel";
import ViolationNotesPanel from "../components/cas/ViolationNotesPanel";
import CertificationWorkflow from "../components/cas/CertificationWorkflow";
import CertificationStatementDownload from "../components/cas/CertificationStatementDownload";
import CrawlerPanel from "../components/cas/CrawlerPanel";
import PreliminaryReportPanel from "../components/cas/PreliminaryReportPanel";
import OutputDocumentsPanel from "../components/cas/OutputDocumentsPanel";
import SIAModule from "../components/sia/SIAModule";
import ResearchDisclaimerBanner from "../components/cas/ResearchDisclaimerBanner";
import ResearchMetadataBlock from "../components/cas/ResearchMetadataBlock";
import AlgorithmScanReport from "../components/cas/AlgorithmScanReport.jsx";
import ContributorsPanel from "../components/cas/ContributorsPanel.jsx";

export default function AssessmentDetail() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const params = new URLSearchParams(window.location.search);
  const id = window.location.pathname.split("/assessment/")[1];

  useEffect(() => {
    base44.auth.me().then(setUser).catch(console.error).finally(() => setLoading(false));
  }, []);

  const { data: assessment, refetch: refetchAssessment } = useQuery({
    queryKey: ["assessment", id],
    queryFn: () => base44.entities.Assessment.get(id),
    enabled: !!id,
  });

  useEffect(() => {
    if (assessment && !assessment.sequential_id) {
      base44.functions.invoke('assignSequentialId', { assessment_id: id }).then(() => refetchAssessment()).catch(console.error);
    }
  }, [assessment?.id]);

  const { data: evidenceList = [], refetch: refetchEvidence } = useQuery({
    queryKey: ["evidence", id],
    queryFn: () => base44.entities.Evidence.filter({ assessment_id: id }, "-uploaded_at"),
    enabled: !!id,
  });

  const { data: allScores = [], refetch: refetchScores } = useQuery({
    queryKey: ["scores", id],
    queryFn: () => base44.entities.Score.filter({ assessment_id: id }),
    enabled: !!id,
  });

  const { data: siaRecords = [], refetch: refetchSIA } = useQuery({
    queryKey: ["sia", id],
    queryFn: () => base44.entities.SIARecord.filter({ assessment_id: id }),
    enabled: !!id,
  });
  const siaRecord = siaRecords[0] || null;

  const aeaScore = allScores.find((s) => s.form_type === "AEA");
  const aisScore = allScores.find((s) => s.form_type === "AIS");
  const spiScore = allScores.find((s) => s.form_type === "SPI");

  const navigate = useNavigate();

  if (loading || !assessment) return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
    </div>
  );

  const intakeOk = isIntakeComplete(assessment);
  const userCanUpload = canUploadEvidence(user?.role, user);
  const userCanScore = canEnterScores(user?.role, user) && intakeOk;
  const userCanApprove = canApprove(user?.role, user);
  const isResearch = assessment.assessment_type === "Research";

  const InfoRow = ({ label, value }) => (
    <div className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-4">
      <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider w-44 flex-shrink-0">{label}</dt>
      <dd className="text-sm text-slate-900 dark:text-slate-100 font-medium break-words">{value || "—"}</dd>
    </div>
  );

  const handleExportPDF = async () => {
    setExporting(true);
    try {
      const response = await base44.functions.invoke('exportAssessmentPDF', { assessmentId: id });
      const link = document.createElement('a');
      link.href = response.data.fileUrl;
      link.download = `${assessment.system_product_name}-CAS-Assessment.pdf`;
      link.click();
    } catch (error) {
      console.error('Export failed:', error);
      alert('Failed to export PDF');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 p-6 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <Link to="/assessments">
              <Button variant="ghost" size="icon" className="mt-1 hover:bg-slate-100">
                <ArrowLeft className="w-5 h-5" />
              </Button>
            </Link>
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">{assessment.system_product_name}</h1>
                <AssessmentStatusBadge status={assessment.status} />
              </div>
              <p className="text-slate-500 dark:text-slate-400 mt-1">{assessment.organization_name} · {assessment.assessment_type}</p>
            </div>
          </div>
          {assessment.primary_url && (
            <a href={assessment.primary_url} target="_blank" rel="noopener noreferrer">
              <Button variant="outline" size="sm" className="flex-shrink-0">
                <ExternalLink className="w-4 h-4 mr-1" /> Visit System
              </Button>
            </a>
          )}
        </div>

        {/* Research disclaimer always visible at top */}
        <ResearchDisclaimerBanner assessment={assessment} />

        {/* Research metadata block for research assessments */}
        {isResearch && <ResearchMetadataBlock assessment={assessment} />}

        <Tabs defaultValue="intake">
          <TabsList className="bg-slate-100 dark:bg-slate-800 p-1 rounded-xl flex overflow-x-auto h-auto gap-1 w-full scrollbar-hide" style={{flexWrap: 'nowrap'}}>
            <TabsTrigger value="intake" className="rounded-lg font-semibold text-xs px-3 py-2 shrink-0">
              <ClipboardList className="w-4 h-4 mr-1.5 shrink-0" /> Intake
            </TabsTrigger>
            <TabsTrigger value="evidence" className="rounded-lg font-semibold text-xs px-3 py-2 shrink-0">
              <Upload className="w-4 h-4 mr-1.5 shrink-0" /> Evidence
            </TabsTrigger>
            <TabsTrigger value="crawler" className="rounded-lg font-semibold text-xs px-3 py-2 shrink-0">
              <Globe className="w-4 h-4 mr-1.5 shrink-0" /> Crawler
            </TabsTrigger>
            <TabsTrigger value="preliminary" className="rounded-lg font-semibold text-xs px-3 py-2 shrink-0">
              <FileSearch className="w-4 h-4 mr-1.5 shrink-0" /> Preliminary
            </TabsTrigger>
            <TabsTrigger value="scoring" className="rounded-lg font-semibold text-xs px-3 py-2 shrink-0" disabled={!userCanScore}>
              <Shield className="w-4 h-4 mr-1.5 shrink-0" /> Scoring
              {!userCanScore && <Lock className="w-3 h-3 ml-1 text-slate-400" />}
            </TabsTrigger>
            {!isResearch && (
              <TabsTrigger value="certification" className="rounded-lg font-semibold text-xs px-3 py-2 shrink-0">
                <Award className="w-4 h-4 mr-1.5 shrink-0" /> Certification
              </TabsTrigger>
            )}
            <TabsTrigger value="documents" className="rounded-lg font-semibold text-xs px-3 py-2 shrink-0">
              <FileText className="w-4 h-4 mr-1.5 shrink-0" /> Documents
            </TabsTrigger>
            <TabsTrigger value="sia" className="rounded-lg font-semibold text-xs px-3 py-2 shrink-0">
              <Users className="w-4 h-4 mr-1.5 shrink-0" /> SIA
            </TabsTrigger>
            <TabsTrigger value="algorithm" className="rounded-lg font-semibold text-xs px-3 py-2 shrink-0">
              <ScanSearch className="w-4 h-4 mr-1.5 shrink-0" /> Algo Scan
              {assessment.algorithm_detection_report && (
                <span className="ml-1 w-2 h-2 rounded-full bg-emerald-500 inline-block shrink-0" />
              )}
            </TabsTrigger>
            <TabsTrigger value="export" className="rounded-lg font-semibold text-xs px-3 py-2 shrink-0">
              <Download className="w-4 h-4 mr-1.5 shrink-0" /> Export
            </TabsTrigger>
            </TabsList>

          {/* INTAKE TAB */}
          <TabsContent value="intake" className="mt-4">
            <Card className="border-none shadow-xl">
              <CardHeader className="border-b border-slate-100 dark:border-slate-700">
                <CardTitle className="text-slate-800 dark:text-slate-100">Intake Form Details</CardTitle>
              </CardHeader>
              <CardContent className="pt-5">
                <dl className="space-y-4">
                  <InfoRow label="Assessment ID" value={assessment.sequential_id || "Generating..."} />
                  <InfoRow label="Organization" value={assessment.organization_name} />
                  <InfoRow label="System / Product" value={assessment.system_product_name} />
                  <InfoRow label="System Type" value={assessment.system_type} />
                  <InfoRow label="Primary URL" value={assessment.primary_url} />
                  <InfoRow label="Assessment Type" value={assessment.assessment_type} />
                  {!isResearch && <>
                    <InfoRow label="Liaison Name" value={assessment.liaison_name} />
                    <InfoRow label="Liaison Email" value={assessment.liaison_email} />
                  </>}
                  {isResearch && <>
                    <InfoRow label="Researcher Name" value={assessment.researcher_full_name} />
                    <InfoRow label="Institution" value={assessment.researcher_school} />
                    <InfoRow label="School Email" value={assessment.researcher_school_email} />
                  </>}
                  <div className="border-t border-slate-100 dark:border-slate-700 pt-4 space-y-4">
                    <InfoRow label="Scope Description" value={assessment.scope_description} />
                    <InfoRow label="Included Components" value={assessment.included_components} />
                    <InfoRow label="Excluded Components" value={assessment.excluded_components} />
                  </div>
                  <div className="border-t border-slate-100 dark:border-slate-700 pt-4">
                    <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                      <span>Contributors</span>
                    </dt>
                    <ContributorsPanel assessmentId={id} />
                  </div>
                </dl>
              </CardContent>
            </Card>
          </TabsContent>

          {/* CRAWLER TAB */}
          <TabsContent value="crawler" className="mt-4">
            <Card className="border-none shadow-xl">
              <CardHeader className="border-b border-slate-100 dark:border-slate-700">
                <CardTitle className="text-slate-800 dark:text-slate-100">Website Crawler & Signal Detection</CardTitle>
              </CardHeader>
              <CardContent className="pt-5">
                <CrawlerPanel assessment={assessment} onRefresh={refetchAssessment} />
              </CardContent>
            </Card>
          </TabsContent>

          {/* PRELIMINARY REPORT TAB */}
          <TabsContent value="preliminary" className="mt-4">
            <Card className="border-none shadow-xl">
              <CardHeader className="border-b border-slate-100 dark:border-slate-700">
                <CardTitle className="text-slate-800 dark:text-slate-100">CAS Preliminary Assessment Report</CardTitle>
              </CardHeader>
              <CardContent className="pt-5">
                <PreliminaryReportPanel assessment={assessment} onRefresh={refetchAssessment} />
              </CardContent>
            </Card>
          </TabsContent>

          {/* EVIDENCE TAB */}
          <TabsContent value="evidence" className="mt-4 space-y-5">
            {userCanUpload && (
              <Card className="border-none shadow-xl">
                <CardHeader className="border-b border-slate-100 dark:border-slate-700">
                  <CardTitle className="text-slate-800 dark:text-slate-100">Upload Evidence</CardTitle>
                </CardHeader>
                <CardContent className="pt-5">
                  <EvidenceUploader assessmentId={id} onUploaded={refetchEvidence} />
                </CardContent>
              </Card>
            )}

            <Card className="border-none shadow-xl">
              <CardHeader className="border-b border-slate-100 dark:border-slate-700">
                <CardTitle className="text-slate-800 dark:text-slate-100">Evidence Library ({evidenceList.length})</CardTitle>
              </CardHeader>
              <CardContent className="pt-4">
                {evidenceList.length === 0 ? (
                  <div className="text-center py-10 text-slate-500 dark:text-slate-400">
                    <FileText className="w-10 h-10 mx-auto mb-2 text-slate-300 dark:text-slate-600" />
                    <p>No evidence uploaded yet</p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-700">
                    {evidenceList.map((ev) => (
                      <div key={ev.id} className="py-4 flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{ev.file_name}</span>
                            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300">{ev.evidence_type}</span>
                            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300">{ev.cas_domain}</span>
                          </div>
                          {ev.assessor_notes && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{ev.assessor_notes}</p>
                          )}
                          <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Uploaded {new Date(ev.uploaded_at).toLocaleDateString()}</p>
                        </div>
                        <a href={ev.file_url} target="_blank" rel="noopener noreferrer">
                          <Button variant="outline" size="sm" className="flex-shrink-0">
                            <ExternalLink className="w-3 h-3 mr-1" /> View
                          </Button>
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* SCORING TAB */}
          <TabsContent value="scoring" className="mt-4">
            {!intakeOk ? (
              <Card className="border-none shadow-xl">
                <CardContent className="pt-10 pb-10 flex flex-col items-center text-center gap-3">
                  <Lock className="w-12 h-12 text-slate-300 dark:text-slate-600" />
                  <h3 className="font-bold text-slate-700 dark:text-slate-300">Scoring Locked</h3>
                  <p className="text-slate-500 dark:text-slate-400 text-sm max-w-md">
                    All intake form fields must be completed before scoring functionality is available.
                  </p>
                </CardContent>
              </Card>
            ) : !canEnterScores(user?.role, user) ? (
              <AccessDenied message="Only CAS Accredited Assessors can enter AEA/AIS/SPI scores." />
            ) : assessment.assessor_email && assessment.assessor_email !== user?.email ? (
              <AccessDenied message="Only the assigned assessor for this assessment may enter scores." />
            ) : (
              <Tabs defaultValue="aea">
                <TabsList className="bg-slate-100 dark:bg-slate-800 p-1 rounded-xl mb-4">
                  <TabsTrigger value="aea" className="rounded-lg font-semibold text-sm px-4">
                    AEA {aeaScore && <span className="ml-1.5 text-xs bg-indigo-200 text-indigo-800 px-1.5 py-0.5 rounded-full">{aeaScore.total}</span>}
                  </TabsTrigger>
                  <TabsTrigger value="ais" className="rounded-lg font-semibold text-sm px-4">
                    AIS {aisScore && <span className="ml-1.5 text-xs bg-violet-200 text-violet-800 px-1.5 py-0.5 rounded-full">{aisScore.total}</span>}
                  </TabsTrigger>
                  <TabsTrigger value="spi" className="rounded-lg font-semibold text-sm px-4">
                    SPI {spiScore && <span className="ml-1.5 text-xs bg-emerald-200 text-emerald-800 px-1.5 py-0.5 rounded-full">{spiScore.total}</span>}
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="aea">
                  <AEAForm assessmentId={id} assessorEmail={user?.email} existingScore={aeaScore} onSaved={() => { refetchScores(); refetchAssessment(); }} />
                </TabsContent>
                <TabsContent value="ais">
                  <AISForm assessmentId={id} assessorEmail={user?.email} existingScore={aisScore} onSaved={() => { refetchScores(); refetchAssessment(); }} />
                </TabsContent>
                <TabsContent value="spi">
                  <SPIForm assessmentId={id} assessorEmail={user?.email} existingScore={spiScore} onSaved={() => { refetchScores(); refetchAssessment(); }} />
                </TabsContent>
              </Tabs>
            )}
          </TabsContent>
          {/* SIA TAB */}
          <TabsContent value="sia" className="mt-4">
            <Card className="border-none shadow-xl">
              <CardContent className="pt-5">
                {!canEnterScores(user?.role, user) ? (
                  <AccessDenied message="Only CAS Accredited Assessors can conduct the Sociological Impact Assessment." />
                ) : (
                  <SIAModule
                    assessmentId={id}
                    assessorEmail={user?.email}
                    existingRecord={siaRecord}
                    onSaved={refetchSIA}
                  />
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* DOCUMENTS TAB */}
          <TabsContent value="documents" className="mt-4">
            <Card className="border-none shadow-xl">
              <CardHeader className="border-b border-slate-100 dark:border-slate-700">
                <CardTitle className="text-slate-800 dark:text-slate-100">Output Documents</CardTitle>
              </CardHeader>
              <CardContent className="pt-5">
                <OutputDocumentsPanel assessment={assessment} onRefresh={refetchAssessment} />
              </CardContent>
            </Card>
          </TabsContent>

          {/* ALGORITHM SCAN TAB */}
          <TabsContent value="algorithm" className="mt-4">
            <AlgorithmScanReport assessment={assessment} />
          </TabsContent>

          {/* EXPORT TAB */}
          <TabsContent value="export" className="mt-4">
            <Card className="border-none shadow-xl">
              <CardHeader className="border-b border-slate-100 dark:border-slate-700">
                <CardTitle className="text-slate-800 dark:text-slate-100">Export Assessment</CardTitle>
              </CardHeader>
              <CardContent className="pt-5">
                {assessment.status === 'certified' || assessment.license_status === 'active' ? (
                  <div className="space-y-4">
                    <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800">
                      <p className="text-emerald-900 dark:text-emerald-200 text-sm font-medium">
                        ✓ Assessment Certified
                      </p>
                      <p className="text-emerald-800 dark:text-emerald-300 text-xs mt-1">
                        Completed on {assessment.certification_issued_at ? new Date(assessment.certification_issued_at).toLocaleDateString() : 'N/A'}
                      </p>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 text-sm">
                      Export this complete assessment as a PDF document to share with your organization.
                    </p>
                    <Button onClick={handleExportPDF} disabled={exporting} className="flex items-center gap-2">
                      <Download className="w-4 h-4" />
                      {exporting ? 'Exporting...' : 'Export to PDF'}
                    </Button>
                  </div>
                ) : assessment.status === 'denied' || assessment.authority_decision === 'denied' ? (
                  <div className="space-y-4">
                    <div className="p-4 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
                      <p className="text-red-800 dark:text-red-300 text-sm font-bold">⚠ Certification Denied</p>
                      <p className="text-red-700 dark:text-red-400 text-xs mt-1">
                        This assessment was denied. The denial record, violation notes, and full findings will be included in the exported report.
                      </p>
                    </div>
                    <Button onClick={handleExportPDF} disabled={exporting} className="flex items-center gap-2 bg-red-600 hover:bg-red-700">
                      <Download className="w-4 h-4" />
                      {exporting ? 'Exporting...' : 'Export Denial Report (PDF)'}
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="p-4 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                      <p className="text-slate-700 dark:text-slate-300 text-sm font-medium">
                        Assessment In Progress
                      </p>
                      <p className="text-slate-600 dark:text-slate-400 text-xs mt-2">
                        Current status: <span className="font-semibold">{assessment.status.replace(/_/g, ' ').toUpperCase()}</span>. You can still export a draft report at any stage.
                      </p>
                    </div>
                    <Button onClick={handleExportPDF} disabled={exporting} variant="outline" className="flex items-center gap-2">
                      <Download className="w-4 h-4" />
                      {exporting ? 'Exporting...' : 'Export Draft Report (PDF)'}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* CERTIFICATION TAB */}
          <TabsContent value="certification" className="mt-4 space-y-5">
            <Card className="border-none shadow-xl">
              <CardHeader className="border-b border-slate-100 dark:border-slate-700">
                <CardTitle className="text-slate-800 dark:text-slate-100">Rule Enforcement</CardTitle>
              </CardHeader>
              <CardContent className="pt-5 space-y-4">
                <RuleEnforcementPanel aeaScore={aeaScore} aisScore={aisScore} spiScore={spiScore} />
                <ViolationNotesPanel
                  assessment={assessment}
                  user={user}
                  violations={getViolations(aeaScore?.total ?? null, aisScore?.total ?? null, spiScore?.total ?? null)}
                  onRefresh={refetchAssessment}
                />
              </CardContent>
            </Card>

            <Card className="border-none shadow-xl">
              <CardHeader className="border-b border-slate-100 dark:border-slate-700">
                <CardTitle className="text-slate-800 dark:text-slate-100">Certification Workflow</CardTitle>
              </CardHeader>
              <CardContent className="pt-5">
                <CertificationWorkflow
                  assessment={assessment}
                  user={user}
                  aeaScore={aeaScore}
                  aisScore={aisScore}
                  spiScore={spiScore}
                  onRefresh={refetchAssessment}
                />
                <CertificationStatementDownload assessment={assessment} />
              </CardContent>
            </Card>
          </TabsContent>

        </Tabs>
      </div>
    </div>
  );
}