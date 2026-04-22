import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ClipboardList } from "lucide-react";
import IntakeForm from "../components/cas/IntakeForm";
import AccessDenied from "../components/cas/AccessDenied";
import { canCreateAssessments } from "@/lib/roles";

export default function NewAssessment() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    base44.auth.me()
      .then(setUser)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
    </div>
  );

  if (!canCreateAssessments(user?.role)) {
    return <AccessDenied message="Only CAS Accredited Assessors can create new assessments." />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 p-6 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
            <ClipboardList className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">New Assessment</h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm">Complete all fields to initiate a CAS certification assessment</p>
          </div>
        </div>

        <Card className="border-none shadow-xl">
          <CardHeader className="border-b border-slate-100 dark:border-slate-700 pb-5">
            <CardTitle className="text-slate-800 dark:text-slate-100">Assessment Intake Form</CardTitle>
            <CardDescription>
              All fields are required. Scoring functionality will be unlocked after this form is completed.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-6">
            <IntakeForm onSuccess={(assessment) => navigate(`/assessment/${assessment.id}`)} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}