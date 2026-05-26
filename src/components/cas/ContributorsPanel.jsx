import React from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { capitalizeName } from "@/lib/platformId";
import { Users } from "lucide-react";

const ACTION_LABELS = {
  created_assessment: "Created Assessment",
  uploaded_evidence: "Uploaded Evidence",
  submitted_scores: "Submitted Scores",
  submitted_aea: "Submitted AEA Scores",
  submitted_ais: "Submitted AIS Scores",
  submitted_spi: "Submitted SPI Scores",
  completed_sia: "Completed SIA",
  approved_assessment: "Approved Assessment",
  denied_assessment: "Denied Assessment",
  returned_assessment: "Returned Assessment",
  assigned_assessor: "Assigned Assessor",
  submitted_for_approval: "Submitted for Approval",
  generated_preliminary_report: "Generated Preliminary Report",
  generated_output_documents: "Generated Output Documents",
  ran_crawler: "Ran Website Crawler",
  ran_algorithm_scan: "Ran Algorithm Scan",
};

export default function ContributorsPanel({ assessmentId }) {
  // Fetch audit logs filtered to this assessment
  const { data: logs = [], isLoading } = useQuery({
    queryKey: ["audit-logs-assessment", assessmentId],
    queryFn: () => base44.entities.AuditLog.filter({ entity_id: assessmentId }, "-timestamp", 200),
    enabled: !!assessmentId,
  });

  if (isLoading) return (
    <div className="flex items-center gap-2 text-sm text-slate-400 py-4">
      <div className="w-4 h-4 border-2 border-indigo-300 border-t-indigo-600 rounded-full animate-spin" />
      Loading contributors...
    </div>
  );

  if (logs.length === 0) return (
    <div className="text-sm text-slate-400 italic py-2">No contributor activity logged yet.</div>
  );

  // Group by actor_email, collect unique actions
  const contributorMap = {};
  for (const log of logs) {
    const email = log.actor_email?.toLowerCase();
    if (!email) continue;
    if (!contributorMap[email]) {
      contributorMap[email] = {
        email,
        actor_role: log.actor_role,
        platform_id: log.actor_platform_id || null,
        actions: new Set(),
        latest: log.timestamp,
      };
    }
    const label = ACTION_LABELS[log.action] || log.action;
    contributorMap[email].actions.add(label);
    if (log.timestamp > contributorMap[email].latest) {
      contributorMap[email].latest = log.timestamp;
    }
    // Pick up platform_id if stored on the log
    if (log.actor_platform_id) contributorMap[email].platform_id = log.actor_platform_id;
  }

  const contributors = Object.values(contributorMap).sort((a, b) => b.latest.localeCompare(a.latest));

  return (
    <div className="space-y-3">
      {contributors.map((c) => (
        <div key={c.email} className="flex items-start gap-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-100 dark:border-slate-700">
          <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex-shrink-0 flex items-center justify-center">
            <span className="text-white text-xs font-bold">{c.email.charAt(0).toUpperCase()}</span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              {c.platform_id && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-700 border border-indigo-200 dark:bg-indigo-900/40 dark:text-indigo-300 dark:border-indigo-700">
                  {c.platform_id}
                </span>
              )}
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{c.email}</span>
              {c.actor_role && (
                <span className="text-xs text-slate-500 dark:text-slate-400 capitalize">({c.actor_role})</span>
              )}
            </div>
            <div className="flex flex-wrap gap-1 mt-1">
              {[...c.actions].map((action) => (
                <span key={action} className="px-2 py-0.5 rounded text-xs bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                  {action}
                </span>
              ))}
            </div>
          </div>
          <div className="text-xs text-slate-400 dark:text-slate-500 flex-shrink-0 text-right">
            {new Date(c.latest).toLocaleDateString()}
          </div>
        </div>
      ))}
    </div>
  );
}