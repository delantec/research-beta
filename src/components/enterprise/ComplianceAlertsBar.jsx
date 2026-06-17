import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Shield } from "lucide-react";

function tierFromCAS(cas) {
  if (cas == null) return null;
  if (cas <= 20) return "Platinum";
  if (cas <= 35) return "Gold";
  if (cas <= 55) return "Silver";
  if (cas <= 75) return "Certified";
  return "High Risk";
}

export default function ComplianceAlertsBar({ refreshKey }) {
  const [groups, setGroups] = useState({});

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const all = await base44.entities.Assessment.list("-created_date", 300);
      const grouped = {};
      for (const a of all) {
        const alerts = [];
        let result = null;
        try { result = a.enterprise_result ? JSON.parse(a.enterprise_result) : null; } catch { /* */ }
        const cas = result?.CAS_Score;
        const tier = result?.Tier || tierFromCAS(cas);

        if (tier === "High Risk") alerts.push({ level: "critical", text: `High Risk tier (CAS ${cas})` });
        if (cas != null && cas > 55 && tier !== "High Risk") alerts.push({ level: "warn", text: `Elevated CAS ${cas} — ${tier}` });
        if (a.status === "returned") alerts.push({ level: "warn", text: "Assessment returned by Authority" });
        if (a.status === "denied") alerts.push({ level: "critical", text: "Certification denied" });
        if (a.variance_override_status === "requested") alerts.push({ level: "warn", text: "Stability override requested" });
        if (a.violation_notes) alerts.push({ level: "warn", text: "Violation notes recorded" });

        if (alerts.length) {
          const org = a.organization_name || "Unknown Org";
          if (!grouped[org]) grouped[org] = [];
          grouped[org].push({ id: a.id, system: a.system_product_name, alerts });
        }
      }
      if (!cancelled) setGroups(grouped);
    };
    load();
    const i = setInterval(load, 60000);
    return () => { cancelled = true; clearInterval(i); };
  }, [refreshKey]);

  const orgNames = Object.keys(groups);

  return (
    <Card className="bg-slate-900/50 border-slate-800">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-slate-100">
          <AlertTriangle className="w-5 h-5 text-amber-400" /> Compliance Alerts
          <Badge className="ml-2 bg-amber-900/40 text-amber-300 border border-amber-700/40 text-[10px]">
            {orgNames.length} orgs
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {orgNames.length === 0 ? (
          <div className="flex items-center gap-2 p-4 bg-slate-950 border border-slate-800 rounded-lg text-sm text-slate-500">
            <Shield className="w-4 h-4 text-emerald-400" /> No active compliance alerts.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-72 overflow-auto">
            {orgNames.map((org) => (
              <div key={org} className="bg-slate-950 border border-slate-800 rounded-lg p-3">
                <p className="text-xs font-semibold text-slate-200 mb-2">{org}</p>
                <div className="space-y-1.5">
                  {groups[org].map((entry) =>
                    entry.alerts.map((a, idx) => (
                      <div key={`${entry.id}-${idx}`} className="flex items-start gap-2">
                        <span className={`mt-1 w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                          a.level === "critical" ? "bg-red-500" : "bg-amber-400"
                        }`} />
                        <div className="text-[11px] text-slate-400 leading-tight">
                          <span className="text-slate-300">{entry.system}</span> — {a.text}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}