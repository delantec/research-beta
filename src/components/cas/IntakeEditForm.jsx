import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CheckCircle2, Loader2, FlaskConical, Save } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

const Field = ({ label, required, children }) => (
  <div className="space-y-1.5">
    <Label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
      {label} {required && <span className="text-red-500">*</span>}
    </Label>
    {children}
  </div>
);

export default function IntakeEditForm({ assessment, onSaved }) {
  const [form, setForm] = useState({
    organization_name: assessment.organization_name || "",
    system_product_name: assessment.system_product_name || "",
    system_type: assessment.system_type || "",
    primary_url: assessment.primary_url || "",
    api_platform: assessment.api_platform || "None",
    assessment_type: assessment.assessment_type || "Research",
    scope_description: assessment.scope_description || "",
    included_components: assessment.included_components || "",
    excluded_components: assessment.excluded_components || "",
    researcher_full_name: assessment.researcher_full_name || "",
    researcher_school: assessment.researcher_school || "",
    researcher_school_email: assessment.researcher_school_email || "",
    researcher_orcid: assessment.researcher_orcid || "",
  });
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const set = (field, val) => setForm((f) => ({ ...f, [field]: val }));

  const isComplete = (() => {
    const base = ['organization_name', 'system_product_name', 'system_type', 'primary_url', 'assessment_type', 'scope_description', 'included_components', 'excluded_components'];
    const extra = ['researcher_full_name', 'researcher_school', 'researcher_school_email', 'researcher_orcid'];
    return [...base, ...extra].every((k) => form[k] && String(form[k]).trim().length > 0);
  })();

  const handleSave = async (e) => {
    e.preventDefault();
    if (!isComplete) return;
    setSaving(true);
    try {
      await base44.entities.Assessment.update(assessment.id, {
        ...form,
        intake_completed_at: assessment.intake_completed_at || new Date().toISOString(),
      });
      await base44.functions.invoke("logAction", {
        action: "updated_intake_form",
        entity_type: "Assessment",
        entity_id: assessment.id,
        details: JSON.stringify({ organization: form.organization_name, system: form.system_product_name }),
      });
      toast({ title: "Intake Form Updated", description: "Your changes have been saved." });
      onSaved?.();
    } catch (err) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Field label="Organization Name" required>
          <Input placeholder="e.g. University of Florida" value={form.organization_name} onChange={(e) => set("organization_name", e.target.value)} />
        </Field>
        <Field label="System / Product Name" required>
          <Input placeholder="e.g. Online Learning Portal v2" value={form.system_product_name} onChange={(e) => set("system_product_name", e.target.value)} />
        </Field>

        <Field label="System Type" required>
          <Select value={form.system_type} onValueChange={(v) => set("system_type", v)}>
            <SelectTrigger><SelectValue placeholder="Select type..." /></SelectTrigger>
            <SelectContent>
              {["Website", "App", "Platform", "Portal", "Other"].map((t) => (
                <SelectItem key={t} value={t}>{t}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <Field label="Primary URL" required>
          <Input placeholder="https://..." type="url" value={form.primary_url} onChange={(e) => set("primary_url", e.target.value)} />
        </Field>

        <Field label="Assessment Type" required>
          <div className="flex items-center gap-2 px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-md bg-slate-50 dark:bg-slate-800 text-sm text-slate-700 dark:text-slate-300 font-medium">
            <FlaskConical className="w-4 h-4 text-amber-500" /> Research
          </div>
        </Field>

        <Field label="Researcher Full Legal Name" required>
          <Input placeholder="Full legal name as on official ID" value={form.researcher_full_name} onChange={(e) => set("researcher_full_name", e.target.value)} />
        </Field>
        <Field label="School / Institution" required>
          <Input placeholder="e.g. University of Florida" value={form.researcher_school} onChange={(e) => set("researcher_school", e.target.value)} />
        </Field>
        <Field label="Institution Email Address" required>
          <Input placeholder="researcher@university.edu" type="email" value={form.researcher_school_email} onChange={(e) => set("researcher_school_email", e.target.value)} />
        </Field>
        <Field label="ORCID iD" required>
          <Input placeholder="0000-0000-0000-0000" value={form.researcher_orcid} onChange={(e) => set("researcher_orcid", e.target.value)} />
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Required — your 16-digit ORCID researcher identifier.</p>
        </Field>
      </div>

      <Field label="Scope Description" required>
        <Textarea rows={3} placeholder="Describe the full scope of this research assessment..." value={form.scope_description} onChange={(e) => set("scope_description", e.target.value)} />
      </Field>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Field label="Included Components" required>
          <Textarea rows={3} placeholder="List components included in scope..." value={form.included_components} onChange={(e) => set("included_components", e.target.value)} />
        </Field>
        <Field label="Excluded Components" required>
          <Textarea rows={3} placeholder="List components excluded from scope..." value={form.excluded_components} onChange={(e) => set("excluded_components", e.target.value)} />
        </Field>
      </div>

      {!isComplete && (
        <div className="flex items-center gap-2 p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-500 dark:text-slate-400">
          <FlaskConical className="w-4 h-4 flex-shrink-0" />
          All fields are required before the assessment can be resubmitted.
        </div>
      )}

      <div className="flex justify-end">
        <Button
          type="submit"
          disabled={!isComplete || saving}
          className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white px-8 shadow-lg disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
          Save Intake Changes
        </Button>
      </div>
    </form>
  );
}