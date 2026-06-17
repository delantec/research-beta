import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Activity } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { base44 } from "@/api/base44Client";

export default function EnterpriseLiveMonitor() {
  const [history, setHistory] = useState([]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const rows = await base44.entities.Assessment.filter(
        { is_enterprise: true },
        "-enterprise_scored_at",
        20
      );
      if (cancelled) return;
      const series = rows
        .filter((r) => r.enterprise_result)
        .map((r) => {
          let parsed = {};
          try { parsed = JSON.parse(r.enterprise_result); } catch (_) {}
          return {
            ts: r.enterprise_scored_at ? new Date(r.enterprise_scored_at).toLocaleTimeString() : "",
            CAS: parsed.CAS_Score ?? 0,
            ASM: parsed.ASM_Score ?? 0,
            SIA: parsed.SIA_Score ?? 0,
            label: r.system_product_name,
          };
        })
        .reverse();
      setHistory(series);
    };
    load();
    const id = setInterval(load, 60000);
    return () => { cancelled = true; clearInterval(id); };
  }, []);

  return (
    <Card className="bg-slate-900/50 border-slate-800">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-slate-100">
          <Activity className="w-5 h-5 text-emerald-400" /> Live Monitoring · Last 20 Runs
        </CardTitle>
      </CardHeader>
      <CardContent>
        {history.length === 0 ? (
          <p className="text-sm text-slate-500 py-12 text-center">
            No enterprise runs yet. Submit one to see live trends.
          </p>
        ) : (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={history}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="ts" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} domain={[0, 100]} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    border: "1px solid #334155",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Line type="monotone" dataKey="CAS" stroke="#818cf8" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="ASM" stroke="#34d399" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="SIA" stroke="#fbbf24" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
        <p className="text-[11px] text-slate-500 mt-2 text-right">Auto-refreshes every 60s.</p>
      </CardContent>
    </Card>
  );
}