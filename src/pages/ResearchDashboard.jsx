import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { BookOpen, FileText, Upload, Eye, Edit, Download, Trash2, Plus, Search, BarChart3, ChevronDown, ChevronUp, CheckCircle, Loader2, ShieldCheck, XCircle, FileDown, Clock, FlaskConical, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import PaperStatusBadge from "@/components/research/PaperStatusBadge";
import { useToast } from "@/components/ui/use-toast";

// ── Inline APA Checker (same logic as PaperUploader) ─────────────────────────
function UploaderCheckerSection({ paperId, onChecked }) {
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);
  const [fixing, setFixing] = useState(false);
  const [fixStatus, setFixStatus] = useState("");
  const [error, setError] = useState(null);

  const runCheck = async () => {
    setRunning(true); setResult(null); setError(null); setFixStatus(""); setProgress(0);
    let p = 0;
    const iv = setInterval(() => { p = Math.min(p + Math.random() * 9, 88); setProgress(Math.round(p)); }, 300);
    try {
      const res = await base44.functions.invoke("checkResearchPaper", { researchPaperId: paperId });
      clearInterval(iv); setProgress(100);
      if (res.data?.error) throw new Error(res.data.error);
      setResult(res.data);
      if (onChecked) onChecked(res.data.passedPublication);
      if (res.data.issues?.length > 0) await runAutoFix(res.data, paperId);
    } catch (err) { clearInterval(iv); setProgress(0); setError(err.message); }
    finally { setRunning(false); }
  };

  const runAutoFix = async (checkResult, pid) => {
    setFixing(true); setFixStatus("Algorithm is reviewing errors…");
    try {
      const paper = await base44.entities.ResearchPaper.get(pid);
      const errorList = [...checkResult.issues.map(i => `ERROR in ${i.section}: ${i.message}`), ...checkResult.warnings.map(w => `WARNING in ${w.section}: ${w.message}`)].join("\n");
      const sections = ["abstract","introduction","literatureReview","discussion","recommendations","conclusion","references"];
      const sectionsText = sections.filter(s => paper[s]).map(s => `=== ${s} ===\n${paper[s]}`).join("\n\n");
      setFixStatus("Algorithm is fixing errors…");
      const fixResult = await base44.integrations.Core.InvokeLLM({
        model: "gpt_5_mini",
        prompt: `You are an APA 7th Edition academic editor. Fix ALL compliance issues in the paper sections. Keep all original content — only correct formatting/citations/structure. Return JSON with only the keys that changed.\n\nIssues:\n${errorList}\n\nSections:\n${sectionsText}`,
        response_json_schema: { type: "object", properties: { abstract: { type: "string" }, introduction: { type: "string" }, literatureReview: { type: "string" }, discussion: { type: "string" }, recommendations: { type: "string" }, conclusion: { type: "string" }, references: { type: "string" }, keywords: { type: "string" } } }
      });
      const updates = Object.fromEntries(Object.entries(fixResult || {}).filter(([, v]) => v && typeof v === "string" && v.trim()));
      if (Object.keys(updates).length > 0) { setFixStatus("Saving algorithm fixes…"); await base44.entities.ResearchPaper.update(pid, updates); setFixStatus("✓ Algorithm fixes applied. Re-run check to confirm."); setResult(null); }
      else setFixStatus("No changes required.");
    } catch (err) { setFixStatus(`Fix failed: ${err.message}`); }
    finally { setFixing(false); }
  };

  const scoreColor = result ? (result.score >= 85 ? "text-emerald-400" : result.score >= 60 ? "text-amber-400" : "text-red-400") : "text-slate-400";
  return (
    <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-indigo-400" /><span className="text-sm font-semibold text-slate-200">APA Compliance Check</span></div>
        <Button size="sm" onClick={runCheck} disabled={running || fixing} className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs gap-1.5 h-7">
          {(running || fixing) ? <Loader2 className="w-3 h-3 animate-spin" /> : <ShieldCheck className="w-3 h-3" />}
          {running ? "Checking…" : fixing ? "Fixing…" : "Run Check & Auto-Fix"}
        </Button>
      </div>
      {(running || progress > 0) && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-slate-500"><span>{running ? "Analyzing…" : "Complete"}</span><span className="font-mono">{progress}%</span></div>
          <div className="w-full h-1.5 bg-slate-700 rounded-full overflow-hidden"><div className="h-full rounded-full transition-all duration-300" style={{ width: `${progress}%`, background: progress === 100 ? (result?.passedPublication ? '#10b981' : '#f59e0b') : '#6366f1' }} /></div>
        </div>
      )}
      {fixStatus && <div className={`flex items-center gap-2 p-2 rounded text-xs ${fixStatus.startsWith("✓") ? "bg-emerald-900/20 border border-emerald-800/30 text-emerald-300" : fixing ? "bg-violet-900/20 border border-violet-800/30 text-violet-300" : "bg-slate-800 border border-slate-700 text-slate-400"}`}>{fixing && <Loader2 className="w-3 h-3 animate-spin flex-shrink-0" />}{!fixing && fixStatus.startsWith("✓") && <CheckCircle className="w-3 h-3 flex-shrink-0" />}<span>{fixStatus}</span></div>}
      {error && <div className="flex items-center gap-2 p-2 bg-red-900/20 border border-red-800/30 rounded text-xs text-red-300"><XCircle className="w-3 h-3 flex-shrink-0" />{error}</div>}
      {result && !running && (
        <div className={`flex items-center gap-3 p-3 rounded-lg border ${result.score >= 85 ? "bg-emerald-900/20 border-emerald-700/40" : "bg-amber-900/20 border-amber-700/40"}`}>
          <span className={`text-2xl font-bold font-mono ${scoreColor}`}>{result.score}%</span>
          <div><p className={`text-xs font-semibold ${result.passedPublication ? "text-emerald-400" : "text-amber-400"}`}>{result.passedPublication ? "✓ Ready for Publication" : "⚠ Corrections Required"}</p><p className="text-xs text-slate-500">{result.checksPassedCount}/{result.totalChecks} passed · {result.issues.length} errors · {result.warnings.length} warnings</p></div>
        </div>
      )}
    </div>
  );
}

export default function ResearchDashboard() {
  const [user, setUser] = useState(null);
  const [assessments, setAssessments] = useState([]);
  const [papers, setPapers] = useState([]);
  const [publications, setPublications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pubSearch, setPubSearch] = useState("");
  const [pubStatusFilter, setPubStatusFilter] = useState("all");
  // Upload paper state
  const [showUploader, setShowUploader] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadAuthor, setUploadAuthor] = useState("");
  const [uploadType, setUploadType] = useState("Research Paper");
  const [uploadAssessmentId, setUploadAssessmentId] = useState("");
  const [saving, setSaving] = useState(false);
  const [activePaperId, setActivePaperId] = useState(null);
  const fileInputRef = useRef(null);
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    base44.auth.me().then(async (u) => {
      setUser(u);
      setUploadAuthor(u.full_name || "");
      const [a, p, pub] = await Promise.all([
        base44.entities.Assessment.filter({ assessor_email: u.email }),
        base44.entities.ResearchPaper.filter({ createdBy: u.email }),
        base44.entities.Publication.filter({ createdBy: u.email }),
      ]);
      setAssessments(a);
      setPapers(p);
      setPublications(pub);
      setLoading(false);
    });
  }, []);

  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await base44.integrations.Core.UploadFile({ file });
      setUploadedFile({ url: res.file_url, name: file.name });
      if (!uploadTitle) setUploadTitle(file.name.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " "));
      toast({ title: "File uploaded", description: file.name });
    } catch (err) { toast({ title: "Upload failed", description: err.message, variant: "destructive" }); }
    finally { setUploading(false); }
  };

  const handleUploadSave = async () => {
    if (!uploadedFile || !uploadTitle.trim() || !uploadAssessmentId) return;
    setSaving(true);
    try {
      const paper = await base44.entities.ResearchPaper.create({
        title: uploadTitle.trim(), authorName: uploadAuthor.trim() || user?.full_name || "",
        publicationType: uploadType, linkedAssessmentId: uploadAssessmentId,
        createdBy: user.email, uploadedFileUrl: uploadedFile.url, uploadedFileName: uploadedFile.name,
        status: "Draft", generatedPDF: uploadedFile.url,
      });
      setPapers(prev => [paper, ...prev]);
      setActivePaperId(paper.id);
      toast({ title: "Paper attached!", description: `"${uploadTitle}" linked to assessment. Running compliance check…` });
      setUploadedFile(null); setUploadTitle(""); setUploadAssessmentId("");
    } catch (err) { toast({ title: "Save failed", description: err.message, variant: "destructive" }); }
    finally { setSaving(false); }
  };

  const handleDeletePublication = async (pub) => {
    if (!confirm(`Delete "${pub.title}"?`)) return;
    await base44.entities.Publication.delete(pub.id);
    setPublications((prev) => prev.filter((p) => p.id !== pub.id));
    toast({ title: "Publication deleted" });
  };

  const getPaperTitle = (id) => papers.find((p) => p.id === id)?.title || "—";
  const getAssessmentLabel = (id) => {
    const a = assessments.find((a) => a.id === id);
    return a ? `${a.organization_name} — ${a.system_product_name}` : "—";
  };

  const filteredPubs = publications.filter((p) => {
    const matchSearch = !pubSearch || p.title?.toLowerCase().includes(pubSearch.toLowerCase());
    const matchStatus = pubStatusFilter === "all" || p.publicationStatus === pubStatusFilter;
    return matchSearch && matchStatus;
  });

  const draftCount = publications.filter((p) => p.publicationStatus === "Draft").length;
  const publishedCount = publications.filter((p) => p.publicationStatus === "Published").length;

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="p-6 space-y-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-100 flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-indigo-400" /> Research Dashboard
          </h1>
          <p className="text-sm text-slate-400 mt-1">Your personal academic workspace — C.A.S. EDU Research Engine</p>
        </div>
        <Button onClick={() => navigate("/research-portal")} className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2">
          <Plus className="w-4 h-4" /> New Research Paper
        </Button>
      </div>

      {/* Academic Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[
          { label: "Total Assessments", value: assessments.length, color: "text-indigo-400" },
          { label: "Total Papers", value: papers.length, color: "text-violet-400" },
          { label: "Total Publications", value: publications.length, color: "text-emerald-400" },
          { label: "Drafts", value: draftCount, color: "text-amber-400" },
          { label: "Published", value: publishedCount, color: "text-teal-400" },
        ].map((m) => (
          <div key={m.label} className="bg-slate-900 border border-slate-800 rounded-xl p-4 text-center">
            <p className={`text-3xl font-bold ${m.color}`}>{m.value}</p>
            <p className="text-xs text-slate-400 mt-1">{m.label}</p>
          </div>
        ))}
      </div>

      {/* Section: Research — Pending Admin Approval */}
      {(() => {
        const pending = assessments.filter((a) => a.status === "pending_approval");
        if (pending.length === 0) return null;
        return (
          <div>
            <h2 className="text-lg font-semibold text-slate-100 mb-3 flex items-center gap-2">
              <FlaskConical className="w-5 h-5 text-amber-400" /> Research — Pending Admin Approval
            </h2>
            <div className="space-y-3">
              {pending.map((a) => {
                const runBy = a.researcher_full_name || user?.full_name || a.assessor_email;
                const submittedAt = a.intake_completed_at || a.created_date;
                return (
                  <div key={a.id} className="bg-amber-900/10 border border-amber-700/50 rounded-xl p-4 flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="font-semibold text-slate-100 truncate">{a.system_product_name}</p>
                        <span className="text-xs px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-600/40">Awaiting Approval</span>
                      </div>
                      <p className="text-sm text-slate-400">{a.organization_name}</p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs text-slate-400">
                        <span className="flex items-center gap-1"><User className="w-3 h-3" /> Run by: <span className="text-slate-300 font-medium">{runBy}</span></span>
                        <span className="flex items-center gap-1"><FileText className="w-3 h-3" /> Entity: <span className="text-slate-300 font-medium">{a.system_product_name}</span></span>
                        {submittedAt && <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {new Date(submittedAt).toLocaleString()}</span>}
                      </div>
                    </div>
                    <Link to={`/assessment/${a.id}`} className="flex-shrink-0">
                      <Button size="sm" variant="ghost" className="h-8 px-2 text-xs text-indigo-400 hover:text-indigo-300">
                        <Eye className="w-3 h-3 mr-1" /> Open
                      </Button>
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Section 1: My Assessments */}
      <div>
        <h2 className="text-lg font-semibold text-slate-100 mb-3 flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-indigo-400" /> My Assessments
        </h2>
        {assessments.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-slate-400 text-sm">
            No assessments yet. <Link to="/new-assessment" className="text-indigo-400 hover:underline">Create your first assessment →</Link>
          </div>
        ) : (
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-800/50">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase">Assessment</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase">Type</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase">Date</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase">Status</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {assessments.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-100">{a.organization_name}</p>
                      <p className="text-xs text-slate-400">{a.system_product_name}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-300">{a.assessment_type}</td>
                    <td className="px-4 py-3 text-slate-400 text-xs">
                      {a.intake_completed_at ? new Date(a.intake_completed_at).toLocaleDateString() : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs px-2 py-0.5 rounded bg-slate-700 text-slate-300 capitalize">
                        {(a.status || "draft").replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Link to={`/assessment/${a.id}`}>
                          <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-slate-300 hover:text-white">
                            <Eye className="w-3 h-3 mr-1" /> Open
                          </Button>
                        </Link>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs text-indigo-400 hover:text-indigo-300"
                          onClick={() => navigate(`/research-portal?assessmentId=${a.id}`)}
                        >
                          <Plus className="w-3 h-3 mr-1" /> Create Paper
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Section 2: My Research Papers */}
      <div>
        <h2 className="text-lg font-semibold text-slate-100 mb-3 flex items-center gap-2">
          <FileText className="w-5 h-5 text-violet-400" /> My Research Papers
        </h2>
        {papers.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-slate-400 text-sm">
            No papers yet. <button onClick={() => navigate("/research-portal")} className="text-indigo-400 hover:underline">Start your first paper →</button>
          </div>
        ) : (
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-800/50">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase">Title</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase">Linked Assessment</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase">Created</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase">Status</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {papers.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-100">{p.title}</p>
                      <p className="text-xs text-slate-400">{p.publicationType}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-300 text-xs">{getAssessmentLabel(p.linkedAssessmentId)}</td>
                    <td className="px-4 py-3 text-slate-400 text-xs">
                      {p.created_date ? new Date(p.created_date).toLocaleDateString() : "—"}
                    </td>
                    <td className="px-4 py-3"><PaperStatusBadge status={p.status} /></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-slate-300 hover:text-white"
                          onClick={() => navigate(`/research-portal?paperId=${p.id}`)}>
                          <Edit className="w-3 h-3 mr-1" /> Edit
                        </Button>
                        {p.generatedPDF && (
                          <a href={p.generatedPDF} target="_blank" rel="noreferrer">
                            <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-emerald-400 hover:text-emerald-300">
                              <Download className="w-3 h-3 mr-1" /> PDF
                            </Button>
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Section 3: Upload Paper */}
      <div>
        <button
          onClick={() => setShowUploader(v => !v)}
          className="w-full flex items-center justify-between bg-slate-900 border border-slate-800 rounded-xl px-5 py-4 hover:bg-slate-800/50 transition-colors"
        >
          <div className="flex items-center gap-2">
            <Upload className="w-5 h-5 text-amber-400" />
            <span className="text-base font-semibold text-slate-100">Upload Existing Paper</span>
            <span className="text-xs text-slate-400 ml-1">— attach a PDF/DOC to an assessment</span>
          </div>
          {showUploader ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
        </button>

        {showUploader && (
          <div className="mt-2 bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-5">
            <div
              onClick={() => fileInputRef.current?.click()}
              className={`relative border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${uploadedFile ? "border-emerald-600/50 bg-emerald-900/10" : "border-slate-700 hover:border-indigo-600/50 hover:bg-indigo-900/5"}`}
            >
              <input ref={fileInputRef} type="file" className="hidden" accept=".pdf,.doc,.docx" onChange={handleFileSelect} />
              {uploading ? (
                <div className="flex flex-col items-center gap-2"><Loader2 className="w-8 h-8 text-indigo-400 animate-spin" /><p className="text-sm text-slate-400">Uploading…</p></div>
              ) : uploadedFile ? (
                <div className="flex flex-col items-center gap-2"><CheckCircle className="w-8 h-8 text-emerald-400" /><p className="text-sm font-semibold text-emerald-300">{uploadedFile.name}</p><p className="text-xs text-slate-500">Click to replace</p></div>
              ) : (
                <div className="flex flex-col items-center gap-2"><FileText className="w-8 h-8 text-slate-500" /><p className="text-sm text-slate-300 font-medium">Click to upload your paper</p><p className="text-xs text-slate-500">Supports PDF, DOC, DOCX</p></div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5 md:col-span-2">
                <Label className="text-xs font-semibold text-slate-400">Paper Title <span className="text-red-400">*</span></Label>
                <Input value={uploadTitle} onChange={e => setUploadTitle(e.target.value)} placeholder="Enter paper title…" className="bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-400">Author Name</Label>
                <Input value={uploadAuthor} onChange={e => setUploadAuthor(e.target.value)} placeholder="Full name" className="bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-400">Publication Type</Label>
                <Select value={uploadType} onValueChange={setUploadType}>
                  <SelectTrigger className="bg-slate-800 border-slate-700 text-slate-200"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="Research Paper">Research Paper</SelectItem><SelectItem value="Assessment Report">Assessment Report</SelectItem></SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <Label className="text-xs font-semibold text-slate-400">Attach to Assessment <span className="text-red-400">*</span></Label>
                <Select value={uploadAssessmentId} onValueChange={setUploadAssessmentId}>
                  <SelectTrigger className="bg-slate-800 border-slate-700 text-slate-200"><SelectValue placeholder="Select an assessment…" /></SelectTrigger>
                  <SelectContent>{assessments.map(a => <SelectItem key={a.id} value={a.id}>{a.organization_name} — {a.system_product_name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>

            <Button onClick={handleUploadSave} disabled={saving || !uploadedFile || !uploadTitle.trim() || !uploadAssessmentId} className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              Attach Paper to Assessment
            </Button>

            {activePaperId && (
              <div className="space-y-2">
                <div className="flex items-center gap-2 px-1"><ShieldCheck className="w-4 h-4 text-indigo-400" /><p className="text-sm font-semibold text-slate-200">Step 2: APA Compliance Check</p></div>
                <UploaderCheckerSection paperId={activePaperId} onChecked={(passed) => setPapers(prev => prev.map(p => p.id === activePaperId ? { ...p, _checked: true, _passed: passed } : p))} />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Section 4: Publication Manager */}
      <div>
        <h2 className="text-lg font-semibold text-slate-100 mb-3 flex items-center gap-2">
          <Upload className="w-5 h-5 text-emerald-400" /> Publication Manager
        </h2>
        <div className="flex gap-3 mb-3">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search publications..."
              value={pubSearch}
              onChange={(e) => setPubSearch(e.target.value)}
              className="pl-9 bg-slate-900 border-slate-700 text-slate-100 text-sm h-9"
            />
          </div>
          <Select value={pubStatusFilter} onValueChange={setPubStatusFilter}>
            <SelectTrigger className="w-44 bg-slate-900 border-slate-700 text-slate-300 h-9 text-sm">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="Draft">Draft</SelectItem>
              <SelectItem value="In Review">In Review</SelectItem>
              <SelectItem value="Ready for Publication">Ready for Publication</SelectItem>
              <SelectItem value="Published">Published</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {filteredPubs.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center text-slate-400 text-sm">
            No publications yet. Publish a research paper to create a publication record.
          </div>
        ) : (
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-800/50">
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase">Title</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase">Type</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase">Date</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase">Status</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {filteredPubs.map((pub) => (
                  <tr key={pub.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-100">{pub.title}</p>
                      <p className="text-xs text-slate-400">v{pub.versionNumber || 1}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-300 text-xs">{pub.publicationType}</td>
                    <td className="px-4 py-3 text-slate-400 text-xs">
                      {pub.publicationDate ? new Date(pub.publicationDate).toLocaleDateString() : "—"}
                    </td>
                    <td className="px-4 py-3"><PaperStatusBadge status={pub.publicationStatus} /></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        {pub.pdfFile && (
                          <a href={pub.pdfFile} target="_blank" rel="noreferrer">
                            <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-emerald-400 hover:text-emerald-300">
                              <Download className="w-3 h-3 mr-1" /> PDF
                            </Button>
                          </a>
                        )}
                        {pub.publicationStatus === "Draft" && (
                          <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-red-400 hover:text-red-300"
                            onClick={() => handleDeletePublication(pub)}>
                            <Trash2 className="w-3 h-3 mr-1" /> Delete
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}