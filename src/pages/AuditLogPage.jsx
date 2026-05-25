import React from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollText, ShieldCheck, Lock } from "lucide-react";
import RoleBadge from "../components/cas/RoleBadge";
import { useAuth } from "@/lib/AuthContext";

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

  const { data: logs = [] } = useQuery({
    queryKey: ["audit-logs"],
    queryFn: () => base44.entities.AuditLog.list("-timestamp", 100),
    enabled: canView,
  });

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
          <Card className="border-none shadow-xl">
            <CardContent className="p-0">
              {logs.length === 0 ? (
                <div className="text-center py-16 text-slate-500 dark:text-slate-400">
                  <ScrollText className="w-10 h-10 mx-auto mb-2 text-slate-300 dark:text-slate-600" />
                  <p>No actions logged yet</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-700">
                  {logs.map((log) => (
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
                        <p className="text-xs text-slate-500 dark:text-slate-400">By {log.actor_email}</p>
                        {log.entity_type && (
                          <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">{log.entity_type} · {log.entity_id}</p>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 dark:text-slate-500 flex-shrink-0">
                        {new Date(log.timestamp).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}