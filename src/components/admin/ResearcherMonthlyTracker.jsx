import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Users, TrendingUp, Plus, Loader2, Check } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

export default function ResearcherMonthlyTracker() {
  const [researchers, setResearchers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const { toast } = useToast();

  const loadData = async () => {
    setLoading(true);
    try {
      const now = new Date();
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

      const [usersRes, assessments] = await Promise.all([
        base44.functions.invoke("manageUsers", { action: "list" }),
        base44.entities.Assessment.list("-created_date", 500),
      ]);
      const users = usersRes?.data?.users || [];

      const researchersList = users
        .filter((u) => u.role === "researcher")
        .map((r) => {
          const monthlyAssessments = assessments.filter(
            (a) => a.created_by_id === r.id && a.created_date >= monthStart
          );
          const first = r.data?.first_name || r.first_name || "";
          const last = r.data?.last_name || r.last_name || "";
          const builtName = `${first} ${last}`.trim();
          const isEmailPrefix = r.full_name && !r.full_name.includes(" ") && r.email?.toLowerCase().startsWith(r.full_name.toLowerCase());
          return {
            id: r.id,
            email: r.email,
            full_name: builtName || (isEmailPrefix ? "" : r.full_name) || r.email,
            school: r.data?.school || r.school || "—",
            major: r.data?.major || r.major || "—",
            monthly_count: monthlyAssessments.length,
            total_count: assessments.filter((a) => a.created_by_id === r.id).length,
            limit: r.assessment_limit ?? 5,
          };
        })
        .sort((a, b) => b.monthly_count - a.monthly_count);

      setResearchers(researchersList);
    } catch (e) {
      console.error("Failed to load researcher data", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const increaseLimit = async (researcher) => {
    setUpdatingId(researcher.id);
    try {
      const newLimit = (researcher.limit || 5) + 5;
      await base44.functions.invoke("manageUsers", {
        action: "update",
        userId: researcher.id,
        updates: { assessment_limit: newLimit },
      });
      setResearchers((prev) =>
        prev.map((r) => (r.id === researcher.id ? { ...r, limit: newLimit } : r))
      );
      toast({ title: "Limit updated", description: `${researcher.full_name}'s limit increased to ${newLimit}` });
    } catch (e) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    } finally {
      setUpdatingId(null);
    }
  };

  const monthName = new Date().toLocaleString("en-US", { month: "long" });

  return (
    <Card className="border-none shadow-xl">
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <CardTitle className="text-slate-900 dark:text-slate-100 flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-indigo-500" />
          Researcher Activity — {monthName}
        </CardTitle>
        <Button variant="outline" size="sm" onClick={loadData} disabled={loading}>
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Refresh"}
        </Button>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
          </div>
        ) : researchers.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-slate-400">
            <Users className="w-10 h-10 mb-3 opacity-30" />
            <p className="text-sm font-medium">No researchers yet</p>
            <p className="text-xs mt-1">Invite researchers to start tracking activity</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-left">
                  <th className="py-3 px-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Researcher</th>
                  <th className="py-3 px-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">School</th>
                  <th className="py-3 px-3 text-xs font-semibold text-slate-500 uppercase tracking-wide text-center">
                    {monthName} Assessments
                  </th>
                  <th className="py-3 px-3 text-xs font-semibold text-slate-500 uppercase tracking-wide text-center">Total</th>
                  <th className="py-3 px-3 text-xs font-semibold text-slate-500 uppercase tracking-wide text-center">Limit</th>
                  <th className="py-3 px-3 text-xs font-semibold text-slate-500 uppercase tracking-wide text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {researchers.map((r) => (
                  <tr
                    key={r.id}
                    className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/30"
                  >
                    <td className="py-3 px-3">
                      <p className="font-medium text-slate-900 dark:text-slate-100">{r.full_name}</p>
                      <p className="text-xs text-slate-500">{r.email}</p>
                    </td>
                    <td className="py-3 px-3">
                      <p className="text-slate-700 dark:text-slate-300">{r.school}</p>
                      {r.major !== "—" && (
                        <p className="text-xs text-slate-500">{r.major}</p>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`inline-flex items-center justify-center w-8 h-8 rounded-full text-sm font-bold ${
                          r.monthly_count > 0
                            ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300"
                            : "bg-slate-100 text-slate-400 dark:bg-slate-800"
                        }`}
                      >
                        {r.monthly_count}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-center text-slate-600 dark:text-slate-400">{r.total_count}</td>
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`text-sm font-mono font-semibold ${
                          r.total_count >= r.limit
                            ? "text-red-600 dark:text-red-400"
                            : "text-slate-700 dark:text-slate-300"
                        }`}
                      >
                        {r.limit}
                      </span>
                      {r.total_count >= r.limit && (
                        <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400">
                          AT LIMIT
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => increaseLimit(r)}
                        disabled={updatingId === r.id}
                        className="gap-1 text-xs"
                      >
                        {updatingId === r.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Plus className="w-3 h-3" />
                        )}
                        +5
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}