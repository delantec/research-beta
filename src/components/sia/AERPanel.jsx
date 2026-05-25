import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PlusCircle, Trash2, AlertTriangle, CheckCircle2 } from "lucide-react";
import { AER_CATEGORIES, AER_SCOPES } from "@/lib/siaRegistry";

const EMPTY_ENTRY = { scope: "", category: "", justification: "", evidence_reference: "" };

export default function AERPanel({ entries, onChange, exemptMode }) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ ...EMPTY_ENTRY });

  const isValid = (e) => e.scope && e.category && e.justification.trim().length > 10 && e.evidence_reference.trim().length > 3;

  const handleAdd = () => {
    if (!isValid(draft)) return;
    onChange([...entries, { ...draft, id: Date.now().toString() }]);
    setDraft({ ...EMPTY_ENTRY });
    setAdding(false);
  };

  const handleRemove = (id) => onChange(entries.filter((e) => e.id !== id));

  return (
    <div className="space-y-5">
      <div className="p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl">
        <p className="text-sm font-bold text-amber-800 dark:text-amber-200 mb-1">
          {exemptMode ? "Mode B — Exemption Documentation Required" : "AER — Applicability & Exemption Register"}
        </p>
        <p className="text-xs text-amber-700 dark:text-amber-300">
          {exemptMode
            ? "SIA has been exempted. You must document the scope, category, justification, and evidence for every exemption. No silent exemptions are permitted."
            : "If any SIA dimension (AIO, DDIO, RSIO) is exempted, document it here. Partial exemptions are allowed — silence is not."}
        </p>
      </div>

      {entries.length > 0 && (
        <div className="space-y-3">
          {entries.map((entry) => (
            <Card key={entry.id} className="border border-amber-200 dark:border-amber-700">
              <CardContent className="pt-4 pb-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-900/40 px-2 py-0.5 rounded-full">{entry.scope}</span>
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">{AER_CATEGORIES.find((c) => c.id === entry.category)?.label}</span>
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-200 mt-1">{entry.justification}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Evidence: {entry.evidence_reference}</p>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => handleRemove(entry.id)} className="hover:text-red-500 flex-shrink-0">
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {!adding ? (
        <Button variant="outline" onClick={() => setAdding(true)} className="border-amber-400 text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-900/20 w-full">
          <PlusCircle className="w-4 h-4 mr-2" /> Add AER Entry
        </Button>
      ) : (
        <Card className="border-2 border-amber-300 dark:border-amber-600">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm text-amber-800 dark:text-amber-200">New AER Entry</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Scope of Exemption <span className="text-red-500">*</span></Label>
                <Select value={draft.scope} onValueChange={(v) => setDraft((d) => ({ ...d, scope: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select scope..." /></SelectTrigger>
                  <SelectContent>
                    {AER_SCOPES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Exemption Category <span className="text-red-500">*</span></Label>
                <Select value={draft.category} onValueChange={(v) => setDraft((d) => ({ ...d, category: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select category..." /></SelectTrigger>
                  <SelectContent>
                    {AER_CATEGORIES.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        <div>
                          <p className="font-semibold text-xs">{c.label}</p>
                          <p className="text-xs text-slate-500">{c.description}</p>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Justification Statement <span className="text-red-500">*</span></Label>
              <Textarea
                rows={3}
                placeholder="Plain language explanation of why this dimension does not apply..."
                value={draft.justification}
                onChange={(e) => setDraft((d) => ({ ...d, justification: e.target.value }))}
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700 dark:text-slate-300">Evidence Reference <span className="text-red-500">*</span></Label>
              <Input
                placeholder="Policy doc, legal mandate, system constraint (e.g. Terms of Service §4.2)..."
                value={draft.evidence_reference}
                onChange={(e) => setDraft((d) => ({ ...d, evidence_reference: e.target.value }))}
              />
            </div>

            {!isValid(draft) && (
              <div className="flex items-center gap-2 text-xs text-amber-600 dark:text-amber-400">
                <AlertTriangle className="w-3 h-3" />
                All four fields are required. Justification must be substantive.
              </div>
            )}

            <div className="flex gap-3 justify-end">
              <Button variant="outline" size="sm" onClick={() => { setAdding(false); setDraft({ ...EMPTY_ENTRY }); }}>Cancel</Button>
              <Button size="sm" disabled={!isValid(draft)} onClick={handleAdd} className="bg-amber-600 hover:bg-amber-700 text-white">
                <CheckCircle2 className="w-4 h-4 mr-1" /> Add Entry
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {exemptMode && entries.length === 0 && (
        <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-xs text-red-700 dark:text-red-300 font-semibold">
          ⚠ Mode B requires at least one AER entry before SIA can be finalized.
        </div>
      )}
    </div>
  );
}