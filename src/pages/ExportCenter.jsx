import React, { useState, useRef, useMemo, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import {
  Download, Upload, FileText, Building2, Settings,
  CheckCircle, Loader2, X, ImageIcon, MessageSquare, FlaskConical, User
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";
import IdentityVerifyDialog from "@/components/export/IdentityVerifyDialog";

const LOGO_STORAGE_KEY = "cas_asm_logo_url";

export default function ExportCenter() {
  const [user, setUser] = useState(null);
  const [selectedAssessment, setSelectedAssessment] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [logoUrl, setLogoUrl] = useState(() => localStorage.getItem(LOGO_STORAGE_KEY) || "");
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [tab, setTab] = useState("export");
  const [exportComments, setExportComments] = useState("");
  const [showVerifyDialog, setShowVerifyDialog] = useState(false);
  const [pendingExportFn, setPendingExportFn] = useState(null);
  const fileInputRef = useRef(null);
  const { toast } = useToast();

  useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {});
  }, []);

  const isAdmin = user?.role === "admin" || user?.full_name?.toLowerCase() === "delante";

  const { data: allAssessments = [] } = useQuery({
    queryKey: ["all-assessments-export"],
    queryFn: () => base44.entities.Assessment.list("-created_date", 200),
    enabled: !!user,
  });

  const visibleAssessments = useMemo(() => {
    if (!user) return [];
    // Enterprise assessments are routed through the Export Approvals workflow,
    // not the standard Export Center.
    const nonEnterprise = allAssessments.filter((a) => !a.is_enterprise);
    if (isAdmin) return nonEnterprise;
    return nonEnterprise.filter(
      (a) => a.assessor_email === user.email || a.created_by === user.email
    );
  }, [allAssessments, user, isAdmin]);



  const doExport = async (assessment, fnName, reportLabel) => {
    setExporting(`${assessment.id}:${fnName}`);
    if (fnName === "exportAssessmentPDF") {
      toast({
        title: "Generating APA Research Report…",
        description: "This writes a full academic paper with AI and can take up to a minute. Please keep this tab open.",
      });
    }
    try {
      const res = await base44.functions.invoke(fnName, { assessmentId: assessment.id });
      const fileUrl = res?.data?.fileUrl;
      if (!fileUrl) throw new Error(res?.data?.error || "PDF was not generated.");

      const slug = reportLabel.replace(/[^a-z0-9]+/gi, "_");
      const link = document.createElement("a");
      link.href = fileUrl;
      link.download = `C.A.S._${slug}_${assessment.system_product_name.replace(/\s+/g, "_")}_${new Date().toISOString().slice(0, 10)}.pdf`;
      link.target = "_blank";
      link.click();

      toast({ title: "Export Complete", description: `Your ${reportLabel} has been downloaded.` });
    } catch (err) {
      toast({ title: "Export Failed", description: err.message, variant: "destructive" });
    } finally {
      setExporting(false);
    }
  };

  const handleExportClick = (assessment, fnName, reportLabel) => {
    const isResearch = assessment.assessment_type === "Research";
    const isOwnResearch = !isAdmin && isResearch;
    if (isOwnResearch) {
      setPendingExportFn(() => () => doExport(assessment, fnName, reportLabel));
      setShowVerifyDialog(true);
    } else {
      doExport(assessment, fnName, reportLabel);
    }
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setLogoUrl(file_url);
      localStorage.setItem(LOGO_STORAGE_KEY, file_url);
      toast({ title: "Logo Uploaded", description: "C.A.S. logo saved for all future PDF exports." });
    } catch (err) {
      toast({ title: "Upload Failed", description: err.message, variant: "destructive" });
    } finally {
      setUploadingLogo(false);
    }
  };

  const clearLogo = () => {
    setLogoUrl("");
    localStorage.removeItem(LOGO_STORAGE_KEY);
    toast({ title: "Logo Removed" });
  };

  const statusColor = (status) => {
    if (status === "certified") return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300";
    if (status === "denied") return "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300";
    if (status === "in_review" || status === "scoring") return "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300";
    return "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300";
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 p-6 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-indigo-600 to-purple-700 rounded-xl flex items-center justify-center">
              <FileText className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Export Center</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {isAdmin ? "Generate professional C.A.S. PDF reports" : "Download your assessment reports"}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setTab("export")}
              className={`text-sm px-4 py-2 rounded-lg font-semibold transition-colors ${tab === "export" ? "bg-indigo-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"}`}
            >
              <FileText className="w-4 h-4 inline mr-1.5" />Export
            </button>
            {isAdmin && (
              <button
                onClick={() => setTab("settings")}
                className={`text-sm px-4 py-2 rounded-lg font-semibold transition-colors ${tab === "settings" ? "bg-indigo-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"}`}
              >
                <Settings className="w-4 h-4 inline mr-1.5" />Settings
              </button>
            )}
          </div>
        </div>

        {/* EXPORT TAB */}
        {tab === "export" && (
          <div className="space-y-4">
            {/* Optional comments */}
            <Card className="border border-slate-200 dark:border-slate-700/50 shadow-none dark:bg-slate-900/60">
              <CardHeader className="pb-2 pt-4">
                <CardTitle className="text-sm text-slate-700 dark:text-slate-300 flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-indigo-400" /> Scorer Comments <span className="text-slate-400 font-normal">(optional — applies to export)</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="pb-4">
                <Textarea
                  value={exportComments}
                  onChange={(e) => setExportComments(e.target.value)}
                  placeholder="Add any official comments, observations, or notes…"
                  rows={2}
                  className="dark:bg-slate-800 dark:border-slate-600 dark:text-slate-200 resize-none text-sm"
                />
              </CardContent>
            </Card>

            {/* Assessment list */}
            <Card className="border-none shadow-lg dark:bg-slate-900/60 dark:border dark:border-slate-700/50">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base text-slate-800 dark:text-slate-200 flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-indigo-500" />
                    {isAdmin ? "All Assessments" : "My Assessments"}
                  </CardTitle>
                  <span className="text-xs bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 px-2 py-1 rounded-full font-semibold">
                    {visibleAssessments.length} assessment{visibleAssessments.length !== 1 ? "s" : ""}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {visibleAssessments.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
                    No assessments found.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-700/50">
                    {visibleAssessments.map((a) => {
                      const isResearch = a.assessment_type === "Research";
                      const hasFullReport = !!a.output_documents;

                      return (
                        <div
                          key={a.id}
                          className="flex items-center gap-4 px-6 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors flex-wrap"
                        >
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-1">
                              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {a.system_product_name}
                              </p>
                              {isResearch && (
                                <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 font-semibold flex items-center gap-1">
                                  <FlaskConical className="w-3 h-3" /> Research
                                </span>
                              )}
                              <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${statusColor(a.status)}`}>
                                {a.status.replace(/_/g, " ")}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{a.organization_name}</p>
                            {a.assessor_email && (
                              <p className="text-xs text-slate-400 dark:text-slate-500 flex items-center gap-1 mt-0.5">
                                <User className="w-3 h-3" /> {a.assessor_email}
                              </p>
                            )}
                            {!hasFullReport && (
                              <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                                Tech Report unavailable — generate the Full Assessment Report in the assessment's Documents tab first.
                              </p>
                            )}
                          </div>

                          <div className="flex flex-col gap-2 flex-shrink-0 sm:flex-row">
                            <Button
                              size="sm"
                              disabled={!!exporting}
                              onClick={() => handleExportClick(a, "exportAssessmentPDF", "APA Research Report")}
                              className="gap-1 bg-indigo-600 hover:bg-indigo-700 text-white"
                              title="APA-formatted narrative research report"
                            >
                              {exporting === `${a.id}:exportAssessmentPDF` ? (
                                <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Generating… (up to 1 min)</>
                              ) : (
                                <><FileText className="w-3.5 h-3.5" /> APA Research Report</>
                              )}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={!!exporting || !hasFullReport}
                              onClick={() => handleExportClick(a, "exportTechReportPDF", "Research Tech Report")}
                              className="gap-1 border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 disabled:opacity-50"
                              title={hasFullReport
                                ? "Full Assessment Report — exact mirror of the Documents tab"
                                : "Generate the Full Assessment Report first: open the assessment → Documents tab → Generate Report"}
                            >
                              {exporting === `${a.id}:exportTechReportPDF` ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Download className="w-3.5 h-3.5" />
                              )}
                              Research/Tech Report
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* SETTINGS TAB (admin only) */}
        {tab === "settings" && isAdmin && (
          <Card className="border-none shadow-lg dark:bg-slate-900/60 dark:border dark:border-slate-700/50">
            <CardHeader>
              <CardTitle className="text-base text-slate-800 dark:text-slate-200 flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-indigo-500" /> C.A.S. Logo for PDF Reports
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Upload your C.A.S. logo to appear on all exported PDF reports.
              </p>
              {logoUrl ? (
                <div className="space-y-3">
                  <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-4 flex items-center gap-4 bg-slate-50 dark:bg-slate-800/50">
                    <img src={logoUrl} alt="C.A.S. Logo" className="h-16 w-auto object-contain rounded-lg" />
                    <div className="flex-1">
                      <p className="font-semibold text-slate-800 dark:text-slate-200 text-sm flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-emerald-500" /> Logo uploaded
                      </p>
                    </div>
                    <Button variant="ghost" size="icon" onClick={clearLogo} className="text-slate-400 hover:text-red-500">
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                  <Button variant="outline" onClick={() => fileInputRef.current?.click()} disabled={uploadingLogo}>
                    {uploadingLogo ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                    Replace Logo
                  </Button>
                </div>
              ) : (
                <div onClick={() => fileInputRef.current?.click()} className="border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-xl p-8 text-center cursor-pointer hover:border-indigo-400 dark:hover:border-indigo-500 transition-colors">
                  {uploadingLogo ? <Loader2 className="w-8 h-8 mx-auto text-indigo-400 animate-spin mb-2" /> : <Upload className="w-8 h-8 mx-auto text-slate-400 mb-2" />}
                  <p className="font-semibold text-slate-700 dark:text-slate-300 text-sm">{uploadingLogo ? "Uploading…" : "Click to upload C.A.S. logo"}</p>
                  <p className="text-xs text-slate-400 mt-1">PNG, JPG, SVG</p>
                </div>
              )}
              <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
            </CardContent>
          </Card>
        )}
      </div>

      <IdentityVerifyDialog
        open={showVerifyDialog}
        onClose={() => { setShowVerifyDialog(false); setPendingExportFn(null); }}
        onVerified={() => { if (pendingExportFn) pendingExportFn(); }}
        userEmail={user?.email}
      />
    </div>
  );
}