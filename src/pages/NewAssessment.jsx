import React from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ClipboardList, Lock } from "lucide-react";
import IntakeForm from "../components/cas/IntakeForm";
import { canCreateAssessments, canCreateResearchIntake, isResearcherUser } from "@/lib/roles";
import { useAuth } from "@/lib/AuthContext";

export default function NewAssessment() {
  const { user, isLoadingAuth: loading, isObserver } = useAuth();
  const navigate = useNavigate();

  if (loading) return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
    </div>
  );

  const canCreate = canCreateAssessments(user?.role, user);
  const canResearchIntake = canCreateResearchIntake(user?.role, user);
  const isResearcher = isResearcherUser(user);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 p-6 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
            <ClipboardList className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">New Assessment</h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm">
              {isResearcher
                ? "Submit a Research intake form for admin review and approval."
                : "Complete all fields to initiate a C.A.S. certification assessment"}
            </p>
          </div>
        </div>

        {isResearcher && (
          <Card className="border-amber-200 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/20 shadow-sm">
            <CardContent className="py-4 px-5">
              <p className="text-amber-800 dark:text-amber-300 text-sm font-medium">
                <strong>Researcher Access:</strong> You may submit Research-type intake forms. Scoring, certification, and full assessment workflows require admin authorization. Your submission will be reviewed by a C.A.S. Authority.
              </p>
            </CardContent>
          </Card>
        )}

        {(!canResearchIntake) || isObserver ? (
          <Card className="border-none shadow-xl">
            <CardContent className="flex flex-col items-center justify-center py-20 text-center gap-3">
              <Lock className="w-10 h-10 text-slate-300 dark:text-slate-600" />
              <p className="font-semibold text-slate-700 dark:text-slate-300">
                {isObserver ? "Observer Mode" : "Restricted Access"}
              </p>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {isObserver
                  ? "Observers can browse the platform but cannot create assessments."
                  : "Only C.A.S. Accredited Assessors and Researchers can initiate assessments."}
              </p>
            </CardContent>
          </Card>
        ) : (
          <Card className="border-none shadow-xl">
            <CardHeader className="border-b border-slate-100 dark:border-slate-700 pb-5">
              <CardTitle className="text-slate-800 dark:text-slate-100">Assessment Intake Form</CardTitle>
              <CardDescription>
                {isResearcher
                  ? "Complete the Research intake form. Your submission will be reviewed by a C.A.S. Authority before proceeding."
                  : "All fields are required. Scoring functionality will be unlocked after this form is completed."}
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <IntakeForm
                onSuccess={(assessment) => navigate(`/assessment/${assessment.id}`)}
                restrictToResearch={isResearcher}
              />
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}