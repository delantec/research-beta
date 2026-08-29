import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  ShieldCheck, Microscope, Building2, Eye,
  ClipboardList, FileCheck2, Clock, AlertCircle,
  ArrowRight, PlusCircle, RotateCcw, BadgeCheck, CalendarClock, BookOpen, Loader2,
  MessageSquare
} from "lucide-react";
import { capitalizeName } from "@/lib/platformId";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import RoleBadge from "../components/cas/RoleBadge";
import AssessmentStatusBadge from "../components/cas/AssessmentStatusBadge";
import ResearcherProfileSetup from "@/components/profile/ResearcherProfileSetup";
import ResearcherMonthlyTracker from "@/components/admin/ResearcherMonthlyTracker";
import { canCreateAssessments, canApprove, canViewAllAssessments, ROLE_LABELS, isResearcher, isAdmin } from "@/lib/roles";

export default function CasDashboard() {
  const [user, setUser] = useState(null);
  const [loginTime] = useState(() => new Date());
  const [now, setNow] = useState(new Date());
  const [generatingManual, setGeneratingManual] = useState(false);

  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(tick);
  }, []);

  useEffect(() => {
    base44.auth.me().then(setUser).catch(console.error);

    const handler = (e) => {
      setUser((u) => ({ ...u, full_name: e.detail.full_name }));
      base44.auth.me().then(setUser).catch(console.error);
    };
    window.addEventListener("userProfileUpdated", handler);
    return () => window.removeEventListener("userProfileUpdated", handler);
  }, []);

  const TZ = "America/New_York";
  const formatTime = (d) =>
    d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: TZ });
  const formatDate = (d) =>
    d.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric", timeZone: TZ });
  const formatLoginTime = (d) =>
    d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", timeZone: TZ });

  const { data: unreadMessages = 0 } = useQuery({
    queryKey: ["unread-messages", user?.email],
    queryFn: async () => {
      if (!user) return 0;
      const msgs = await base44.entities.Message.filter({ recipient_email: user.email, is_read: false });
      return msgs.length;
    },
    enabled: !!user,
    refetchInterval: 30000,
  });

  const { data: assessments = [] } = useQuery({
    queryKey: ["assessments", user?.id, user?.role],
    queryFn: async () => {
      if (!user) return [];
      if (canViewAllAssessments(user.role, user)) {
        return base44.entities.Assessment.list("-created_date");
      }
      return base44.entities.Assessment.filter({ created_by_id: user.id }, "-created_date");
    },
    enabled: !!user,
  });

  const stats = {
    total: assessments.length,
    pending: assessments.filter((a) => a.status === "pending_approval").length,
    certified: assessments.filter((a) => a.status === "certified").length,
    in_progress: assessments.filter((a) => ["in_review", "scoring"].includes(a.status)).length,
    returned: assessments.filter((a) => a.status === "returned" && a.assessor_email === user?.email).length,
  };

  const recent = assessments.slice(0, 5);

  const handleGenerateManual = async () => {
    setGeneratingManual(true);
    try {
      const response = await base44.functions.invoke('generateCASTrainingManual', {}, { responseType: 'arraybuffer' });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'C.A.S._Training_Manual.pdf';
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error generating manual:', error);
    } finally {
      setGeneratingManual(false);
    }
  };

  if (!user) return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 p-6 md:p-8">
      <div className="max-w-7xl mx-auto space-y-8">

        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100 mb-1">C.A.S. Research Beta v1.0</h1>
            <p className="text-lg font-semibold text-slate-700 dark:text-slate-200">
              Welcome, {capitalizeName(user.full_name?.split(" ")[0] || user.email)}
            </p>
          </div>
          <div className="flex gap-3">
            <Button
              onClick={handleGenerateManual}
              disabled={generatingManual}
              className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg"
            >
              {generatingManual ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <BookOpen className="w-4 h-4 mr-2" />
                  Training Manual
                </>
              )}
            </Button>
            {canCreateAssessments(user.role, user) && (
              <Link to="/new-assessment">
                <Button className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white shadow-lg">
                  <PlusCircle className="w-4 h-4 mr-2" />
                  New Assessment
                </Button>
              </Link>
            )}
          </div>
        </div>

        {/* Identity & Time Panel */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {(() => {
            const myId = user.platform_id ||
              (user.email?.toLowerCase().startsWith("delante@") ? "A-1" : null);
            return myId ? (
              <div className="flex items-center gap-3 bg-white dark:bg-slate-800 border border-indigo-200 dark:border-indigo-700 rounded-xl px-5 py-4 shadow-sm">
                <BadgeCheck className="w-5 h-5 text-indigo-500 flex-shrink-0" />
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium uppercase tracking-wide">My ID</p>
                  <p className="text-xl font-bold text-indigo-600 dark:text-indigo-300">{myId}</p>
                </div>
              </div>
            ) : null;
          })()}
          <div className="flex items-center gap-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-5 py-4 shadow-sm">
            <Clock className="w-5 h-5 text-slate-400 flex-shrink-0" />
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium uppercase tracking-wide">Time Logged In</p>
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{formatLoginTime(loginTime)}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-5 py-4 shadow-sm">
            <CalendarClock className="w-5 h-5 text-slate-400 flex-shrink-0" />
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium uppercase tracking-wide">Current Date & Time</p>
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{formatTime(now)}</p>
              <p className="text-xs text-slate-400 dark:text-slate-500">{formatDate(now)}</p>
            </div>
          </div>
        </div>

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

        {/* Researcher Profile Setup (researcher view) */}
        {isResearcher(user) && (
          <ResearcherProfileSetup user={user} onComplete={() => base44.auth.me().then(setUser)} />
        )}

        {/* Admin: Monthly Researcher Tracking */}
        {isAdmin(user) && <ResearcherMonthlyTracker />}

        {/* Alerts section */}
        <div className="space-y-3">
          {/* Unread messages alert */}
          {unreadMessages > 0 && (
            <Card className="border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-900/20 shadow-md">
              <CardContent className="flex items-center gap-4 p-5">
                <MessageSquare className="w-6 h-6 text-indigo-600 dark:text-indigo-400 flex-shrink-0" />
                <div className="flex-1">
                  <p className="font-semibold text-indigo-800 dark:text-indigo-300">
                    You have {unreadMessages} unread message{unreadMessages > 1 ? "s" : ""}
                  </p>
                  <p className="text-sm text-indigo-600 dark:text-indigo-400">
                    {isAdmin(user) ? "Researchers have sent you questions" : "You have a reply from the admin team"}
                  </p>
                </div>
                <Link to="/messaging">
                  <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white">
                    Open Messages <ArrowRight className="w-4 h-4 ml-1" />
                  </Button>
                </Link>
              </CardContent>
            </Card>
          )}

          {/* Authority alert: pending approvals */}
          {canApprove(user.role, user) && stats.pending > 0 && (
            <Card className="border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-900/20 shadow-md">
              <CardContent className="flex items-center gap-4 p-5">
                <AlertCircle className="w-6 h-6 text-amber-600 flex-shrink-0" />
                <div className="flex-1">
                  <p className="font-semibold text-amber-800 dark:text-amber-300">
                    {stats.pending} assessment{stats.pending > 1 ? "s" : ""} waiting in your Approval Queue
                  </p>
                  <p className="text-sm text-amber-600 dark:text-amber-400">Review and issue C.A.S. certification decisions</p>
                </div>
                <Link to="/approval-queue">
                  <Button size="sm" className="bg-amber-600 hover:bg-amber-700 text-white">
                    Go to Queue <ArrowRight className="w-4 h-4 ml-1" />
                  </Button>
                </Link>
              </CardContent>
            </Card>
          )}

          {/* Admin alert: returned assessments */}
          {canApprove(user.role, user) && stats.returned > 0 && (
            <Card className="border-indigo-200 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-900/20 shadow-md">
              <CardContent className="flex items-center gap-4 p-5">
                <RotateCcw className="w-6 h-6 text-indigo-600 dark:text-indigo-400 flex-shrink-0" />
                <div className="flex-1">
                  <p className="font-semibold text-indigo-800 dark:text-indigo-300">
                    {stats.returned} assessment{stats.returned > 1 ? "s" : ""} returned for resubmission
                  </p>
                  <p className="text-sm text-indigo-600 dark:text-indigo-400">Review returned assessments and resubmit</p>
                </div>
                <Link to="/assessor-queue">
                  <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white">
                    View Queue <ArrowRight className="w-4 h-4 ml-1" />
                  </Button>
                </Link>
              </CardContent>
            </Card>
          )}
        </div>

        {/* My Export Center shortcut (non-admin users) */}
        {!canViewAllAssessments(user.role, user) && assessments.filter(a => a.status === "certified" || a.status === "research_approved").length > 0 && (
          <Card className="border-indigo-200 dark:border-indigo-700 bg-indigo-50/50 dark:bg-indigo-900/10 shadow-md">
            <CardContent className="flex items-center gap-4 p-5">
              <FileCheck2 className="w-6 h-6 text-indigo-600 flex-shrink-0" />
              <div className="flex-1">
                <p className="font-semibold text-indigo-800 dark:text-indigo-300">
                  {assessments.filter(a => a.status === "certified" || a.status === "research_approved").length} report{assessments.filter(a => a.status === "certified" || a.status === "research_approved").length !== 1 ? "s" : ""} available for download
                </p>
                <p className="text-sm text-indigo-600 dark:text-indigo-400">View and download your completed assessment reports</p>
              </div>
              <Link to="/export">
                <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white">
                  My Reports <ArrowRight className="w-4 h-4 ml-1" />
                </Button>
              </Link>
            </CardContent>
          </Card>
        )}

        {/* Recent Assessments */}
        <Card className="border-none shadow-xl">
          <CardHeader className="flex flex-row items-center justify-between pb-4">
            <CardTitle className="text-slate-900 dark:text-slate-100">Recent Assessments</CardTitle>
            <Link to="/assessments">
              <Button variant="outline" size="sm" className="text-indigo-600 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800 hover:bg-indigo-50 dark:hover:bg-indigo-900/30">
                View All <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {recent.length === 0 ? (
              <div className="text-center py-12 text-slate-500 dark:text-slate-400">
                <ClipboardList className="w-12 h-12 mx-auto mb-3 text-slate-300 dark:text-slate-600" />
                <p className="font-medium">No assessments yet</p>
                {canCreateAssessments(user.role, user) && (
                  <p className="text-sm mt-1">Create your first assessment to get started.</p>
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-700">
                {recent.map((a) => (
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