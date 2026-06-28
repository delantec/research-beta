import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import { Upload, FileText, CheckCircle, Loader2, FileDown, Trash2, ArrowLeft, BookOpen } from "lucide-react";

export default function PaperUploader() {
  const [user, setUser] = useState(null);
  const [assessments, setAssessments] = useState([]);
  const [selectedAssessmentId, setSelectedAssessmentId] = useState("");
  const [uploadedPapers, setUploadedPapers] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [title, setTitle] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [publicationType, setPublicationType] = useState("Research Paper");
  const [uploadedFile, setUploadedFile] = useState(null); // { url, name, type }
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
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
      // Show only uploaded (non-builder) papers — those with uploadedFileUrl set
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
      // Auto-fill title from filename if empty
      if (!title) {
        const nameWithoutExt = file.name.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " ");
        setTitle(nameWithoutExt);
      }
      toast({ title: "File uploaded", description: file.name });
    } catch (err) {
      toast({ title: "Upload failed", description: err.message, variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    if (!uploadedFile) {
      toast({ title: "Please upload a file first", variant: "destructive" });
      return;
    }
    if (!title.trim()) {
      toast({ title: "Paper title is required", variant: "destructive" });
      return;
    }
    if (!selectedAssessmentId) {
      toast({ title: "Please select an assessment to attach this paper to", variant: "destructive" });
      return;
    }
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
        // Store the uploaded PDF as the generatedPDF so export works directly
        generatedPDF: uploadedFile.url,
      });
      setSaved(true);
      setUploadedPapers(prev => [paper, ...prev]);
      toast({ title: "Paper attached!", description: `"${title}" linked to ${assessment?.organization_name || "assessment"}.` });
      // Reset form
      setUploadedFile(null);
      setTitle("");
      setSelectedAssessmentId("");
      setSaved(false);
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
      toast({ title: "Paper removed" });
    } catch (err) {
      toast({ title: "Delete failed", description: err.message, variant: "destructive" });
    }
  };

  const getAssessmentLabel = (id) => {
    const a = assessments.find(x => x.id === id);
    return a ? `${a.organization_name} — ${a.system_product_name}` : id;
  };

  const isImage = (type) => type?.startsWith("image/");
  const isPDF = (type) => type === "application/pdf";

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <Upload className="w-5 h-5 text-indigo-400" /> Upload Research Paper
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">Attach a paper you've already written to a C.A.S. assessment and export it.</p>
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

        {/* Drop Zone */}
        <div
          onClick={() => fileInputRef.current?.click()}
          className={`relative border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
            uploadedFile
              ? "border-emerald-600/50 bg-emerald-900/10"
              : "border-slate-700 hover:border-indigo-600/50 hover:bg-indigo-900/5"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            accept=".pdf,.doc,.docx"
            onChange={handleFileSelect}
          />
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

        {/* Metadata */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5 md:col-span-2">
            <Label className="text-xs font-semibold text-slate-400">Paper Title <span className="text-red-400">*</span></Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter paper title…"
              className="bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-slate-400">Author Name</Label>
            <Input
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="Full name"
              className="bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold text-slate-400">Publication Type</Label>
            <Select value={publicationType} onValueChange={setPublicationType}>
              <SelectTrigger className="bg-slate-800 border-slate-700 text-slate-200">
                <SelectValue />
              </SelectTrigger>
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
                  <SelectItem key={a.id} value={a.id}>
                    {a.organization_name} — {a.system_product_name}
                  </SelectItem>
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
                      {paper.linkedAssessmentId && (
                        <span>Linked: {getAssessmentLabel(paper.linkedAssessmentId)}</span>
                      )}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {paper.publicationType} · {paper.authorName}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {paper.generatedPDF && (
                    <a
                      href={paper.generatedPDF}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-indigo-900/40 border border-indigo-700/40 text-indigo-300 hover:bg-indigo-900/60 rounded-lg transition-colors"
                    >
                      <FileDown className="w-3.5 h-3.5" /> Export
                    </a>
                  )}
                  <button
                    onClick={() => handleDelete(paper.id)}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-900/20 transition-colors"
                    title="Remove paper"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {uploadedPapers.length === 0 && (
        <div className="text-center py-10 text-slate-500">
          <Upload className="w-8 h-8 mx-auto mb-2 opacity-30" />
          <p className="text-sm">No uploaded papers yet. Upload your first paper above.</p>
        </div>
      )}
    </div>
  );
}