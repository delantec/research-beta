import React from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import {
  ClipboardList, FileCheck2, Clock, Microscope,
  ArrowRight, ArrowLeft, User as UserIcon, Lock
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import AssessmentStatusBadge from "../components/cas/AssessmentStatusBadge";
import RoleBadge from "../components/cas/RoleBadge";
import { capitalizeName } from "@/lib/platformId";
import { isAdmin } from "@/lib/roles";
import { useAuth } from "@/lib/AuthContext";

export default function UserDashboardView() {
  const { id } = useParams();
  const { user: currentUser, isLoadingAuth } = useAuth();

  const { data: targetUser, isLoading: loadingUser } = useQuery({
    queryKey: ["user-dashboard-user", id],
    queryFn: async () => {
      const res = await base44.functions.invoke("manageUsers", { action: "list" });
      const users = res.data.users || [];
      return users.find((u) => u.id === id) || null;
    },
    enabled: !!id && !!currentUser && isAdmin(currentUser),
  });

  const { data: assessments = [], isLoading: loadingAssessments } = useQuery({
    queryKey: ["user-dashboard-assessments", targetUser?.email],
    queryFn: async () => {
      if (!targetUser?.email) return [];
      return base44.entities.Assessment.filter({ created_by: targetUser.email }, "-created_date");
    },
    enabled: !!targetUser?.email && isAdmin(currentUser),
  });

  if (isLoadingAuth || loadingUser) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAdmin(currentUser)) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] text-center px-6">
        <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-4">
          <Lock className="w-7 h-7 text-slate-400" />
        </div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Admin Access Required</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">Only administrators can view other users' dashboards.</p>
      </div>
    );
  }

  if (!targetUser) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] text-center px-6">
        <p className="text-slate-500 dark:text-slate-400">User not found.</p>
        <Link to="/user-management" className="mt-4">
          <Button variant="outline"><ArrowLeft className="w-4 h-4 mr-2" /> Back to Users</Button>
        </Link>
      </div>
    );
  }

  const stats = {
    total: assessments.length,
    pending: assessments.filter((a) => a.status === "pending_approval").length,
    in_progress: assessments.filter((a) => ["in_review", "scoring"].includes(a.status)).length,
    certified: assessments.filter((a) => ["certified", "research_approved"].includes(a.status)).length,
  };

  const displayName = capitalizeName(targetUser.full_name || targetUser.email);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 p-6 md:p-8">
      <div className="max-w-7xl mx-auto space-y-8">

        <Link to="/user-management" className="inline-flex items-center text-sm text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
          <ArrowLeft className="w-4 h-4 mr-1.5" /> Back to User Management
        </Link>

        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl flex items-center justify-center shadow-lg">
              <UserIcon className="w-7 h-7 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">{displayName}</h1>
                {targetUser.platform_id && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-700 border border-indigo-200 dark:bg-indigo-900/40 dark:text-indigo-300 dark:border-indigo-700">
                    {targetUser.platform_id}
                  </span>
                )}
                {targetUser.role && targetUser.role !== "user" && <RoleBadge role={targetUser.role} />}
              </div>
              <p className="text-slate-500 dark:text-slate-400 text-sm mt-0.5">{targetUser.email}</p>
            </div>
          </div>
        </div>

        {/* User info */}
        <Card className="border-none shadow-md">
          <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-5">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wide font-medium">Affiliation</p>
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 mt-0.5">{targetUser.affiliation || targetUser.researcher_institution || "—"}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wide font-medium">Status</p>
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 mt-0.5 capitalize">{targetUser.status || "active"}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 uppercase tracking-wide font-medium">Assessment Limit</p>
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200 mt-0.5">{stats.total} / {targetUser.assessment_limit ?? "∞"}</p>
            </div>
          </CardContent>
        </Card>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Total Assessments", value: stats.total, icon: ClipboardList, gradient: "from-indigo-500 to-purple-600" },
            { label: "Pending Approval", value: stats.pending, icon: Clock, gradient: "from-amber-500 to-orange-600" },
            { label: "In Progress", value: stats.in_progress, icon: Microscope, gradient: "from-blue-500 to-cyan-600" },
            { label: "Certified", value: stats.certified, icon: FileCheck2, gradient: "from-emerald-500 to-green-600" },
          ].map((s) => (
            <Card key={s.label} className="border-none shadow-lg overflow-hidden h-full">
              <CardContent className="p-0 h-full">
                <div className={`bg-gradient-to-br ${s.gradient} p-5 text-white h-full flex items-center justify-between`}>
                  <div>
                    <p className="text-xs font-medium opacity-80 mb-1">{s.label}</p>
                    <p className="text-3xl font-bold">{s.value}</p>
                  </div>
                  <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center flex-shrink-0">
                    <s.icon className="w-6 h-6" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Their Assessments */}
        <Card className="border-none shadow-xl">
          <CardHeader className="pb-4">
            <CardTitle className="text-slate-900 dark:text-slate-100">{displayName}'s Assessments</CardTitle>
          </CardHeader>
          <CardContent>
            {loadingAssessments ? (
              <div className="flex items-center justify-center py-12">
                <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
              </div>
            ) : assessments.length === 0 ? (
              <div className="text-center py-12 text-slate-500 dark:text-slate-400">
                <ClipboardList className="w-12 h-12 mx-auto mb-3 text-slate-300 dark:text-slate-600" />
                <p className="font-medium">No assessments yet</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-700">
                {assessments.map((a) => (
                  <Link key={a.id} to={`/assessment/${a.id}`}>
                    <div className="flex items-center justify-between py-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 px-2 rounded-lg transition-colors">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-slate-100">{a.system_product_name}</p>
                        <p className="text-sm text-slate-500 dark:text-slate-400">{a.organization_name} · {a.assessment_type}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <AssessmentStatusBadge status={a.status} />
                        <ArrowRight className="w-4 h-4 text-slate-400 dark:text-slate-500" />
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