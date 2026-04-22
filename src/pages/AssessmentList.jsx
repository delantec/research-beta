import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, PlusCircle, ArrowRight, ClipboardList, Trash2 } from "lucide-react";
import AssessmentStatusBadge from "../components/cas/AssessmentStatusBadge";
import { canCreateAssessments, canViewAllAssessments } from "@/lib/roles";
import { useToast } from "@/components/ui/use-toast";

export default function AssessmentList() {
  const [user, setUser] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [deleting, setDeleting] = useState(null);
  const { toast } = useToast();

  useEffect(() => {
    base44.auth.me().then(setUser).catch(console.error);
  }, []);

  const { data: assessments = [], isLoading, refetch } = useQuery({
    queryKey: ["assessments-list", user?.email, user?.role],
    queryFn: async () => {
      if (!user) return [];
      if (canViewAllAssessments(user.role)) {
        return base44.entities.Assessment.list("-created_date");
      }
      return base44.entities.Assessment.filter({ created_by: user.email }, "-created_date");
    },
    enabled: !!user,
  });

  const handleDelete = async (e, assessment) => {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm(`Delete assessment "${assessment.system_product_name}"? This cannot be undone.`)) return;
    
    setDeleting(assessment.id);
    try {
      await base44.entities.Assessment.delete(assessment.id);
      toast({ title: "Assessment deleted", description: "The assessment has been removed." });
      refetch();
    } catch (err) {
      toast({ title: "Delete failed", description: err.message, variant: "destructive" });
    } finally {
      setDeleting(null);
    }
  };

  const filtered = assessments.filter((a) => {
    const matchSearch =
      !search ||
      a.system_product_name?.toLowerCase().includes(search.toLowerCase()) ||
      a.organization_name?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || a.status === statusFilter;
    return matchSearch && matchStatus;
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 p-6 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Assessments</h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
              {canViewAllAssessments(user?.role) ? "All platform assessments" : "Your submitted assessments"}
            </p>
          </div>
          {canCreateAssessments(user?.role) && (
            <Link to="/new-assessment">
              <Button className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white shadow-lg">
                <PlusCircle className="w-4 h-4 mr-2" /> New Assessment
              </Button>
            </Link>
          )}
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input
              placeholder="Search by system name or organization..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="draft">Draft</SelectItem>
              <SelectItem value="intake_complete">Intake Complete</SelectItem>
              <SelectItem value="in_review">In Review</SelectItem>
              <SelectItem value="scoring">Scoring</SelectItem>
              <SelectItem value="pending_approval">Pending Approval</SelectItem>
              <SelectItem value="certified">Certified</SelectItem>
              <SelectItem value="denied">Denied</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Card className="border-none shadow-xl">
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex items-center justify-center py-16">
                <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
              </div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-16 text-slate-500 dark:text-slate-400">
                <ClipboardList className="w-12 h-12 mx-auto mb-3 text-slate-300 dark:text-slate-600" />
                <p className="font-medium">No assessments found</p>
                {canCreateAssessments(user?.role) && (
                  <p className="text-sm mt-1">Start a new assessment to begin the CAS certification process.</p>
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-700">
                {filtered.map((a) => (
                   <Link key={a.id} to={`/assessment/${a.id}`}>
                     <div className="flex items-center justify-between px-6 py-5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                       <div className="flex-1 min-w-0">
                         <div className="flex items-center gap-3 flex-wrap mb-1">
                           <p className="font-semibold text-slate-900 dark:text-slate-100">{a.system_product_name}</p>
                           <AssessmentStatusBadge status={a.status} />
                           <span className="text-xs text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-600 px-2 py-0.5 rounded-full">{a.assessment_type}</span>
                         </div>
                         <p className="text-sm text-slate-500 dark:text-slate-400">{a.organization_name} · {a.system_type}</p>
                         <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">Created {new Date(a.created_date).toLocaleDateString()}</p>
                       </div>
                       <div className="flex items-center gap-3">
                         {user?.role === "authority" && a.status !== "draft" && (
                           <Button
                             variant="ghost"
                             size="icon"
                             disabled={deleting === a.id}
                             onClick={(e) => handleDelete(e, a)}
                             className="hover:bg-red-50 dark:hover:bg-red-900/30 hover:text-red-600 text-slate-400"
                           >
                             <Trash2 className="w-4 h-4" />
                           </Button>
                         )}
                         <ArrowRight className="w-5 h-5 text-slate-400 dark:text-slate-500 flex-shrink-0" />
                       </div>
                     </div>
                   </Link>
                 ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}