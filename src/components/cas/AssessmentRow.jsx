import React from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowRight, Trash2 } from "lucide-react";
import AssessmentStatusBadge from "./AssessmentStatusBadge";

export default function AssessmentRow({ assessment: a, canDelete, isDeleting, onDelete }) {
  return (
    <div className="flex items-center justify-between px-6 py-5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
      <Link to={`/assessment/${a.id}`} className="flex-1 min-w-0">
        <div className="flex items-center gap-3 flex-wrap mb-1">
          <p className="font-semibold text-slate-900 dark:text-slate-100">{a.system_product_name}</p>
          <AssessmentStatusBadge status={a.status} />
          <span className="text-xs text-slate-400 dark:text-slate-500 border border-slate-200 dark:border-slate-600 px-2 py-0.5 rounded-full">
            {a.assessment_type}
          </span>
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400">{a.organization_name} · {a.system_type}</p>
        {a.researcher_full_name && (
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Completed by {a.researcher_full_name}</p>
        )}
        <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
          Created {new Date(a.created_date).toLocaleDateString()}
        </p>
      </Link>
      <div className="flex items-center gap-2 ml-4">
        {canDelete && a.status !== "draft" && (
          <Button
            variant="ghost"
            size="sm"
            disabled={isDeleting}
            onClick={(e) => onDelete(e, a)}
            className="text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/30"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        )}
        <ArrowRight className="w-5 h-5 text-slate-400 dark:text-slate-500" />
      </div>
    </div>
  );
}