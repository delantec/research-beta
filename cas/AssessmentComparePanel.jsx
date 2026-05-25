import React from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Link } from "react-router-dom";
import { ArrowRight, X, User, Globe, FileText, Calendar, Tag } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import AssessmentStatusBadge from "@/components/cas/AssessmentStatusBadge";

function Field({ label, value, highlight }) {
  return (
    <div className={`py-2.5 px-3 rounded-lg ${highlight ? "bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-700" : "bg-slate-50 dark:bg-slate-800/50"}`}>
      <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wide mb-0.5">{label}</p>
      <p className="text-sm text-slate-800 dark:text-slate-200 font-medium break-words">{value || <span className="italic text-slate-400">—</span>}</p>
    </div>
  );
}

function ScoreBlock({ label, score }) {
  const color =
    score === null || score === undefined ? "bg-slate-100 text-slate-400 dark:bg-slate-700 dark:text-slate-400" :
    score >= 75 ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300" :
    score >= 50 ? "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300" :
    "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300";

  return (
    <div className={`flex flex-col items-center justify-center rounded-xl p-3 ${color}`}>
      <p className="text-xs font-semibold uppercase tracking-wide opacity-70 mb-1">{label}</p>
      <p className="text-2xl font-bold">{score !== null && score !== undefined ? score.toFixed(1) : "—"}</p>
    </div>
  );
}

function AssessmentColumn({ assessment, scores, userMap, onDeselect }) {
  const aea = scores.find((s) => s.assessment_id === assessment.id && s.form_type === "AEA");
  const ais = scores.find((s) => s.assessment_id === assessment.id && s.form_type === "AIS");
  const spi = scores.find((s) => s.assessment_id === assessment.id && s.form_type === "SPI");

  return (
    <div className="flex-1 min-w-0 space-y-3">
      {/* Column header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-bold text-slate-900 dark:text-slate-100 truncate text-base">{assessment.system_product_name}</p>
          <p className="text-sm text-slate-500 dark:text-slate-400 truncate">{assessment.organization_name}</p>
        </div>
        <button
          onClick={onDeselect}
          className="flex-shrink-0 p-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
          title="Remove from comparison"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <AssessmentStatusBadge status={assessment.status} />
        <Badge variant="outline" className="text-xs">{assessment.assessment_type}</Badge>
        <Badge variant="outline" className="text-xs">{assessment.system_type}</Badge>
      </div>

      {/* Scores */}
      <div className="grid grid-cols-3 gap-2">
        <ScoreBlock label="AEA" score={aea?.total} />
        <ScoreBlock label="AIS" score={ais?.total} />
        <ScoreBlock label="SPI" score={spi?.total} />
      </div>

      {/* Details */}
      <div className="space-y-1.5">
        <Field label="Primary URL" value={assessment.primary_url} />
        <Field label="Assessor" value={userMap[assessment.assessor_email] || assessment.assessor_email} />
        <Field label="Liaison" value={`${assessment.liaison_name || "—"} (${assessment.liaison_email || "—"})`} />
        <Field label="Scope" value={assessment.scope_description} />
        <Field label="Included" value={assessment.included_components} />
        <Field label="Excluded" value={assessment.excluded_components} />
        {assessment.authority_notes && (
          <Field label="Authority Notes" value={assessment.authority_notes} highlight />
        )}
      </div>

      <Link to={`/assessment/${assessment.id}`} className="block">
        <Button size="sm" className="w-full bg-amber-600 hover:bg-amber-700 text-white gap-1">
          Open Full Review <ArrowRight className="w-3.5 h-3.5" />
        </Button>
      </Link>
    </div>
  );
}

export default function AssessmentComparePanel({ leftId, rightId, onDeselect, userMap }) {
  const ids = [leftId, rightId].filter(Boolean);

  const { data: scores = [] } = useQuery({
    queryKey: ["compare-scores", ...ids],
    queryFn: async () => {
      const results = await Promise.all(
        ids.map((id) => base44.entities.Score.filter({ assessment_id: id }))
      );
      return results.flat();
    },
    enabled: ids.length > 0,
  });

  const { data: assessments = [] } = useQuery({
    queryKey: ["compare-assessments", ...ids],
    queryFn: async () => {
      const results = await Promise.all(
        ids.map((id) => base44.entities.Assessment.filter({ id }))
      );
      return results.flat();
    },
    enabled: ids.length > 0,
  });

  const left = assessments.find((a) => a.id === leftId);
  const right = assessments.find((a) => a.id === rightId);

  return (
    <Card className="border border-indigo-200 dark:border-indigo-800 shadow-lg overflow-hidden">
      <div className="bg-gradient-to-r from-indigo-600 to-purple-600 px-4 py-3 flex items-center justify-between">
        <p className="text-white font-semibold text-sm">Side-by-Side Comparison</p>
        <button onClick={() => { onDeselect("left"); onDeselect("right"); }} className="text-white/70 hover:text-white transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>
      <CardContent className="p-4">
        {ids.length < 2 ? (
          <p className="text-sm text-slate-400 dark:text-slate-500 text-center py-6 italic">
            Select two assessments below using the <strong>Compare</strong> button to compare them here.
          </p>
        ) : !left || !right ? (
          <div className="flex justify-center py-8">
            <div className="w-6 h-6 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
          </div>
        ) : (
          <div className="flex gap-4 items-start">
            <AssessmentColumn
              assessment={left}
              scores={scores}
              userMap={userMap}
              onDeselect={() => onDeselect("left")}
            />
            {/* Divider */}
            <div className="w-px bg-slate-200 dark:bg-slate-700 self-stretch flex-shrink-0" />
            <AssessmentColumn
              assessment={right}
              scores={scores}
              userMap={userMap}
              onDeselect={() => onDeselect("right")}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}