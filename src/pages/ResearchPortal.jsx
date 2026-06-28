import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/ui/use-toast";
import AssessmentSummaryPanel from "@/components/research/AssessmentSummaryPanel";
import PaperStatusBadge from "@/components/research/PaperStatusBadge";
import PaperCheckerPanel from "@/components/research/PaperCheckerPanel";
import PaperImageGenerator from "@/components/research/PaperImageGenerator";
import { Save, FileDown, Send, Loader2, BookOpen, Upload, ChevronDown, ChevronUp, Eye } from "lucide-react";

const SECTIONS = [
  { key: "abstract", label: "1. Abstract", required: true },
  { key: "introduction", label: "2. Introduction", required: true },
  { key: "literatureReview", label: "3. Literature Review", required: true },
  { key: "methods", label: "4. Methods", required: false, toggle: true },
  { key: "discussion", label: "5. Discussion", required: true },
  { key: "recommendations", label: "6. Recommendations", required: true },
  { key: "conclusion", label: "7. Conclusion", required: true },
  { key: "references", label: "8. References", required: true },
  { key: "appendix", label: "9. Appendix", required: false },
];

const EMPTY_FORM = {
  title: "", authorName: "", orcid: "", institution: "",
  publicationType: "Research Paper", keywords: "",
  abstract: "", introduction: "", literatureReview: "",
  methods: "", includeMethodsSection: true,
  discussion: "", recommendations: "", conclusion: "",
  references: "", appendix: "",
  status: "Draft",
};

export default function ResearchPortal() {
  const [user, setUser] = useState(null);
  const [assessments, setAssessments] = useState([]);
  const [selectedAssessmentId, setSelectedAssessmentId] = useState("");
  const [selectedAssessment, setSelectedAssessment] = useState(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [paperId, setPaperId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [expandedSections, setExpandedSections] = useState({ abstract: true });
  const [appendixFiles, setAppendixFiles] = useState([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [checkerPassed, setCheckerPassed] = useState(null);
  const fileInputRef = useRef(null);
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    base44.auth.me().then(async (u) => {
      setUser(u);
      const a = await base44.entities.Assessment.filter({ assessor_email: u.email });
      setAssessments(a);

      const params = new URLSearchParams(window.location.search);
      const aId = params.get("assessmentId");
      const pId = params.get("paperId");

      if (aId) {
        setSelectedAssessmentId(aId);
        const found = a.find((x) => x.id === aId);
        if (found) {
          setSelectedAssessment(found);
          setForm((f) => ({
            ...f,
            authorName: found.researcher_full_name || u.full_name || "",
            orcid: found.researcher_orcid || "",
            institution: found.researcher_school || "",
          }));
        }
      }

      if (pId) {
        const paper = await base44.entities.ResearchPaper.get(pId);
        if (paper) {
          setPaperId(pId);
          setSelectedAssessmentId(paper.linkedAssessmentId || "");
          const linkedA = a.find((x) => x.id === paper.linkedAssessmentId);
          if (linkedA) setSelectedAssessment(linkedA);
          setForm({
            title: paper.title || "",
            authorName: paper.authorName || "",
            orcid: paper.orcid || "",
            institution: paper.institution || "",
            publicationType: paper.publicationType || "Research Paper",
            keywords: paper.keywords || "",
            abstract: paper.abstract || "",
            introduction: paper.introduction || "",
            literatureReview: paper.literatureReview || "",
            methods: paper.methods || "",
            includeMethodsSection: paper.includeMethodsSection !== false,
            discussion: paper.discussion || "",
            recommendations: paper.recommendations || "",
            conclusion: paper.conclusion || "",
            references: paper.references || "",
            appendix: paper.appendix || "",
            status: paper.status || "Draft",
          });
          const urls = paper.appendixFileUrls ? JSON.parse(paper.appendixFileUrls) : [];
          setAppendixFiles(urls);
        }
      }
    });
  }, []);

  const handleAssessmentSelect = (id) => {
    setSelectedAssessmentId(id);
    const found = assessments.find((a) => a.id === id);
    setSelectedAssessment(found || null);
    if (found) {
      setForm((f) => ({
        ...f,
        authorName: f.authorName || found.researcher_full_name || "",
        orcid: f.orcid || found.researcher_orcid || "",
        institution: f.institution || found.researcher_school || "",
      }));
    }
  };

  const set = (field, val) => setForm((f) => ({ ...f, [field]: val }));

  const handleSave = async (status) => {
    if (!selectedAssessmentId) {
      toast({ title: "Select an assessment first", variant: "destructive" });
      return;
    }
    if (!form.title.trim()) {
      toast({ title: "Paper title is required", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const data = {
        ...form,
        linkedAssessmentId: selectedAssessmentId,
        createdBy: user.email,
        appendixFileUrls: JSON.stringify(appendixFiles),
        status: status || form.status,
      };
      if (paperId) {
        await base44.entities.ResearchPaper.update(paperId, data);
        toast({ title: "Paper saved" });
      } else {
        const created = await base44.entities.ResearchPaper.create(data);
        setPaperId(created.id);
        toast({ title: "Paper created and saved" });
      }
    } catch (err) {
      toast({ title: "Save failed", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleGenerate = async () => {
    const id = paperId;
    if (!id) {
      await handleSave("Draft");
      return;
    }
    setGenerating(true);
    try {
      const res = await base44.functions.invoke("generateResearchPaper", { researchPaperId: id });
      if (res.data?.pdfUrl) {
        setForm((f) => ({ ...f }));
        toast({ title: "PDF Generated!", description: "Your paper PDF is ready for download." });
        window.open(res.data.pdfUrl, "_blank");
      } else {
        throw new Error(res.data?.error || "Generation failed");
      }
    } catch (err) {
      toast({ title: "Generation failed", description: err.message, variant: "destructive" });
    } finally {
      setGenerating(false);
    }
  };

  const handlePublish = async () => {
    if (!paperId) {
      toast({ title: "Save your paper first", variant: "destructive" });
      return;
    }
    setPublishing(true);
    try {
      await base44.entities.ResearchPaper.update(paperId, { status: "Published", publicationDate: new Date().toISOString() });
      const pub = await base44.entities.Publication.create({
        title: form.title,
        author: form.authorName,
        publicationType: form.publicationType,
        assessmentId: selectedAssessmentId,
        researchPaperId: paperId,
        publicationStatus: "Published",
        publicationDate: new Date().toISOString(),
        versionNumber: form.versionNumber || 1,
        createdBy: user.email,
      });
      setForm((f) => ({ ...f, status: "Published" }));
      toast({ title: "Published!", description: "Your paper has been published and a publication record created." });
    } catch (err) {
      toast({ title: "Publish failed", description: err.message, variant: "destructive" });
    } finally {
      setPublishing(false);
    }
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;
    setUploadingFile(true);
    try {
      for (const file of files) {
        const uploaded = await base44.integrations.Core.UploadFile({ file });
        setAppendixFiles((prev) => [...prev, { url: uploaded.file_url, name: file.name, type: file.type }]);
      }
      toast({ title: "Files uploaded" });
    } catch (err) {
      toast({ title: "Upload failed", description: err.message, variant: "destructive" });
    } finally {
      setUploadingFile(false);
    }
  };

  const toggleSection = (key) => setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));

  const requiredComplete = ["abstract", "introduction", "literatureReview", "discussion", "recommendations", "conclusion", "references"]
    .every((k) => form[k]?.trim().length > 0) && form.title.trim() && selectedAssessmentId;

  return (
    <div className="flex flex-col lg:flex-row gap-6 p-6 max-w-7xl mx-auto min-h-screen">
      {/* Left: Paper Builder */}
      <div className="flex-1 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-indigo-400" /> Research Portal
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">Create scholarly papers from completed C.A.S. EDU assessments</p>
          </div>
          <div className="flex items-center gap-2">
            {paperId && <PaperStatusBadge status={form.status} />}
            <Button variant="outline" size="sm" onClick={() => navigate("/research-dashboard")}
              className="border-slate-700 text-slate-300 hover:bg-slate-800 text-xs">
              <Eye className="w-3 h-3 mr-1" /> Dashboard
            </Button>
          </div>
        </div>

        {/* Publication Type + Assessment Selector */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-300">Publication Type</Label>
              <Select value={form.publicationType} onValueChange={(v) => set("publicationType", v)}>
                <SelectTrigger className="bg-slate-800 border-slate-700 text-slate-200 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Research Paper">Research Paper</SelectItem>
                  <SelectItem value="Assessment Report">Assessment Report</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-300">Select Assessment <span className="text-red-400">*</span></Label>
              <Select value={selectedAssessmentId} onValueChange={handleAssessmentSelect}>
                <SelectTrigger className="bg-slate-800 border-slate-700 text-slate-200 text-sm">
                  <SelectValue placeholder="Choose your assessment..." />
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
        </div>

        {/* Paper Metadata */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-200">Paper Information</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5 md:col-span-2">
              <Label className="text-xs font-semibold text-slate-400">Paper Title <span className="text-red-400">*</span></Label>
              <Input value={form.title} onChange={(e) => set("title", e.target.value)}
                placeholder="Enter paper title..."
                className="bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-400">Author Name</Label>
              <Input value={form.authorName} onChange={(e) => set("authorName", e.target.value)}
                placeholder="Full legal name"
                className="bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-400">ORCID iD</Label>
              <Input value={form.orcid} onChange={(e) => set("orcid", e.target.value)}
                placeholder="0000-0000-0000-0000"
                className="bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-400">Institution</Label>
              <Input value={form.institution} onChange={(e) => set("institution", e.target.value)}
                placeholder="Your institution"
                className="bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-400">Keywords</Label>
              <Input value={form.keywords} onChange={(e) => set("keywords", e.target.value)}
                placeholder="attention, digital equity, CAS..."
                className="bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500" />
            </div>
          </div>
        </div>

        {/* Paper Sections */}
        {SECTIONS.map((section) => {
          const isToggle = section.toggle;
          const isEnabled = isToggle ? form.includeMethodsSection : true;
          const expanded = expandedSections[section.key];

          return (
            <div key={section.key} className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
              <button
                onClick={() => toggleSection(section.key)}
                className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-slate-800/40 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold text-slate-200">{section.label}</span>
                  {section.required && <span className="text-xs text-red-400">Required</span>}
                  {!section.required && !isToggle && <span className="text-xs text-slate-500">Optional</span>}
                </div>
                <div className="flex items-center gap-3">
                  {isToggle && (
                    <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                      <span className="text-xs text-slate-400">Include Methods</span>
                      <Switch
                        checked={form.includeMethodsSection}
                        onCheckedChange={(v) => set("includeMethodsSection", v)}
                      />
                    </div>
                  )}
                  {expanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                </div>
              </button>

              {expanded && (!isToggle || isEnabled) && (
                <div className="px-5 pb-5 border-t border-slate-800 pt-4">
                  {section.key === "appendix" ? (
                    <div className="space-y-3">
                      <Textarea
                        rows={4}
                        value={form.appendix}
                        onChange={(e) => set("appendix", e.target.value)}
                        placeholder="Appendix notes or descriptions..."
                        className="bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500 text-sm"
                      />
                      <div>
                        <p className="text-xs text-slate-400 mb-2">Attach files (images, tables, charts, PDFs, documents):</p>
                        <div className="flex items-center gap-3">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={uploadingFile}
                            className="border-slate-600 text-slate-300 hover:bg-slate-800 text-xs"
                          >
                            {uploadingFile ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <Upload className="w-3 h-3 mr-1" />}
                            Upload File
                          </Button>
                          <input ref={fileInputRef} type="file" multiple className="hidden"
                            accept=".jpg,.jpeg,.png,.gif,.pdf,.doc,.docx,.xls,.xlsx,.csv"
                            onChange={handleFileUpload} />
                        </div>
                        {appendixFiles.length > 0 && (
                          <div className="mt-3 space-y-1">
                            {appendixFiles.map((f, i) => (
                              <div key={i} className="flex items-center gap-2 text-xs text-slate-400">
                                <span className="text-indigo-400">📎</span>
                                <a href={f.url} target="_blank" rel="noreferrer" className="hover:text-indigo-300 hover:underline">{f.name}</a>
                                <button onClick={() => setAppendixFiles((prev) => prev.filter((_, idx) => idx !== i))}
                                  className="text-red-400 hover:text-red-300 ml-1">✕</button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <Textarea
                      rows={6}
                      value={form[section.key]}
                      onChange={(e) => set(section.key, e.target.value)}
                      placeholder={`Enter ${section.label.replace(/^\d+\.\s*/, "")}...`}
                      className="bg-slate-800 border-slate-700 text-slate-100 placeholder:text-slate-500 text-sm leading-relaxed"
                    />
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* Action Bar */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button
              onClick={() => handleSave()}
              disabled={saving}
              variant="outline"
              className="border-slate-600 text-slate-300 hover:bg-slate-800 gap-2"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save Draft
            </Button>
            <Button
              onClick={handleGenerate}
              disabled={generating || !paperId}
              className="bg-indigo-600 hover:bg-indigo-700 text-white gap-2"
            >
              {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
              Generate PDF
            </Button>
            <Button
              onClick={handlePublish}
              disabled={publishing || !requiredComplete || !paperId || checkerPassed === false}
              className="bg-emerald-700 hover:bg-emerald-600 text-white gap-2"
            >
              {publishing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              Publish
            </Button>
            {!requiredComplete && (
              <p className="text-xs text-slate-500 ml-2">Complete all required fields to publish.</p>
            )}
            {!paperId && (
              <p className="text-xs text-slate-500 ml-2">Save your paper before generating a PDF.</p>
            )}
            {checkerPassed === false && (
              <p className="text-xs text-red-400 ml-2">Fix APA errors before publishing.</p>
            )}
          </div>
        </div>
      </div>

      {/* Right: Sidebar Panels */}
      <div className="w-full lg:w-80 xl:w-96 space-y-4">
        <div className="sticky top-6 space-y-4">
          {selectedAssessment ? (
            <AssessmentSummaryPanel assessment={selectedAssessment} />
          ) : (
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 text-center">
              <BookOpen className="w-8 h-8 text-slate-600 mx-auto mb-2" />
              <p className="text-sm text-slate-400">Select an assessment to see its summary here.</p>
            </div>
          )}
          <PaperCheckerPanel
            paperId={paperId}
            onPassedChange={setCheckerPassed}
            onPaperFixed={(updates) => setForm((f) => ({ ...f, ...updates }))}
          />
          <PaperImageGenerator paperTitle={form.title} />
        </div>
      </div>
    </div>
  );
}