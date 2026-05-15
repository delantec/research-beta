import React, { useState, useRef, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Search, Download, Upload, FileText, Building2, Shield, Settings, CheckCircle, Loader2, X, ImageIcon, MessageSquare, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";

const LOGO_STORAGE_KEY = "cas_asm_logo_url";

export default function ExportCenter() {
  const [search, setSearch] = useState("");
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [logoUrl, setLogoUrl] = useState(() => localStorage.getItem(LOGO_STORAGE_KEY) || "");
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [tab, setTab] = useState("export"); // "export" | "settings"
  const [exportComments, setExportComments] = useState("");
  const fileInputRef = useRef(null);
  const { toast } = useToast();

  const { data: allAssessments = [] } = useQuery({
    queryKey: ["all-assessments-export"],
    queryFn: () => base44.entities.Assessment.list("-created_date", 200),
  });

  const { data: allRuns = [] } = useQuery({
    queryKey: ["all-runs-export"],
    queryFn: () => base44.entities.ASMRun.list("-created_date", 200),
  });

  const { data: allPressure = [] } = useQuery({
    queryKey: ["all-pressure-export"],
    queryFn: () => base44.entities.SocialPressureInput.list("-created_date", 200),
  });

  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef(null);

  const companyOptions = useMemo(() => {
    const names = new Set();
    allAssessments.forEach((a) => {
      if (a.organization_name) names.add(a.organization_name);
      if (a.system_product_name) names.add(a.system_product_name);
    });
    allRuns.forEach((r) => {
      if (r.target_identifier) names.add(r.target_identifier);
    });
    allPressure.forEach((p) => {
      if (p.website_label) names.add(p.website_label);
      if (p.website_url) names.add(p.website_url);
      if (p.platform) names.add(p.platform);
      if (p.snapshot_label) names.add(p.snapshot_label);
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [allAssessments, allRuns, allPressure]);

  const filteredOptions = useMemo(() => {
    if (!search.trim()) return companyOptions;
    const q = search.trim().toLowerCase();
    return companyOptions.filter((name) => name.toLowerCase().includes(q));
  }, [companyOptions, search]);

  const handleSearch = () => {
    if (!search.trim()) return;
    const q = search.trim().toLowerCase();

    const matchedAssessments = allAssessments.filter(
      (a) =>
        a.organization_name?.toLowerCase().includes(q) ||
        a.system_product_name?.toLowerCase().includes(q) ||
        a.primary_url?.toLowerCase().includes(q)
    );

    const matchedRuns = allRuns.filter(
      (r) =>
        r.target_identifier?.toLowerCase().includes(q) ||
        r.analysis_scope?.toLowerCase().includes(q)
    );

    const matchedPressure = allPressure.filter(
      (p) =>
        p.website_label?.toLowerCase().includes(q) ||
        p.website_url?.toLowerCase().includes(q) ||
        p.snapshot_label?.toLowerCase().includes(q) ||
        p.platform?.toLowerCase().includes(q)
    );

    setResults({ matchedAssessments, matchedRuns, matchedPressure, query: search.trim() });
  };

  const handleExport = async () => {
    if (!results) return;
    setExporting(true);
    try {
      const user = await base44.auth.me();
      const res = await base44.functions.invoke("exportCompanyPDF", {
        query: results.query,
        assessmentIds: results.matchedAssessments.map((a) => a.id),
        runIds: results.matchedRuns.map((r) => r.id),
        pressureIds: results.matchedPressure.map((p) => p.id),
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
    ? results.matchedAssessments.length + results.matchedRuns.length + results.matchedPressure.length
    : 0;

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
              <p className="text-sm text-slate-500 dark:text-slate-400">Generate professional ASM PDF reports for any company or system</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setTab("export")}
              className={`text-sm px-4 py-2 rounded-lg font-semibold transition-colors ${tab === "export" ? "bg-indigo-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"}`}
            >
              <FileText className="w-4 h-4 inline mr-1.5" />Export
            </button>
            <button
              onClick={() => setTab("settings")}
              className={`text-sm px-4 py-2 rounded-lg font-semibold transition-colors ${tab === "settings" ? "bg-indigo-600 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"}`}
            >
              <Settings className="w-4 h-4 inline mr-1.5" />Settings
            </button>
          </div>
        </div>

        {/* EXPORT TAB */}
        {tab === "export" && (
          <>
            {/* Search */}
            <Card className="border-none shadow-lg dark:bg-slate-900/60 dark:border dark:border-slate-700/50">
              <CardHeader className="pb-3">
                <CardTitle className="text-base text-slate-800 dark:text-slate-200 flex items-center gap-2">
                  <Search className="w-4 h-4 text-indigo-500" /> Search Company or Website
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex gap-2">
                  <div className="relative flex-1" ref={dropdownRef}>
                    <Input
                      value={search}
                      onChange={(e) => { setSearch(e.target.value); setShowDropdown(true); }}
                      onFocus={() => setShowDropdown(true)}
                      onBlur={() => setTimeout(() => setShowDropdown(false), 150)}
                      onKeyDown={(e) => { if (e.key === "Enter") { handleSearch(); setShowDropdown(false); } if (e.key === "Escape") setShowDropdown(false); }}
                      placeholder="Select or type a company name, website, or system…"
                      className="dark:bg-slate-800 dark:border-slate-600 dark:text-slate-200 pr-8"
                    />
                    <ChevronDown
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none"
                    />
                    {showDropdown && filteredOptions.length > 0 && (
                      <div className="absolute z-50 mt-1 w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-xl shadow-xl max-h-64 overflow-y-auto">
                        {filteredOptions.map((name) => (
                          <button
                            key={name}
                            type="button"
                            onMouseDown={() => {
                              setSearch(name);
                              setShowDropdown(false);
                            }}
                            className="w-full text-left px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-900/40 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors first:rounded-t-xl last:rounded-b-xl"
                          >
                            {name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <Button onClick={handleSearch} disabled={!search.trim() || searching} className="bg-indigo-600 hover:bg-indigo-700 text-white px-5">
                    {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                    Search
                  </Button>
                </div>
                {!logoUrl && (
                  <p className="text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                    <Settings className="w-3.5 h-3.5" />
                    No ASM logo uploaded yet. Go to Settings to upload your logo for branded PDFs.
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Results */}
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

                    {/* Assessments */}
                    <ResultSection
                      icon={<Building2 className="w-4 h-4 text-indigo-500" />}
                      title="CAS Assessments"
                      count={results.matchedAssessments.length}
                      items={results.matchedAssessments.map((a) => ({
                        primary: a.organization_name,
                        secondary: `${a.system_product_name} · ${a.assessment_type} · ${a.status.replace("_", " ")}`,
                        meta: a.primary_url,
                      }))}
                    />

                    {/* ASM Runs */}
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

                    {/* Social Pressure */}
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

                    {totalFound === 0 && (
                      <div className="text-center py-6 text-slate-500 dark:text-slate-400 italic text-sm">
                        No records found matching "{results.query}". Try a different search term.
                      </div>
                    )}
                  </CardContent>
                </Card>

                {totalFound > 0 && (
                  <div className="space-y-3">
                    {/* Scorer Comments */}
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
                          placeholder="Add any official comments, observations, or notes to include in this report…"
                          rows={3}
                          className="dark:bg-slate-800 dark:border-slate-600 dark:text-slate-200 resize-none text-sm"
                        />
                      </CardContent>
                    </Card>

                    <div className="flex items-center justify-between bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-700/50 rounded-xl p-4">
                      <div>
                        <p className="font-semibold text-slate-800 dark:text-slate-200">Ready to Export</p>
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                          {totalFound} records across {[results.matchedAssessments.length > 0, results.matchedRuns.length > 0, results.matchedPressure.length > 0].filter(Boolean).length} data categories will be compiled into a professional PDF report.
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

        {/* SETTINGS TAB */}
        {tab === "settings" && (
          <Card className="border-none shadow-lg dark:bg-slate-900/60 dark:border dark:border-slate-700/50">
            <CardHeader>
              <CardTitle className="text-base text-slate-800 dark:text-slate-200 flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-indigo-500" /> ASM Logo for PDF Reports
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Upload your ASM logo to appear on the cover page, header, and footer of all exported PDF reports. Use a PNG or JPG with a transparent or white background for best results.
              </p>

              {logoUrl ? (
                <div className="space-y-3">
                  <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-4 flex items-center gap-4 bg-slate-50 dark:bg-slate-800/50">
                    <img src={logoUrl} alt="ASM Logo" className="h-16 w-auto object-contain rounded-lg" />
                    <div className="flex-1">
                      <p className="font-semibold text-slate-800 dark:text-slate-200 text-sm flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-emerald-500" /> Logo uploaded
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate max-w-xs">{logoUrl}</p>
                    </div>
                    <Button variant="ghost" size="icon" onClick={clearLogo} className="text-slate-400 hover:text-red-500">
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                  <Button
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingLogo}
                    className="dark:border-slate-600 dark:text-slate-300"
                  >
                    {uploadingLogo ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                    Replace Logo
                  </Button>
                </div>
              ) : (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-xl p-8 text-center cursor-pointer hover:border-indigo-400 dark:hover:border-indigo-500 transition-colors"
                >
                  {uploadingLogo ? (
                    <Loader2 className="w-8 h-8 mx-auto text-indigo-400 animate-spin mb-2" />
                  ) : (
                    <Upload className="w-8 h-8 mx-auto text-slate-400 mb-2" />
                  )}
                  <p className="font-semibold text-slate-700 dark:text-slate-300 text-sm">
                    {uploadingLogo ? "Uploading…" : "Click to upload ASM logo"}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">PNG, JPG, SVG · Recommended: 300×80px or similar</p>
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleLogoUpload}
              />
            </CardContent>
          </Card>
        )}
      </div>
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
              <CheckCircle className="w-3.5 h-3.5 text-emerald-500 mt-0.5 flex-shrink-0" />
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