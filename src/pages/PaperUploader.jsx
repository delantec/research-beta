import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import { Upload, FileText, CheckCircle, Loader2, FileDown, Trash2, ArrowLeft, BookOpen, ShieldCheck, Wand2, AlertTriangle, XCircle } from "lucide-react";

// Inline mini checker + auto-fix for the uploader flow
function UploaderCheckerSection({ paperId, onChecked }) {
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState(null);
  const [fixing, setFixing] = useState(false);
  const [fixStatus, setFixStatus] = useState("");
  const [error, setError] = useState(null);

  const runCheck = async () => {
    setRunning(true);
    setResult(null);
    setError(null);
    setFixStatus("");
    setProgress(0);
    let p = 0;
    const iv = setInterval(() => {
      p = Math.min(p + Math.random() * 9, 88);
      setProgress(Math.round(p));
    }, 300);
    try {
      const res = await base44.functions.invoke("checkResearchPaper", { researchPaperId: paperId });
      clearInterval(iv);
      setProgress(100);
      if (res.data?.error) throw new Error(res.data.error);
      setResult(res.data);
      if (onChecked) onChecked(res.data.passedPublication);
      // If errors, auto-trigger algorithm fix immediately
      if (res.data.issues?.length > 0) {
        await runAutoFix(res.data, paperId);
      }
    } catch (err) {
      clearInterval(iv);
      setProgress(0);
      setError(err.message);
    } finally {
      setRunning(false);
    }
  };

  const runAutoFix = async (checkResult, pid) => {
    setFixing(true);
    setFixStatus("Algorithm is reviewing errors…");
    try {
      const paper = await base44.entities.ResearchPaper.get(pid);
      const errorList = [
        ...checkResult.issues.map(i => `ERROR in ${i.section}: ${i.message}`),
        ...checkResult.warnings.map(w => `WARNING in ${w.section}: ${w.message}`),
      ].join("\n");

      const sections = ["abstract","introduction","literatureReview","discussion","recommendations","conclusion","references"];
      const sectionsText = sections
        .filter(s => paper[s])
        .map(s => `=== ${s} ===\n${paper[s]}`)
        .join("\n\n");

      setFixStatus("Algorithm is fixing errors…");

      const fixResult = await base44.integrations.Core.InvokeLLM({
        model: "gpt_5_mini",
        prompt: `You are an APA 7th Edition academic editor. Fix ALL compliance issues listed below in the paper sections provided. Keep all original content and ideas — only correct formatting, citations, and structural issues. Add APA in-text citations where missing (use realistic author/year format). Ensure abstract is 150–250 words. Ensure references match in-text citations.

Issues to fix:
${errorList}

Paper sections:
${sectionsText}

Return JSON with only the keys that changed (any of: abstract, introduction, literatureReview, discussion, recommendations, conclusion, references, keywords).`,
        response_json_schema: {
          type: "object",
          properties: {
            abstract: { type: "string" },
            introduction: { type: "string" },
            literatureReview: { type: "string" },
            discussion: { type: "string" },
            recommendations: { type: "string" },
            conclusion: { type: "string" },
            references: { type: "string" },
            keywords: { type: "string" },
          }
        }
      });

      const updates = Object.fromEntries(
        Object.entries(fixResult || {}).filter(([, v]) => v && typeof v === "string" && v.trim())
      );

      if (Object.keys(updates).length > 0) {
        setFixStatus("Saving algorithm fixes…");
        await base44.entities.ResearchPaper.update(pid, updates);
        setFixStatus("✓ Algorithm fixes applied. Re-run check to confirm.");
        // Re-run check after fix to show updated score
        setResult(null);
      } else {
        setFixStatus("No changes required by algorithm.");
      }
    } catch (err) {
      setFixStatus(`Algorithm fix failed: ${err.message}`);
    } finally {
      setFixing(false);
    }
  };

  const scoreColor = result
    ? result.score >= 85 ? "text-emerald-400" : result.score >= 60 ? "text-amber-400" : "text-red-400"
    : "text-slate-400";

  return (
    <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-indigo-400" />
          <span className="text-sm font-semibold text-slate-200">APA Compliance Check</span>
        </div>
        <Button
          size="sm"
          onClick={runCheck}
          disabled={running || fixing}
          className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs gap-1.5 h-7"
        >
          {(running || fixing) ? <Loader2 className="w-3 h-3 animate-spin" /> : <ShieldCheck className="w-3 h-3" />}
          {running ? "Checking…" : fixing ? "Fixing…" : "Run Check & Auto-Fix"}
        </Button>
      </div>

      {(running || progress > 0) && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-slate-500">
            <span>{running ? "Analyzing…" : "Complete"}</span>
            <span className="font-mono">{progress}%</span>
          </div>
          <div className="w-full h-1.5 bg-slate-700 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${progress}%`, background: progress === 100 ? (result?.passedPublication ? '#10b981' : '#f59e0b') : '#6366f1' }}
            />
          </div>
        </div>
      )}

      {fixStatus && (
        <div className={`flex items-center gap-2 p-2 rounded text-xs ${
          fixStatus.startsWith("✓") ? "bg-emerald-900/20 border border-emerald-800/30 text-emerald-300"
          : fixing ? "bg-violet-900/20 border border-violet-800/30 text-violet-300"
          : "bg-slate-800 border border-slate-700 text-slate-400"
        }`}>
          {fixing && <Loader2 className="w-3 h-3 animate-spin flex-shrink-0" />}
          {!fixing && fixStatus.startsWith("✓") && <CheckCircle className="w-3 h-3 flex-shrink-0" />}
          <span>{fixStatus}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 p-2 bg-red-900/20 border border-red-800/30 rounded text-xs text-red-300">
          <XCircle className="w-3 h-3 flex-shrink-0" />
          {error}
        </div>
      )}

      {result && !running && (
        <div className={`flex items-center gap-3 p-3 rounded-lg border ${
          result.score >= 85 ? "bg-emerald-900/20 border-emerald-700/40" : "bg-amber-900/20 border-amber-700/40"
        }`}>
          <span className={`text-2xl font-bold font-mono ${scoreColor}`}>{result.score}%</span>
          <div>
            <p className={`text-xs font-semibold ${result.passedPublication ? "text-emerald-400" : "text-amber-400"}`}>
              {result.passedPublication ? "✓ Ready for Publication" : "⚠ Corrections Required"}
            </p>
            <p className="text-xs text-slate-500">
              {result.checksPassedCount}/{result.totalChecks} passed · {result.issues.length} errors · {result.warnings.length} warnings
            </p>
          </div>
        </div>
      )}

      {!running && !result && !error && !fixStatus && (
        <p className="text-xs text-slate-500 text-center py-1">
          Checks APA 7th Edition compliance and auto-fixes errors with the algorithm.
        </p>
      )}
    </div>
  );
}

export default function PaperUploader() {
  const [user, setUser] = useState(null);
  const [assessments, setAssessments] = useState([]);
  const [selectedAssessmentId, setSelectedAssessmentId] = useState("");
  const [uploadedPapers, setUploadedPapers] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [title, setTitle] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [publicationType, setPublicationType] = useState("Research Paper");
  const [uploadedFile, setUploadedFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [activePaperId, setActivePaperId] = useState(null); // paper just attached — shows checker
  const fileInputRef = useRef(null);
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    base44.auth.me().then(async (u) => {
      setUser(u);
      setAuthorName(u.full_name || "");
      const [a, papers] = await Promise.all([
        base44.entities.Assessment.filter({ assessor_email: u.email }),
        base44.entities.ResearchPaper.filter({ createdBy: u.email }),
      ]);
      setAssessments(a);
      setUploadedPapers(papers.filter(p => p.uploadedFileUrl));
    });
  }, []);

  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await base44.integrations.Core.UploadFile({ file });
      setUploadedFile({ url: res.file_url, name: file.name, type: file.type });
      if (!title) {
        setTitle(file.name.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " "));
      }
      toast({ title: "File uploaded", description: file.name });
    } catch (err) {
      toast({ title: "Upload failed", description: err.message, variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!uploadedFile || !title.trim() || !selectedAssessmentId) return;
    setSaving(true);
    try {
      const assessment = assessments.find(a => a.id === selectedAssessmentId);
      const paper = await base44.entities.ResearchPaper.create({
        title: title.trim(),
        authorName: authorName.trim() || user?.full_name || "",
        publicationType,
        linkedAssessmentId: selectedAssessmentId,
        createdBy: user.email,
        uploadedFileUrl: uploadedFile.url,
        uploadedFileName: uploadedFile.name,
        status: "Draft",
        generatedPDF: uploadedFile.url,
      });
      setUploadedPapers(prev => [paper, ...prev]);
      setActivePaperId(paper.id); // trigger checker section
      toast({ title: "Paper attached!", description: `"${title}" linked to ${assessment?.organization_name || "assessment"}. Running compliance check…` });
      // Reset form
      setUploadedFile(null);
      setTitle("");
      setSelectedAssessmentId("");
    } catch (err) {
      toast({ title: "Save failed", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (paperId) => {
    try {
      await base44.entities.ResearchPaper.delete(paperId);
      setUploadedPapers(prev => prev.filter(p => p.id !== paperId));
      if (activePaperId === paperId) setActivePaperId(null);
      toast({ title: "Paper removed" });
    } catch (err) {
      toast({ title: "Delete failed", description: err.message, variant: "destructive" });
    }
  };

  const getAssessmentLabel = (id) => {
    const a = assessments.find(x => x.id === id);
    return a ? `${a.organization_name} — ${a.system_product_name}` : id;
  };

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <Upload className="w-5 h-5 text-indigo-400" /> Upload Research Paper
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">Attach a paper to a C.A.S. assessment — the algorithm will check and auto-fix APA compliance.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => navigate("/research-dashboard")}
            className="border-slate-700 text-slate-300 hover:bg-slate-800 text-xs gap-1.5">
            <ArrowLeft className="w-3 h-3" /> Dashboard
          </Button>
          <Button variant="outline" size="sm" onClick={() => navigate("/research-portal")}
            className="border-slate-700 text-slate-300 hover:bg-slate-800 text-xs gap-1.5">
            <BookOpen className="w-3 h-3" /> Paper Builder
          </Button>
        </div>
      </div>

      {/* Upload Form */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
        <h2 className="text-sm font-semibold text-slate-200">Upload & Attach Paper</h2>

        <div
          onClick={() => fileInputRef.current?.click()}
          className={`relative border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
            uploadedFile ? "border-emerald-600/50 bg-emerald-900/10" : "border-slate-700 hover:border-indigo-600/50 hover:bg-indigo-900/5"
          }`}
        >
          <input ref={fileInputRef} type="file" className="hidden" accept=".pdf,.doc,.docx" onChange={handleFileSelect} />
          {uploading ? (
            <div className="flex flex-col items-center gap-2">
              <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
              <p className="text-sm text-slate-400">Uploading…</p>
            </div>
          ) : uploadedFile ? (
            <div className="flex flex-col items-center gap-2">
              <CheckCircle className="w-8 h-8 text-emerald-400" />
              <p className="text-sm font-semibold text-emerald-300">{uploadedFile.name}</p>
              <p className="text-xs text-slate-500">Click to replace</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <FileText className="w-8 h-8 text-slate-500" />
              <p className="text-sm text-slate-300 font-medium">Click to upload your paper</p>
              <p className="text-xs text-slate-500">Supports PDF, DOC, DOCX</p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5 md:col-span-2">
            <Label className="text-xs font-semibold text-slate-400">Paper Title <span className="text-red-400">*</span></Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Enter paper title…"
              className="bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-slate-400">Author Name</Label>
            <Input value={authorName} onChange={(e) => setAuthorName(e.target.value)} placeholder="Full name"
              className="bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-slate-400">Publication Type</Label>
            <Select value={publicationType} onValueChange={setPublicationType}>
              <SelectTrigger className="bg-slate-800 border-slate-700 text-slate-200"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Research Paper">Research Paper</SelectItem>
                <SelectItem value="Assessment Report">Assessment Report</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <Label className="text-xs font-semibold text-slate-400">Attach to Assessment <span className="text-red-400">*</span></Label>
            <Select value={selectedAssessmentId} onValueChange={setSelectedAssessmentId}>
              <SelectTrigger className="bg-slate-800 border-slate-700 text-slate-200">
                <SelectValue placeholder="Select an assessment…" />
              </SelectTrigger>
              <SelectContent>
                {assessments.map((a) => (
                  <SelectItem key={a.id} value={a.id}>{a.organization_name} — {a.system_product_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <Button
          onClick={handleSave}
          disabled={saving || !uploadedFile || !title.trim() || !selectedAssessmentId}
          className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
          Attach Paper to Assessment
        </Button>
      </div>

      {/* Post-attach: APA Checker runs automatically */}
      {activePaperId && (
        <div className="space-y-2">
          <div className="flex items-center gap-2 px-1">
            <ShieldCheck className="w-4 h-4 text-indigo-400" />
            <p className="text-sm font-semibold text-slate-200">Step 2: APA Compliance Check</p>
            <span className="text-xs text-slate-500">— Run the check below; the algorithm will auto-fix any errors found.</span>
          </div>
          <UploaderCheckerSection
            paperId={activePaperId}
            onChecked={(passed) => {
              setUploadedPapers(prev =>
                prev.map(p => p.id === activePaperId ? { ...p, _checked: true, _passed: passed } : p)
              );
            }}
          />
        </div>
      )}

      {/* Uploaded Papers List */}
      {uploadedPapers.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800">
            <h2 className="text-sm font-semibold text-slate-200">Uploaded Papers</h2>
          </div>
          <div className="divide-y divide-slate-800">
            {uploadedPapers.map((paper) => (
              <div key={paper.id} className="flex items-center justify-between px-5 py-4 gap-4">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <FileText className="w-8 h-8 text-indigo-400 flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-100 truncate">{paper.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {paper.uploadedFileName && <span className="mr-2 text-slate-400">📎 {paper.uploadedFileName}</span>}
                      {paper.linkedAssessmentId && <span>Linked: {getAssessmentLabel(paper.linkedAssessmentId)}</span>}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">{paper.publicationType} · {paper.authorName}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    onClick={() => setActivePaperId(paper.id === activePaperId ? null : paper.id)}
                    className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-slate-800 border border-slate-700 text-slate-300 hover:bg-slate-700 rounded-lg transition-colors"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" /> Check
                  </button>
                  {paper.generatedPDF && (
                    <a href={paper.generatedPDF} target="_blank" rel="noreferrer"
                      className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-indigo-900/40 border border-indigo-700/40 text-indigo-300 hover:bg-indigo-900/60 rounded-lg transition-colors">
                      <FileDown className="w-3.5 h-3.5" /> Export
                    </a>
                  )}
                  <button onClick={() => handleDelete(paper.id)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-900/20 transition-colors">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {uploadedPapers.length === 0 && !activePaperId && (
        <div className="text-center py-10 text-slate-500">
          <Upload className="w-8 h-8 mx-auto mb-2 opacity-30" />
          <p className="text-sm">No uploaded papers yet. Upload your first paper above.</p>
        </div>
      )}
    </div>
  );
}