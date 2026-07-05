import React from "react";
import { FlaskConical, GraduationCap, Mail, User } from "lucide-react";

export default function ResearchDisclaimerBanner({ assessment }) {
  if (assessment?.assessment_type !== "Research") return null;

  return (
    <div className="rounded-xl border border-amber-200 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/20 p-5 space-y-4">
      <div className="flex items-start gap-3">
        <FlaskConical className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-amber-800 dark:text-amber-300 text-sm">Research Assessment — Non-Commercial Use Only</p>
          <p className="text-amber-700 dark:text-amber-400 text-sm mt-1">
            This assessment is for research purposes only. The information shared is not for commercial use.
          </p>
        </div>
      </div>

      {/* Researcher info */}
      <div className="border-t border-amber-200 dark:border-amber-700 pt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
        {assessment.researcher_full_name && (
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-amber-500 flex-shrink-0" />
            <div>
              <p className="text-xs text-amber-600 dark:text-amber-400 font-semibold uppercase tracking-wide">Researcher</p>
              <p className="text-sm text-amber-900 dark:text-amber-200 font-medium">{assessment.researcher_full_name}</p>
            </div>
          </div>
        )}
        {assessment.researcher_school && (
          <div className="flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-amber-500 flex-shrink-0" />
            <div>
              <p className="text-xs text-amber-600 dark:text-amber-400 font-semibold uppercase tracking-wide">Institution</p>
              <p className="text-sm text-amber-900 dark:text-amber-200 font-medium">{assessment.researcher_school}</p>
            </div>
          </div>
        )}
        {assessment.researcher_school_email && (
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-amber-500 flex-shrink-0" />
            <div>
              <p className="text-xs text-amber-600 dark:text-amber-400 font-semibold uppercase tracking-wide">Institution Email</p>
              <p className="text-sm text-amber-900 dark:text-amber-200 font-medium">{assessment.researcher_school_email}</p>
            </div>
          </div>
        )}
      </div>

      {assessment.research_approved_at && (
        <div className="text-xs text-amber-600 dark:text-amber-400 border-t border-amber-200 dark:border-amber-700 pt-2">
          ✓ Approved by admin on {new Date(assessment.research_approved_at).toLocaleDateString()}
        </div>
      )}
    </div>
  );
}