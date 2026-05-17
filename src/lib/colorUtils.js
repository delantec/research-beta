/**
 * Get color coding for Content Frequency (posts/hr)
 * 1.0 - 3.0: green
 * 3.1 - 5.5: orange
 * > 5.5: red
 */
export function getContentFrequencyColor(frequency) {
  if (frequency >= 1.0 && frequency <= 3.0) {
    return { bg: "bg-emerald-50 dark:bg-emerald-950/20", color: "text-emerald-600 dark:text-emerald-400", bar: "bg-emerald-500" };
  }
  if (frequency >= 3.1 && frequency <= 5.5) {
    return { bg: "bg-orange-50 dark:bg-orange-950/20", color: "text-orange-600 dark:text-orange-400", bar: "bg-orange-500" };
  }
  if (frequency > 5.5) {
    return { bg: "bg-red-50 dark:bg-red-950/20", color: "text-red-600 dark:text-red-400", bar: "bg-red-500" };
  }
  // No color if below 1.0 (not in spec)
  return { bg: "bg-slate-50 dark:bg-slate-800/20", color: "text-slate-600 dark:text-slate-400", bar: "bg-slate-500" };
}

/**
 * Get color coding for API score
 * 0 - 50: show progress (green → yellow)
 * 50 - 75: orange
 * > 75: red
 */
export function getAPIColor(api) {
  if (api < 25) {
    return { bg: "bg-emerald-50 dark:bg-emerald-950/20", color: "text-emerald-600 dark:text-emerald-400", bar: "bg-emerald-500" };
  }
  if (api < 50) {
    return { bg: "bg-yellow-50 dark:bg-yellow-950/20", color: "text-yellow-600 dark:text-yellow-400", bar: "bg-yellow-500" };
  }
  if (api < 75) {
    return { bg: "bg-orange-50 dark:bg-orange-950/20", color: "text-orange-600 dark:text-orange-400", bar: "bg-orange-500" };
  }
  return { bg: "bg-red-50 dark:bg-red-950/20", color: "text-red-600 dark:text-red-400", bar: "bg-red-500" };
}