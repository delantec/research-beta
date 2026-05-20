export default function ResearchMetadataBlock({ assessment }) {
  return (
    <div className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 border border-amber-200 dark:border-amber-700 rounded-xl p-5 space-y-2 text-sm">
      <div className="flex items-baseline gap-2">
        <span className="font-semibold text-slate-700 dark:text-slate-300 min-w-fit">CAS Assessment Report</span>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-slate-600 dark:text-slate-400 min-w-fit font-medium">Author:</span>
        <span className="text-slate-800 dark:text-slate-200">{assessment.researcher_full_name || assessment.organization_name}</span>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-slate-600 dark:text-slate-400 min-w-fit font-medium">School:</span>
        <span className="text-slate-800 dark:text-slate-200">{assessment.researcher_school || "—"}</span>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-slate-600 dark:text-slate-400 min-w-fit font-medium">System:</span>
        <span className="text-slate-800 dark:text-slate-200">Cognitive Attentional Standards Platform</span>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-slate-600 dark:text-slate-400 min-w-fit font-medium">Framework Originator:</span>
        <span className="text-slate-800 dark:text-slate-200">Delante Clarke</span>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-slate-600 dark:text-slate-400 min-w-fit font-medium">Framework Components:</span>
        <span className="text-slate-800 dark:text-slate-200">Attention Safeguard Models, Sociological Impact Assessment</span>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-slate-600 dark:text-slate-400 min-w-fit font-medium">Year:</span>
        <span className="text-slate-800 dark:text-slate-200">2026</span>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-slate-600 dark:text-slate-400 min-w-fit font-medium">Subject:</span>
        <span className="text-slate-800 dark:text-slate-200">{assessment.system_product_name}</span>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-slate-600 dark:text-slate-400 min-w-fit font-medium">Mode:</span>
        <span className="text-amber-700 dark:text-amber-300 font-semibold">Research Mode (Non-Certifying)</span>
      </div>
    </div>
  );
}