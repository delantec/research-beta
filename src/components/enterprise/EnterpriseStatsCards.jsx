import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent } from "@/components/ui/card";
import { Activity, ClipboardList, Sparkles, Users } from "lucide-react";

function Stat({ icon: Icon, label, value, color }) {
  return (
    <Card className="bg-slate-900/50 border-slate-800">
      <CardContent className="p-4 flex items-center gap-3">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${color}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <p className="text-[11px] text-slate-500 uppercase tracking-wide">{label}</p>
          <p className="text-2xl font-bold text-slate-100 tabular-nums">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}

export default function EnterpriseStatsCards({ refreshKey }) {
  const [stats, setStats] = useState({ active: 0, total: 0, newToday: 0, online: 0 });

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const all = await base44.entities.Assessment.list("-created_date", 500);
      const todayStr = new Date().toISOString().slice(0, 10);
      const active = all.filter((a) =>
        ["scoring", "in_review", "pending_approval", "intake_complete"].includes(a.status)
      ).length;
      const newToday = all.filter((a) => (a.created_date || "").slice(0, 10) === todayStr).length;

      let online = 0;
      try {
        const users = await base44.entities.User.list("-updated_date", 200);
        const cutoff = Date.now() - 15 * 60 * 1000;
        online = users.filter((u) => new Date(u.updated_date || 0).getTime() > cutoff).length;
      } catch { /* ignore */ }

      if (!cancelled) setStats({ active, total: all.length, newToday, online });
    };
    load();
    const i = setInterval(load, 10000);
    return () => { cancelled = true; clearInterval(i); };
  }, [refreshKey]);

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <Stat icon={Activity} label="Active Assessments" value={stats.active} color="bg-indigo-600/20 text-indigo-400" />
      <Stat icon={ClipboardList} label="Total Assessments" value={stats.total} color="bg-violet-600/20 text-violet-400" />
      <Stat icon={Sparkles} label="New Today" value={stats.newToday} color="bg-emerald-600/20 text-emerald-400" />
      <Stat icon={Users} label="Online Users" value={stats.online} color="bg-amber-600/20 text-amber-400" />
    </div>
  );
}