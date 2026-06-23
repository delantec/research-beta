import React from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { GRANTABLE_PAGES, DEFAULT_RESEARCHER_PAGES, PAGE_REGISTRY } from "@/lib/pagePermissions";

/**
 * Admin editor for granting a researcher additional page access.
 * Default pages are always granted and shown as locked/checked.
 */
export default function PageAccessEditor({ value = [], onChange }) {
  const granted = new Set(value);

  const toggle = (id, checked) => {
    const next = new Set(granted);
    if (checked) next.add(id);
    else next.delete(id);
    onChange(Array.from(next));
  };

  const defaultPages = PAGE_REGISTRY.filter((p) => DEFAULT_RESEARCHER_PAGES.includes(p.id));

  return (
    <div className="space-y-3 border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-900/10 rounded-lg p-4">
      <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-400 uppercase tracking-wide">
        Page Access
      </p>

      <div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
          Default access (always enabled for researchers):
        </p>
        <div className="flex flex-wrap gap-1.5">
          {defaultPages.map((p) => (
            <span
              key={p.id}
              className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-700/60 text-slate-600 dark:text-slate-300"
            >
              <span>{p.icon}</span>
              {p.label}
            </span>
          ))}
        </div>
      </div>

      <div className="pt-1">
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
          Additional sections to open up for this user:
        </p>
        <div className="grid grid-cols-2 gap-2">
          {GRANTABLE_PAGES.map((p) => (
            <div key={p.id} className="flex items-center gap-2">
              <Checkbox
                id={`page-${p.id}`}
                checked={granted.has(p.id)}
                onCheckedChange={(checked) => toggle(p.id, checked)}
              />
              <label
                htmlFor={`page-${p.id}`}
                className="text-sm cursor-pointer select-none flex items-center gap-1.5"
              >
                <span>{p.icon}</span>
                {p.label}
              </label>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}