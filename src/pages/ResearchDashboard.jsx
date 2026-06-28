import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { BookOpen, FileText, Upload, Eye, Edit, Download, Trash2, Plus, Search, Filter, BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import PaperStatusBadge from "@/components/research/PaperStatusBadge";
import { useToast } from "@/components/ui/use-toast";

export default function ResearchDashboard() {
  const [user, setUser] = useState(null);
  const [assessments, setAssessments] = useState([]);
  const [papers, setPapers] = useState([]);
  const [publications, setPublications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pubSearch, setPubSearch] = useState("");
  const [pubStatusFilter, setPubStatusFilter] = useState("all");
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    base44.auth.me().then(async (u) => {
      setUser(u);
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

      {/* Section 3: Publication Manager */}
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