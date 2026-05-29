import React, { useState, useRef, useMemo, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import {
  Search, Download, Upload, FileText, Building2, Shield, Settings,
  CheckCircle, Loader2, X, ImageIcon, MessageSquare, ChevronDown, FlaskConical, Lock
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";
import IdentityVerifyDialog from "@/components/export/IdentityVerifyDialog";
import { canViewAllAssessments } from "@/lib/roles";

const LOGO_STORAGE_KEY = "cas_asm_logo_url";

// Deduplication: keep only most recent record per key
const deduplicateByKey = (records, keyFn, timestampFn) => {
  const map = new Map();
  records.forEach((record) => {
    const key = keyFn(record);
    const timestamp = timestampFn(record) || 0;
    const existing = map.get(key);
    if (!existing || timestamp > (timestampFn(existing) || 0)) {
      map.set(key, record);
    }
  });
  return Array.from(map.values());
};

export default function ExportCenter() {
  const [user, setUser] = useState(null);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [logoUrl, setLogoUrl] = useState(() => localStorage.getItem(LOGO_STORAGE_KEY) || "");
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [tab, setTab] = useState("export");
  const [exportComments, setExportComments] = useState("");
  const [showVerifyDialog, setShowVerifyDialog] = useState(false);
  const [pendingExportFn, setPendingExportFn] = useState(null);
  const fileInputRef = useRef(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef(null);
  const { toast } = useToast();

  useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {});
  }, []);

  const isAdmin = user?.role === "admin" || user?.full_name?.toLowerCase() === "delante";
  const isResearcher = user?.role === "researcher" || (Array.isArray(user?.roles) && user.roles.includes("researcher"));

  const { data: allAssessments = [] } = useQuery({
    queryKey: ["all-assessments-export"],
    queryFn: () => base44.entities.Assessment.list("-created_date", 200),
    enabled: !!user,
  });

  const { data: allRuns = [] } = useQuery({
    queryKey: ["all-runs-export"],
    queryFn: () => base44.entities.ASMRun.list("-created_date", 200),
    enabled: !!user,
  });

  const { data: allPressure = [] } = useQuery({
    queryKey: ["all-pressure-export"],
    queryFn: () => base44.entities.SocialPressureInput.list("-created_date", 200),
    enabled: !!user,
  });

  const { data: allDSARisks = [] } = useQuery({
    queryKey: ["all-dsa-risks-export"],
    queryFn: () => base44.entities.DSARiskSnapshot.list("-timestamp", 200),
    enabled: !!user,
  });

  // All users see all assessments
  const visibleAssessments = useMemo(() => {
    if (!user) return [];
    return allAssessments;
  }, [allAssessments, user]);

  const companyOptions = useMemo(() => {
    const names = new Set();
    
    // Deduplicate assessments first
    const deduplicatedAssessments = deduplicateByKey(
      visibleAssessments,
      (a) => a.system_product_name,
      (a) => new Date(a.updated_date).getTime()
    );
    
    deduplicatedAssessments.forEach((a) => {
      if (a.organization_name) names.add(a.organization_name);
      if (a.system_product_name) names.add(a.system_product_name);
    });
    
    if (isAdmin) {
      // Deduplicate runs
      const deduplicatedRuns = deduplicateByKey(
        allRuns,
        (r) => r.run_identifier,
        (r) => new Date(r.started_at).getTime()
      );
      deduplicatedRuns.forEach((r) => { if (r.target_identifier) names.add(r.target_identifier); });
      
      // Deduplicate pressure records
      const deduplicatedPressure = deduplicateByKey(
        allPressure,
        (p) => (p.website_label || p.platform || p.website_url),
        (p) => new Date(p.updated_date).getTime()
      );
      deduplicatedPressure.forEach((p) => {
        if (p.website_label) names.add(p.website_label);
        if (p.website_url) names.add(p.website_url);
        if (p.platform) names.add(p.platform);
        if (p.snapshot_label) names.add(p.snapshot_label);
      });
      
      // Deduplicate DSA risks
      const deduplicatedDSA = deduplicateByKey(
        allDSARisks,
        (d) => d.platform,
        (d) => new Date(d.timestamp).getTime()
      );
      deduplicatedDSA.forEach((d) => { if (d.platform) names.add(d.platform); });
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [visibleAssessments, allRuns, allPressure, allDSARisks, isAdmin]);

  const filteredOptions = useMemo(() => {
    if (!search.trim()) return companyOptions;
    const q = search.trim().toLowerCase();
    return companyOptions.filter((name) => name.toLowerCase().includes(q));
  }, [companyOptions, search]);

  const handleSearch = () => {
    if (!search.trim()) return;
    const q = search.trim().toLowerCase();

    let matchedAssessments = visibleAssessments.filter(
      (a) =>
        a.organization_name?.toLowerCase().includes(q) ||
        a.system_product_name?.toLowerCase().includes(q) ||
        a.primary_url?.toLowerCase().includes(q)
    );

    let matchedRuns = isAdmin ? allRuns.filter(
      (r) =>
        r.target_identifier?.toLowerCase().includes(q)
    ) : [];

    let matchedPressure = isAdmin ? allPressure.filter(
      (p) =>
        p.website_label?.toLowerCase().includes(q) ||
        p.website_url?.toLowerCase().includes(q) ||
        p.snapshot_label?.toLowerCase().includes(q) ||
        p.platform?.toLowerCase().includes(q)
    ) : [];

    let matchedDSARisks = isAdmin ? allDSARisks.filter(
      (d) =>
        d.platform?.toLowerCase().includes(q)
    ) : [];

    // Deduplicate: keep only most recent per assessment/run/platform
    matchedAssessments = deduplicateByKey(
      matchedAssessments,
      (a) => a.system_product_name,
      (a) => new Date(a.updated_date).getTime()
    );
    matchedRuns = deduplicateByKey(
      matchedRuns,
      (r) => r.run_identifier,
      (r) => new Date(r.started_at).getTime()
    );
    matchedPressure = deduplicateByKey(
      matchedPressure,
      (p) => (p.website_label || p.platform || p.website_url),
      (p) => new Date(p.updated_date).getTime()
    );
    matchedDSARisks = deduplicateByKey(
      matchedDSARisks,
      (d) => d.platform,
      (d) => new Date(d.timestamp).getTime()
    );

    setResults({ matchedAssessments, matchedRuns, matchedPressure, matchedDSARisks, query: search.trim() });
  };

  const doExport = async () => {
    if (!results) return;
    setExporting(true);
    try {
      // Validate records still exist before export
      const validAssessmentIds = results.matchedAssessments.filter(
        (a) => allAssessments.some(existing => existing.id === a.id)
      ).map((a) => a.id);
      
      const validRunIds = results.matchedRuns.filter(
        (r) => allRuns.some(existing => existing.id === r.id)
      ).map((r) => r.id);
      
      const validPressureIds = results.matchedPressure.filter(
        (p) => allPressure.some(existing => existing.id === p.id)
      ).map((p) => p.id);
      
      const validDsaIds = (results.matchedDSARisks || []).filter(
        (d) => allDSARisks.some(existing => existing.id === d.id)
      ).map((d) => d.id);

      const res = await base44.functions.invoke("exportCompanyPDF", {
        query: results.query,
        assessmentIds: validAssessmentIds,
        runIds: validRunIds,
        pressureIds: validPressureIds,
        dsaRiskIds: validDsaIds,
        logoUrl: logoUrl || null,
        exportedByName: user?.full_name || user?.email || "Unknown",
        exportedByEmail: user?.email || "",
        exportComments: exportComments.trim() || null,
      });

      const base64 = res.data.pdf;
      const byteChars = atob(base64);
      const byteArr = new Uint8Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i++) byteArr[i] = byteChars.charCodeAt(i);
      const blob = new Blob([byteArr], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `ASM_Report_${results.query.replace(/\s+/g, "_")}_${new Date().toISOString().slice(0, 10)}.pdf`;
      link.click();
      URL.revokeObjectURL(url);

      toast({ title: "Export Complete", description: "Your PDF report has been downloaded." });
    } catch (err) {
      toast({ title: "Export Failed", description: err.message, variant: "destructive" });
    } finally {
      setExporting(false);
    }
  };

  const handleExport = () => {
    if (!results) return;
    const hasResearch = results.matchedAssessments.some((a) => a.assessment_type === "Research");
    const isOwnResearch = !isAdmin && (isResearcher || results.matchedAssessments.some((a) => a.assessor_email === user?.email && a.assessment_type === "Research"));

    if (hasResearch && isOwnResearch) {
      // Require identity verification
      setPendingExportFn(() => doExport);
      setShowVerifyDialog(true);
    } else {
      doExport();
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
      toast({ title: "Logo Uploaded", description: "ASM logo saved for all future PDF exports." });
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

  const totalFound = results
    ? results.matchedAssessments.length + results.matchedRuns.length + results.matchedPressure.length + (results.matchedDSARisks?.length || 0)
    : 0;

  const myAssessments = useMemo(() => {
    if (!user) return [];
    let assessments = allAssessments.filter(
      (a) => a.assessor_email === user.email || a.created_by === user.email
    );
    // Keep only most recent per system
    assessments = deduplicateByKey(
      assessments,
      (a) => a.system_product_name,
      (a) => new Date(a.updated_date).getTime()
    );
    return assessments;
  }, [allAssessments, user]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 p-6 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-indigo-600 to-purple-700 rounded-xl flex items-center justify-center">
              <FileText className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Export Center</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {isAdmin ? "Generate professional ASM PDF reports" : "Download your own assessment reports"}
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
            {!isAdmin && (
              <button
                onClick={() => setTab("my")}
                className={`text-sm px-4 py-2 rounded-lg font-semibold transition-colors ${tab === "my" ? "bg-indigo-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"}`}
              >
                <Download className="w-4 h-4 inline mr-1.5" />My Reports
              </button>
            )}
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

        {/* MY REPORTS TAB (non-admin users) */}
        {tab === "my" && !isAdmin && (
          <div className="space-y-3">
            <Card className="border-none shadow-lg dark:bg-slate-900/60 dark:border dark:border-slate-700/50">
              <CardHeader className="pb-3">
                <CardTitle className="text-base text-slate-800 dark:text-slate-200 flex items-center gap-2">
                  <Download className="w-4 h-4 text-indigo-500" /> My Assessments
                </CardTitle>
              </CardHeader>
              <CardContent>
                {myAssessments.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">You have no assessments yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-700">
                    {myAssessments.map((a) => (
                      <MyAssessmentRow key={a.id} assessment={a} user={user} logoUrl={logoUrl} exportComments={exportComments} toast={toast} />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* EXPORT TAB */}
        {tab === "export" && (
          <>
            <Card className="border-none shadow-lg dark:bg-slate-900/60 dark:border dark:border-slate-700/50">
              <CardHeader className="pb-3">
                <CardTitle className="text-base text-slate-800 dark:text-slate-200 flex items-center gap-2">
                  <Search className="w-4 h-4 text-indigo-500" /> Search {isAdmin ? "Company or Website" : "Your Assessments"}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex gap-2">
                  <div className="relative flex-1" ref={dropdownRef}>
                    <Input
                     value={search}
                     onChange={(e) => { setSearch(e.target.value); setShowDropdown(true); }}
                     onFocus={() => { if (search.trim()) setShowDropdown(true); }}
                     onBlur={() => setTimeout(() => setShowDropdown(false), 150)}
                     onKeyDown={(e) => { if (e.key === "Enter") { handleSearch(); setShowDropdown(false); } if (e.key === "Escape") setShowDropdown(false); }}
                     placeholder="Select or type a company name, website, or system…"
                     className="dark:bg-slate-800 dark:border-slate-600 dark:text-slate-200 pr-8"
                     autoComplete="off"
                     name="export-search-field"
                    />
                    <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                    {showDropdown && filteredOptions.length > 0 && (
                      <div className="absolute z-50 mt-1 w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-xl shadow-xl max-h-64 overflow-y-auto">
                        {filteredOptions.map((name) => (
                          <button
                            key={name}
                            type="button"
                            onMouseDown={() => {
                            setSearch(name);
                            setShowDropdown(false);
                            setTimeout(() => {
                              const q = name.toLowerCase();
                              let matchedAssessments = visibleAssessments.filter(
                                (a) =>
                                  a.organization_name?.toLowerCase().includes(q) ||
                                  a.system_product_name?.toLowerCase().includes(q) ||
                                  a.primary_url?.toLowerCase().includes(q)
                              );
                              let matchedRuns = isAdmin ? allRuns.filter(
                                (r) => r.target_identifier?.toLowerCase().includes(q)
                              ) : [];
                              let matchedPressure = isAdmin ? allPressure.filter(
                                (p) =>
                                  p.website_label?.toLowerCase().includes(q) ||
                                  p.website_url?.toLowerCase().includes(q) ||
                                  p.snapshot_label?.toLowerCase().includes(q) ||
                                  p.platform?.toLowerCase().includes(q)
                              ) : [];
                              let matchedDSARisks = isAdmin ? allDSARisks.filter(
                                (d) => d.platform?.toLowerCase().includes(q)
                              ) : [];
                              
                              // Deduplicate
                              matchedAssessments = deduplicateByKey(
                                matchedAssessments,
                                (a) => a.system_product_name,
                                (a) => new Date(a.updated_date).getTime()
                              );
                              matchedRuns = deduplicateByKey(
                                matchedRuns,
                                (r) => r.run_identifier,
                                (r) => new Date(r.started_at).getTime()
                              );
                              matchedPressure = deduplicateByKey(
                                matchedPressure,
                                (p) => (p.website_label || p.platform || p.website_url),
                                (p) => new Date(p.updated_date).getTime()
                              );
                              matchedDSARisks = deduplicateByKey(
                                matchedDSARisks,
                                (d) => d.platform,
                                (d) => new Date(d.timestamp).getTime()
                              );
                              
                              setResults({ matchedAssessments, matchedRuns, matchedPressure, matchedDSARisks, query: name });
                            }, 0);
                          }}
                            className="w-full text-left px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-900/40 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors first:rounded-t-xl last:rounded-b-xl"
                          >
                            {name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <Button onClick={handleSearch} disabled={!search.trim()} className="bg-indigo-600 hover:bg-indigo-700 text-white px-5">
                    <Search className="w-4 h-4" />
                    Search
                  </Button>
                </div>
              </CardContent>
            </Card>

            {results && (
              <>
                <Card className="border-none shadow-lg dark:bg-slate-900/60 dark:border dark:border-slate-700/50">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base text-slate-800 dark:text-slate-200">
                        Results for "{results.query}"
                      </CardTitle>
                      <span className="text-xs bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 px-2 py-1 rounded-full font-semibold">
                        {totalFound} record{totalFound !== 1 ? "s" : ""} found
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <ResultSection
                      icon={<Building2 className="w-4 h-4 text-indigo-500" />}
                      title="CAS Assessments"
                      count={results.matchedAssessments.length}
                      items={results.matchedAssessments.map((a) => ({
                        primary: a.organization_name,
                        secondary: `${a.system_product_name} · ${a.assessment_type} · ${a.status.replace("_", " ")}`,
                        meta: a.primary_url,
                        isResearch: a.assessment_type === "Research",
                      }))}
                    />
                    {isAdmin && (
                      <>
                        <ResultSection
                          icon={<Shield className="w-4 h-4 text-purple-500" />}
                          title="ASM Observation Runs"
                          count={results.matchedRuns.length}
                          items={results.matchedRuns.map((r) => ({
                            primary: r.target_identifier,
                            secondary: `${r.target_type || "—"} · ${r.status}${r.final_asm_score != null ? ` · ASM: ${r.final_asm_score.toFixed(1)}` : ""}`,
                            meta: r.run_identifier,
                          }))}
                        />
                        <ResultSection
                          icon={<FileText className="w-4 h-4 text-emerald-500" />}
                          title="Attention Pressure Index Records"
                          count={results.matchedPressure.length}
                          items={results.matchedPressure.map((p) => ({
                            primary: p.website_label || p.platform,
                            secondary: `API Score: ${p.attention_pressure_index?.toFixed(1) ?? "—"} · ${p.platform}`,
                            meta: p.website_url || p.snapshot_label || "",
                          }))}
                        />
                        <ResultSection
                          icon={<Shield className="w-4 h-4 text-cyan-500" />}
                          title="DSA Risk Snapshots"
                          count={results.matchedDSARisks?.length || 0}
                          items={(results.matchedDSARisks || []).map((d) => ({
                            primary: d.platform,
                            secondary: `Risk: ${d.risk_classification} · Score: ${d.total_risk_score}/100`,
                            meta: d.snapshot_label || new Date(d.timestamp).toLocaleDateString(),
                          }))}
                        />
                      </>
                    )}
                    {totalFound === 0 && (
                      <div className="text-center py-6 text-slate-500 dark:text-slate-400 italic text-sm">
                        No records found matching "{results.query}".
                      </div>
                    )}
                  </CardContent>
                </Card>

                {totalFound > 0 && (
                  <div className="space-y-3">
                    <Card className="border border-slate-200 dark:border-slate-700/50 shadow-none dark:bg-slate-900/60">
                      <CardHeader className="pb-2 pt-4">
                        <CardTitle className="text-sm text-slate-700 dark:text-slate-300 flex items-center gap-2">
                          <MessageSquare className="w-4 h-4 text-indigo-400" /> Scorer Comments <span className="text-slate-400 font-normal">(optional)</span>
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="pb-4">
                        <Textarea
                          value={exportComments}
                          onChange={(e) => setExportComments(e.target.value)}
                          placeholder="Add any official comments, observations, or notes…"
                          rows={3}
                          className="dark:bg-slate-800 dark:border-slate-600 dark:text-slate-200 resize-none text-sm"
                        />
                      </CardContent>
                    </Card>

                    {results.matchedAssessments.some((a) => a.assessment_type === "Research") && !isAdmin && (
                      <div className="flex items-start gap-2 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl text-sm text-amber-800 dark:text-amber-300">
                        <Lock className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-500" />
                        Research reports require identity verification before download.
                      </div>
                    )}

                    <div className="flex items-center justify-between bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-700/50 rounded-xl p-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-slate-800 dark:text-slate-200">Ready to Export</p>
                          {results.matchedDSARisks?.length > 0 && (
                            <span className="text-xs px-2 py-0.5 rounded-full bg-cyan-100 dark:bg-cyan-900/40 text-cyan-700 dark:text-cyan-300 font-bold">DSA</span>
                          )}
                        </div>
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                          {totalFound} records will be compiled into a professional PDF report.
                        </p>
                      </div>
                      <Button
                        onClick={handleExport}
                        disabled={exporting}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white px-6"
                      >
                        {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                        {exporting ? "Generating PDF…" : "Export PDF"}
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {/* SETTINGS TAB (admin only) */}
        {tab === "settings" && isAdmin && (
          <Card className="border-none shadow-lg dark:bg-slate-900/60 dark:border dark:border-slate-700/50">
            <CardHeader>
              <CardTitle className="text-base text-slate-800 dark:text-slate-200 flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-indigo-500" /> ASM Logo for PDF Reports
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Upload your ASM logo to appear on all exported PDF reports.
              </p>
              {logoUrl ? (
                <div className="space-y-3">
                  <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-4 flex items-center gap-4 bg-slate-50 dark:bg-slate-800/50">
                    <img src={logoUrl} alt="ASM Logo" className="h-16 w-auto object-contain rounded-lg" />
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
                  <p className="font-semibold text-slate-700 dark:text-slate-300 text-sm">{uploadingLogo ? "Uploading…" : "Click to upload ASM logo"}</p>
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

function MyAssessmentRow({ assessment, user, logoUrl, exportComments, toast, hasDSA }) {
  const [exporting, setExporting] = useState(false);
  const [showVerify, setShowVerify] = useState(false);

  const isResearch = assessment.assessment_type === "Research";
  const isDenied = assessment.status === "denied" || assessment.authority_decision === "denied";
  const canDownload = isResearch
    ? assessment.status === "research_approved" || assessment.status === "certified"
    : assessment.status === "certified" || assessment.license_status === "active" || isDenied;

  const doExport = async () => {
    setExporting(true);
    try {
      const res = await base44.functions.invoke("exportCompanyPDF", {
        query: assessment.organization_name,
        assessmentIds: [assessment.id],
        runIds: [],
        pressureIds: [],
        dsaRiskIds: [],
        logoUrl: logoUrl || null,
        exportedByName: user?.full_name || user?.email || "Unknown",
        exportedByEmail: user?.email || "",
        exportComments: exportComments || null,
      });
      const base64 = res.data.pdf;
      const byteChars = atob(base64);
      const byteArr = new Uint8Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i++) byteArr[i] = byteChars.charCodeAt(i);
      const blob = new Blob([byteArr], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${assessment.system_product_name}-Report.pdf`;
      link.click();
      URL.revokeObjectURL(url);
      toast({ title: "Downloaded", description: `${assessment.system_product_name} report downloaded.` });
    } catch (err) {
      toast({ title: "Export Failed", description: err.message, variant: "destructive" });
    } finally {
      setExporting(false);
    }
  };

  const handleClick = () => {
    if (isResearch) {
      setShowVerify(true);
    } else {
      doExport();
    }
  };

  return (
    <div className="py-3 flex items-center justify-between gap-4">
      <div className="flex-1 min-w-0">
         <div className="flex items-center gap-2 flex-wrap">
           <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">{assessment.system_product_name}</p>
           {isResearch && (
             <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 font-semibold flex items-center gap-1">
               <FlaskConical className="w-3 h-3" /> Research
             </span>
           )}
           {hasDSA && (
             <span className="text-xs px-2 py-0.5 rounded-full bg-cyan-100 dark:bg-cyan-900/40 text-cyan-700 dark:text-cyan-300 font-bold">DSA</span>
           )}
           <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${canDownload ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
             {assessment.status.replace(/_/g, " ")}
           </span>
         </div>
        <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">{assessment.organization_name}</p>
      </div>
      <Button
        size="sm"
        variant="outline"
        disabled={!canDownload || exporting}
        onClick={handleClick}
        className="flex-shrink-0 gap-1"
        title={!canDownload ? (isResearch ? "Awaiting admin approval" : "Not yet certified") : "Download PDF"}
      >
        {exporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : isResearch ? <Lock className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
        {canDownload ? "Download" : "Pending"}
      </Button>

      <IdentityVerifyDialog
        open={showVerify}
        onClose={() => setShowVerify(false)}
        onVerified={() => { setShowVerify(false); doExport(); }}
        userEmail={user?.email}
      />
    </div>
  );
}

function ResultSection({ icon, title, count, items }) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        {icon}
        <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">{title}</span>
        <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${count > 0 ? "bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300" : "bg-slate-100 dark:bg-slate-800 text-slate-500"}`}>
          {count}
        </span>
      </div>
      {count > 0 && (
        <div className="space-y-1 ml-6">
          {items.map((item, i) => (
            <div key={i} className="flex items-start gap-3 py-1.5 border-b border-slate-100 dark:border-slate-700/50 last:border-0">
              {item.isResearch ? <FlaskConical className="w-3.5 h-3.5 text-amber-500 mt-0.5 flex-shrink-0" /> : <CheckCircle className="w-3.5 h-3.5 text-emerald-500 mt-0.5 flex-shrink-0" />}
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{item.primary}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{item.secondary}</p>
                {item.meta && <p className="text-xs text-slate-400 dark:text-slate-500 font-mono truncate">{item.meta}</p>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}