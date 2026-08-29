import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { User as UserIcon } from "lucide-react";
import AssessmentRow from "./AssessmentRow";
import RoleBadge from "./RoleBadge";

export default function AssessmentCreatorGroup({ group, canDelete, deleting, onDelete }) {
  return (
    <Card className="border-none shadow-xl overflow-hidden">
      <div className="flex items-center gap-3 px-6 py-4 bg-slate-100/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700">
        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center flex-shrink-0">
          <UserIcon className="w-4 h-4 text-white" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">{group.name}</p>
            {group.role && <RoleBadge role={group.role} />}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{group.email}</p>
        </div>
        <span className="text-xs font-mono text-indigo-600 dark:text-indigo-400 flex-shrink-0">
          {group.assessments.length} {group.assessments.length === 1 ? "assessment" : "assessments"}
        </span>
      </div>
      <CardContent className="p-0">
        <div className="divide-y divide-slate-100 dark:divide-slate-700">
          {group.assessments.map((a) => (
            <AssessmentRow
              key={a.id}
              assessment={a}
              canDelete={canDelete}
              isDeleting={deleting === a.id}
              onDelete={onDelete}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}