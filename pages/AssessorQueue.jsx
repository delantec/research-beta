import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { RotateCcw, ArrowRight, CheckCircle2, Clock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import AssessmentStatusBadge from "@/components/cas/AssessmentStatusBadge";

export default function AssessorQueue() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    base44.auth.me().then(setUser).catch(console.error);
  }, []);

  const { data: returnedAssessments = [], isLoading } = useQuery({
    queryKey: ["assessor-queue-returned", user?.email],
    queryFn: () =>
      base44.entities.Assessment.filter(
        { assessor_email: user.email, status: "returned" },
        "-returned_at",
        50
      ),
    enabled: !!user?.email,
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/20 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 p-6 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
            <RotateCcw className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">My Assessor Queue</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Assessments returned to you for resubmission
            </p>
          </div>
        </div>

        {/* Summary */}
        <Card className="border-none shadow-md overflow-hidden">
          <CardContent className="p-0">
            <div className="bg-gradient-to-br from-indigo-500 to-purple-600 p-4 text-white flex items-center justify-between">
              <div>
                <p className="text-xs font-medium opacity-80 mb-1">Awaiting Your Resubmission</p>
                <p className="text-3xl font-bold">{returnedAssessments.length}</p>
              </div>
              <RotateCcw className="w-8 h-8 opacity-60" />
            </div>
          </CardContent>
        </Card>

        {/* List */}
        {isLoading ? (
          <div className="flex justify-center py-16">
            <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
          </div>
        ) : returnedAssessments.length === 0 ? (
          <div className="text-center py-16 text-slate-400 dark:text-slate-500">
            <CheckCircle2 className="w-12 h-12 mx-auto mb-3 text-emerald-400" />
            <p className="font-semibold text-slate-600 dark:text-slate-300">No pending actions</p>
            <p className="text-sm mt-1">No assessments have been returned to you.</p>
          </div>
        ) : (
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-indigo-500" />
              Returned — Action Required
            </h2>
            {returnedAssessments.map((a) => (
              <Card
                key={a.id}
                className="border border-indigo-200 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-900/10 shadow-sm hover:shadow-md transition-shadow"
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <RotateCcw className="w-4 h-4 text-indigo-500 flex-shrink-0" />
                        <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {a.system_product_name}
                        </p>
                        <AssessmentStatusBadge status={a.status} />
                      </div>
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        {a.organization_name} · {a.assessment_type}
                      </p>
                      {a.returned_reason && (
                        <div className="mt-2 p-2 bg-white dark:bg-slate-800 border border-indigo-200 dark:border-indigo-700 rounded-lg">
                          <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 mb-0.5">Authority Feedback:</p>
                          <p className="text-xs text-slate-600 dark:text-slate-400 italic">"{a.returned_reason}"</p>
                        </div>
                      )}
                      {a.returned_at && (
                        <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Returned {new Date(a.returned_at).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                    <Link to={`/assessment/${a.id}`} className="flex-shrink-0">
                      <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white gap-1">
                        Open <ArrowRight className="w-3.5 h-3.5" />
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}