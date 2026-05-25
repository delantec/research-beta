import React from "react";
import { Eye } from "lucide-react";

export default function ObserverBanner() {
  return (
    <div className="flex items-center gap-2 px-4 py-2 bg-amber-50 dark:bg-amber-900/20 border-b border-amber-200 dark:border-amber-700 text-amber-700 dark:text-amber-400 text-sm font-medium">
      <Eye className="w-4 h-4 flex-shrink-0" />
      <span>Observer mode — you can browse all sections but action buttons are disabled.</span>
    </div>
  );
}