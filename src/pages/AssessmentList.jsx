import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, PlusCircle, ClipboardList } from "lucide-react";
import AssessmentRow from "../components/cas/AssessmentRow";
import AssessmentCreatorGroup from "../components/cas/AssessmentCreatorGroup";
import { canCreateAssessments, canViewAllAssessments } from "@/lib/roles";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/lib/AuthContext";

export default function AssessmentList() {
  const { user, isObserver } = useAuth();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [deleting, setDeleting] = useState(null);
  const { toast } = useToast();

  const { data: assessments = [], isLoading, refetch } = useQuery({
    queryKey: ["assessments-list", user?.email, user?.role],
    queryFn: async () => {
      if (!user) return [];
      if (canViewAllAssessments(user.role, user)) {
        return base44.entities.Assessment.list("-created_date");
      }
      return base44.entities.Assessment.filter({ created_by: user.email }, "-created_date");
    },
    enabled: !!user,
  });

  const viewsAll = canViewAllAssessments(user?.role, user);
  const canDelete = viewsAll && !isObserver;

  // Admins need every user's details to label each group of assessments
  const { data: users = [] } = useQuery({
    queryKey: ["assessment-list-users"],
    queryFn: () => base44.entities.User.list(),
    enabled: !!user && viewsAll,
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

  // Group every assessment under the person who created it (admin view only)
  const groups = React.useMemo(() => {
    if (!viewsAll) return [];

    const byEmail = new Map(users.map((u) => [u.email, u]));
    const resolveName = (email, assessment) => {
      const u = byEmail.get(email);
      const first = u?.first_name || u?.data?.first_name;
      const last = u?.last_name || u?.data?.last_name;
      if (first && last) return `${first} ${last}`;
      return u?.full_name || assessment?.researcher_full_name || email || "Unknown user";
    };

    const map = new Map();
    filtered.forEach((a) => {
      const email = a.created_by || "unknown";
      if (!map.has(email)) {
        map.set(email, {
          email,
          name: resolveName(email, a),
          role: byEmail.get(email)?.role,
          assessments: [],
        });
      }
      map.get(email).assessments.push(a);
    });

    return [...map.values()].sort((a, b) => b.assessments.length - a.assessments.length);
  }, [filtered, users, viewsAll]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 p-6 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
             <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Assessments</h1>
             <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
               {viewsAll ? "All platform assessments, grouped by researcher" : "Your submitted assessments"}
             </p>
           </div>
          {canCreateAssessments(user?.role, user) && !isObserver && (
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

        {isLoading ? (
          <Card className="border-none shadow-xl">
            <CardContent className="flex items-center justify-center py-16">
              <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
            </CardContent>
          </Card>
        ) : filtered.length === 0 ? (
          <Card className="border-none shadow-xl">
            <CardContent className="text-center py-16 text-slate-500 dark:text-slate-400">
              <ClipboardList className="w-12 h-12 mx-auto mb-3 text-slate-300 dark:text-slate-600" />
              <p className="font-medium">No assessments found</p>
              {canCreateAssessments(user?.role, user) && (
                <p className="text-sm mt-1">Start a new assessment to begin the C.A.S. certification process.</p>
              )}
            </CardContent>
          </Card>
        ) : viewsAll ? (
          <div className="space-y-5">
            {groups.map((group) => (
              <AssessmentCreatorGroup
                key={group.email}
                group={group}
                canDelete={canDelete}
                deleting={deleting}
                onDelete={handleDelete}
              />
            ))}
          </div>
        ) : (
          <Card className="border-none shadow-xl">
            <CardContent className="p-0">
              <div className="divide-y divide-slate-100 dark:divide-slate-700">
                {filtered.map((a) => (
                  <AssessmentRow
                    key={a.id}
                    assessment={a}
                    canDelete={canDelete}
                    isDeleting={deleting === a.id}
                    onDelete={handleDelete}
                  />
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}