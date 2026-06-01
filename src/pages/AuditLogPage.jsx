import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollText, ShieldCheck, Lock, Search, X } from "lucide-react";
import RoleBadge from "../components/cas/RoleBadge";
import { useAuth } from "@/lib/AuthContext";
import { capitalizeName } from "@/lib/platformId";

const ACTION_LABELS = {
  created_assessment: "Created Assessment",
  uploaded_evidence: "Uploaded Evidence",
  suspended_user: "Suspended User",
  reactivated_user: "Reactivated User",
  revoked_user: "Revoked User",
  changed_role_to_admin: "Changed Role → CAS Authority",
  changed_role_to_assessor: "Changed Role → Assessor",
  changed_role_to_participant: "Changed Role → Participant",
  changed_role_to_observer: "Changed Role → Observer",
};

const isDelanteOrAdmin = (user) =>
  user?.role === "admin" || user?.full_name?.toLowerCase() === "delante";

export default function AuditLogPage() {
  const { user, isLoadingAuth } = useAuth();

  const canView = isDelanteOrAdmin(user);
  const [query, setQuery] = useState("");

  const { data: logs = [] } = useQuery({
    queryKey: ["audit-logs"],
    queryFn: () => base44.entities.AuditLog.list("-timestamp", 500),
    enabled: canView,
  });

  // Fetch all users to build email → platform_id map
  const { data: allUsers = [] } = useQuery({
    queryKey: ["all-users-for-log"],
    queryFn: async () => {
      const res = await base44.functions.invoke("manageUsers", { action: "list" });
      return res.data.users || [];
    },
    enabled: canView,
  });

  // Build lookup: email → { platform_id, full_name }
  const userMap = {};
  for (const u of allUsers) {
    if (u.email) {
      userMap[u.email.toLowerCase()] = {
        platform_id: u.platform_id ||
          (u.email.toLowerCase().startsWith("delante@") && u.role === "admin" ? "A-1" : null),
        full_name: u.full_name,
      };
    }
  }

  const trimmed = query.trim().toLowerCase();
  const hasSearch = trimmed.length > 0;

  const filteredLogs = hasSearch
    ? logs.filter((log) => {
        const info = userMap[log.actor_email?.toLowerCase()];
        const platformId = (info?.platform_id || "").toLowerCase();
        const fullName = (info?.full_name || log.actor_email || "").toLowerCase();
        const action = (ACTION_LABELS[log.action] || log.action || "").toLowerCase();
        // entity_type can be company/platform name (e.g. TikTok, X)
        const entityType = (log.entity_type || "").toLowerCase();
        const entityId = (log.entity_id || "").toLowerCase();
        const details = (log.details || "").toLowerCase();
        const TZ = "America/New_York";
        const timestamp = log.timestamp ? new Date(log.timestamp).toLocaleString("en-US", { timeZone: TZ }).toLowerCase() : "";
        const dateOnly = log.timestamp ? new Date(log.timestamp).toLocaleDateString("en-US", { timeZone: TZ }).toLowerCase() : "";
        const timeOnly = log.timestamp ? new Date(log.timestamp).toLocaleTimeString("en-US", { timeZone: TZ }).toLowerCase() : "";

        return (
          platformId.includes(trimmed) ||
          fullName.includes(trimmed) ||
          action.includes(trimmed) ||
          entityType.includes(trimmed) ||
          entityId.includes(trimmed) ||
          details.includes(trimmed) ||
          timestamp.includes(trimmed) ||
          dateOnly.includes(trimmed) ||
          timeOnly.includes(trimmed)
        );
      })
    : [];

  if (isLoadingAuth) return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 p-6 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-gradient-to-br from-slate-700 to-slate-900 rounded-xl flex items-center justify-center shadow-lg">
            <ScrollText className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Assessor Action Log</h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm">Immutable record of all assessor actions on the platform</p>
          </div>
        </div>

        {!canView ? (
          <Card className="border-none shadow-xl">
            <CardContent className="flex flex-col items-center justify-center py-20 text-center gap-3">
              <Lock className="w-10 h-10 text-slate-300 dark:text-slate-600" />
              <p className="font-semibold text-slate-700 dark:text-slate-300">Restricted Access</p>
              <p className="text-sm text-slate-500 dark:text-slate-400">Only CAS Authority can view the full audit log.</p>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Search Bar */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                className="pl-9 pr-9 bg-white dark:bg-slate-800"
                placeholder="Search by ID#, username, date, time, or company (e.g. A-1, TikTok, 5/26/2026...)"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query && (
                <button
                  onClick={() => setQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Results hidden until search is entered */}
            {!hasSearch ? (
              <Card className="border-none shadow-xl">
                <CardContent className="flex flex-col items-center justify-center py-20 text-center gap-3">
                  <Search className="w-10 h-10 text-slate-300 dark:text-slate-600" />
                  <p className="font-semibold text-slate-600 dark:text-slate-300">Enter a search term to view logs</p>
                  <p className="text-xs text-slate-400 dark:text-slate-500 max-w-sm">
                    Search by ID# (e.g. A-1), username, date, time, or company/platform name (e.g. TikTok, X)
                  </p>
                </CardContent>
              </Card>
            ) : (
              <Card className="border-none shadow-xl">
                <CardContent className="p-0">
                  {filteredLogs.length === 0 ? (
                    <div className="text-center py-16 text-slate-500 dark:text-slate-400">
                      <ScrollText className="w-10 h-10 mx-auto mb-2 text-slate-300 dark:text-slate-600" />
                      <p>No results found for "<span className="font-semibold">{query}</span>"</p>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-700">
                      <div className="px-6 py-3 bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-500 dark:text-slate-400 font-medium">
                        {filteredLogs.length} result{filteredLogs.length !== 1 ? "s" : ""} found
                      </div>
                      {filteredLogs.map((log) => {
                        const actorInfo = userMap[log.actor_email?.toLowerCase()];
                        return (
                          <div key={log.id} className="flex items-start gap-4 px-6 py-4">
                            <div className="w-9 h-9 rounded-lg bg-indigo-100 dark:bg-indigo-900/40 flex items-center justify-center flex-shrink-0 mt-0.5">
                              <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap mb-0.5">
                                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                  {ACTION_LABELS[log.action] || log.action}
                                </p>
                                {log.actor_role && <RoleBadge role={log.actor_role} showIcon={false} />}
                              </div>
                              <div className="flex items-center gap-2 flex-wrap">
                                {actorInfo?.platform_id && (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-700 border border-indigo-200 dark:bg-indigo-900/40 dark:text-indigo-300 dark:border-indigo-700">
                                    {actorInfo.platform_id}
                                  </span>
                                )}
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  {actorInfo?.full_name ? capitalizeName(actorInfo.full_name) : log.actor_email}
                                </p>
                              </div>
                              {log.entity_type && (
                                <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">{log.entity_type} · {log.entity_id}</p>
                              )}
                            </div>
                            <p className="text-xs text-slate-400 dark:text-slate-500 flex-shrink-0 text-right">
                              {new Date(log.timestamp).toLocaleDateString("en-US", { timeZone: "America/New_York" })}<br />
                              <span className="text-slate-300 dark:text-slate-600">{new Date(log.timestamp).toLocaleTimeString("en-US", { timeZone: "America/New_York" })}</span>
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </div>
  );
}