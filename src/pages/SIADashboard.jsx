import React, { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import NarrativePanel from "@/components/shared/NarrativePanel";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Users, Flag, ShieldAlert, Wrench, Activity, CheckCircle2,
  Clock, Search, RefreshCw, AlertTriangle, MinusCircle, TrendingUp
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, PieChart, Pie, Legend
} from "recharts";

const FLAG_COLORS = {
  aio: "#7c3aed",
  ddio: "#ea580c",
  rsio: "#e11d48",
  tre: "#0d9488",
};

function parseSafe(str) {
  if (!str) return null;
  try { return JSON.parse(str); } catch { return null; }
}

function SIAStatCard({ label, value, icon: Icon, color, sub }) {
  return (
    <Card className="border border-slate-200 dark:border-slate-700">
      <CardContent className="pt-4 pb-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">{label}</p>
            <p className={`text-3xl font-bold mt-1 ${color}`}>{value}</p>
            {sub && <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">{sub}</p>}
          </div>
          <Icon className={`w-8 h-8 opacity-20 ${color}`} />
        </div>
      </CardContent>
    </Card>
  );
}

function StatusBadge({ status }) {
  return status === "complete"
    ? <Badge className="bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 text-xs">Complete</Badge>
    : <Badge className="bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300 text-xs">In Progress</Badge>;
}

function ModeBadge({ mode }) {
  if (!mode) return null;
  return mode === "A_include"
    ? <Badge className="bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300 text-xs">Mode A</Badge>
    : <Badge className="bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300 text-xs">Mode B</Badge>;
}

function SIARow({ record, assessment }) {
  const aio = parseSafe(record.aio_findings);
  const ddio = parseSafe(record.ddio_flags) || [];
  const rsio = parseSafe(record.rsio_flags) || [];
  const tre = parseSafe(record.tre_fixes) || [];
  const aer = parseSafe(record.aer_entries) || [];

  const aioCount = aio?.triggers?.length || 0;
  const total = aioCount + ddio.length + rsio.length;

  return (
    <div className="p-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl space-y-3">
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <p className="font-semibold text-slate-800 dark:text-slate-100 text-sm truncate">
            {assessment?.organization_name || "Unknown Org"}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{assessment?.system_product_name}</p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <ModeBadge mode={record.mode} />
          <StatusBadge status={record.status} />
        </div>
      </div>

      <div className="flex gap-3 flex-wrap">
        <span className="flex items-center gap-1 text-xs text-violet-600 dark:text-violet-400 font-semibold">
          <Users className="w-3 h-3" /> AIO: {aioCount}
        </span>
        <span className="flex items-center gap-1 text-xs text-orange-600 dark:text-orange-400 font-semibold">
          <Flag className="w-3 h-3" /> DDIO: {ddio.length}
        </span>
        <span className="flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400 font-semibold">
          <ShieldAlert className="w-3 h-3" /> RSIO: {rsio.length}
        </span>
        <span className="flex items-center gap-1 text-xs text-teal-600 dark:text-teal-400 font-semibold">
          <Wrench className="w-3 h-3" /> TRE: {tre.length}
        </span>
        {record.mode === "B_exempt" && (
          <span className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400 font-semibold">
            <MinusCircle className="w-3 h-3" /> AER: {aer.length}
          </span>
        )}
      </div>

      {total > 0 && (
        <div className="flex gap-1.5 flex-wrap">
          {aio?.triggers?.map((t) => (
            <span key={t.id} className="text-xs px-2 py-0.5 bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 rounded-full font-mono">{t.id}</span>
          ))}
          {ddio.map((f) => (
            <span key={f.id} className="text-xs px-2 py-0.5 bg-orange-50 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300 rounded-full font-mono">{f.id}</span>
          ))}
          {rsio.map((f) => (
            <span key={f.id} className="text-xs px-2 py-0.5 bg-rose-50 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 rounded-full font-mono">{f.id}</span>
          ))}
        </div>
      )}

      <p className="text-xs text-slate-400 dark:text-slate-500 flex items-center gap-1">
        <Clock className="w-3 h-3" />
        {record.status === "complete" && record.completed_at
          ? `Finalized ${new Date(record.completed_at).toLocaleDateString()}`
          : `Updated ${new Date(record.updated_date).toLocaleDateString()}`}
        {" · "}{record.assessor_email}
      </p>
    </div>
  );
}

export default function SIADashboard() {
  const [records, setRecords] = useState([]);
  const [assessments, setAssessments] = useState({});
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState(null);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const recs = await base44.entities.SIARecord.list("-updated_date", 100);
    setRecords(recs);

    // Fetch assessments for all unique assessment_ids
    const ids = [...new Set(recs.map((r) => r.assessment_id).filter(Boolean))];
    const asmMap = {};
    await Promise.all(
      ids.map(async (id) => {
        try {
          const list = await base44.entities.Assessment.filter({ id });
          if (list[0]) asmMap[id] = list[0];
        } catch { /* skip */ }
      })
    );
    setAssessments(asmMap);
    setLastRefresh(new Date());
    setLoading(false);
  }, []);

  // Initial load + real-time subscription
  useEffect(() => {
    load();

    const unsub = base44.entities.SIARecord.subscribe((event) => {
      setLastRefresh(new Date());
      if (event.type === "create") {
        setRecords((prev) => [event.data, ...prev]);
      } else if (event.type === "update") {
        setRecords((prev) => prev.map((r) => r.id === event.id ? event.data : r));
      } else if (event.type === "delete") {
        setRecords((prev) => prev.filter((r) => r.id !== event.id));
      }
    });

    // Poll every 30 seconds to catch any missed updates
    const pollInterval = setInterval(load, 30000);

    return () => {
      unsub();
      clearInterval(pollInterval);
    };
  }, [load]);

  // ── Derived stats ──
  const totalAIO = records.reduce((s, r) => {
    const aio = parseSafe(r.aio_findings);
    return s + (aio?.triggers?.length || 0);
  }, 0);
  const totalDDIO = records.reduce((s, r) => s + ((parseSafe(r.ddio_flags) || []).length), 0);
  const totalRSIO = records.reduce((s, r) => s + ((parseSafe(r.rsio_flags) || []).length), 0);
  const totalTRE = records.reduce((s, r) => s + ((parseSafe(r.tre_fixes) || []).length), 0);
  const complete = records.filter((r) => r.status === "complete").length;
  const inProgress = records.filter((r) => r.status !== "complete").length;
  const modeA = records.filter((r) => r.mode === "A_include").length;
  const modeB = records.filter((r) => r.mode === "B_exempt").length;

  // ── Flag frequency per flag ID ──
  const flagFreq = {};
  records.forEach((r) => {
    const aio = parseSafe(r.aio_findings);
    (aio?.triggers || []).forEach((t) => { flagFreq[t.id] = (flagFreq[t.id] || 0) + 1; });
    (parseSafe(r.ddio_flags) || []).forEach((f) => { flagFreq[f.id] = (flagFreq[f.id] || 0) + 1; });
    (parseSafe(r.rsio_flags) || []).forEach((f) => { flagFreq[f.id] = (flagFreq[f.id] || 0) + 1; });
  });
  const barData = Object.entries(flagFreq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([id, count]) => ({
      id,
      count,
      fill: id.startsWith("AIO") ? FLAG_COLORS.aio : id.startsWith("DD") ? FLAG_COLORS.ddio : FLAG_COLORS.rsio,
    }));

  const pieData = [
    { name: "AIO", value: totalAIO, fill: FLAG_COLORS.aio },
    { name: "DDIO", value: totalDDIO, fill: FLAG_COLORS.ddio },
    { name: "RSIO", value: totalRSIO, fill: FLAG_COLORS.rsio },
    { name: "TRE", value: totalTRE, fill: FLAG_COLORS.tre },
  ].filter((d) => d.value > 0);

  // ── Filter ──
  const filtered = records.filter((r) => {
    if (!search) return true;
    const asm = assessments[r.assessment_id];
    const haystack = [
      asm?.organization_name, asm?.system_product_name, r.assessor_email, r.mode
    ].join(" ").toLowerCase();
    return haystack.includes(search.toLowerCase());
  });

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Activity className="w-6 h-6 text-indigo-600" /> SIA Real-Time Dashboard
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Live view of all Sociological Impact Assessment records
            {lastRefresh && (
              <span className="ml-2 text-xs text-slate-400">· Last refreshed {lastRefresh.toLocaleTimeString()}</span>
            )}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading} className="gap-2">
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {/* Narrative */}
      {records.length > 0 && (
        <NarrativePanel title="Understanding the SIA Real-Time Dashboard">
          <p>This dashboard shows all Sociological Impact Assessment (SIA) records across every active assessment. It updates in real time as assessors complete their SIA modules.</p>
          <p><strong>AIO Triggers (purple):</strong> Attention Impact Observations — these flag design patterns that disproportionately affect specific populations such as children, older adults, or users with low digital literacy. A high AIO count signals that the system's design creates structural attention or cognitive burden for vulnerable groups.</p>
          <p><strong>DDIO Flags (orange):</strong> Design Defect Impact Observations — these identify design decisions that actively exclude or disadvantage specific user groups, such as digital-only access, high bandwidth requirements, or excessive navigation complexity.</p>
          <p><strong>RSIO Flags (red):</strong> Rights & Safety Impact Observations — these flag systemic risks tied to penalty structures, surveillance-weighted design, or compounding failure pathways. These are the highest-severity structural risks in the CAS framework.</p>
          <p><strong>TRE Fixes (teal):</strong> Targeted Remediation Entries — proposed design changes submitted by the assessed organisation to mitigate identified flags. A higher TRE count relative to flags is a positive signal of responsiveness.</p>
          <p><strong>Mode A vs Mode B:</strong> Mode A means the SIA was fully completed. Mode B means the assessor determined the system was exempt from SIA under the Autonomous Exemption Register (AER) — review AER entries carefully before accepting.</p>
          <p>Use the bar chart to identify which specific flag IDs are appearing most frequently across all assessments — this reveals systemic design risks common across the assessed portfolio.</p>
        </NarrativePanel>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <SIAStatCard label="Total SIAs" value={records.length} icon={Activity} color="text-indigo-600" sub={`${complete} complete`} />
        <SIAStatCard label="In Progress" value={inProgress} icon={Clock} color="text-amber-600" />
        <SIAStatCard label="AIO Triggers" value={totalAIO} icon={Users} color="text-violet-600" />
        <SIAStatCard label="DDIO Flags" value={totalDDIO} icon={Flag} color="text-orange-600" />
        <SIAStatCard label="RSIO Flags" value={totalRSIO} icon={ShieldAlert} color="text-rose-600" />
        <SIAStatCard label="TRE Fixes" value={totalTRE} icon={Wrench} color="text-teal-600" />
      </div>

      {/* Charts row */}
      {(barData.length > 0 || pieData.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Bar — most frequent flags */}
          {barData.length > 0 && (
            <Card className="border border-slate-200 dark:border-slate-700">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-indigo-500" /> Most Frequent Flags (top 10)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={barData} layout="vertical" margin={{ left: 10, right: 20 }}>
                    <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
                    <YAxis type="category" dataKey="id" tick={{ fontSize: 10 }} width={70} />
                    <Tooltip formatter={(v) => [v, "Occurrences"]} />
                    <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                      {barData.map((entry, i) => (
                        <Cell key={i} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {/* Pie — flag type distribution */}
          {pieData.length > 0 && (
            <Card className="border border-slate-200 dark:border-slate-700">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500" /> Flag Type Distribution
                </CardTitle>
              </CardHeader>
              <CardContent className="flex items-center justify-center">
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, value }) => `${name}: ${value}`} labelLine={false}>
                      {pieData.map((entry, i) => (
                        <Cell key={i} fill={entry.fill} />
                      ))}
                    </Pie>
                    <Legend iconSize={10} />
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Mode split */}
      <div className="flex gap-3 flex-wrap">
        <div className="flex items-center gap-2 px-4 py-2 bg-violet-50 dark:bg-violet-900/20 border border-violet-200 dark:border-violet-700 rounded-xl text-sm">
          <CheckCircle2 className="w-4 h-4 text-violet-600" />
          <span className="font-semibold text-violet-700 dark:text-violet-300">{modeA}</span>
          <span className="text-violet-600 dark:text-violet-400">Mode A (SIA Included)</span>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl text-sm">
          <MinusCircle className="w-4 h-4 text-amber-600" />
          <span className="font-semibold text-amber-700 dark:text-amber-300">{modeB}</span>
          <span className="text-amber-600 dark:text-amber-400">Mode B (Exempted)</span>
        </div>
      </div>

      {/* Records list */}
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input
              placeholder="Search by org, system, assessor…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">{filtered.length} record{filtered.length !== 1 ? "s" : ""}</p>
        </div>

        {loading && records.length === 0 ? (
          <div className="flex items-center justify-center py-16 text-slate-400">
            <RefreshCw className="w-5 h-5 animate-spin mr-2" /> Loading SIA records…
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-slate-400 dark:text-slate-500">
            <Activity className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="font-medium">No SIA records found</p>
            <p className="text-sm mt-1">Records appear here in real time as assessors complete SIA modules.</p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((r) => (
              <SIARow key={r.id} record={r} assessment={assessments[r.assessment_id]} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}