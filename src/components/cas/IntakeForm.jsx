import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CheckCircle2, Loader2, ClipboardList } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

const Field = ({ label, required, children }) => (
  <div className="space-y-1.5">
    <Label className="text-sm font-semibold text-slate-700 dark:text-slate-300">
      {label} {required && <span className="text-red-500">*</span>}
    </Label>
    {children}
  </div>
);

const INITIAL = {
  organization_name: "",
  system_product_name: "",
  system_type: "",
  primary_url: "",
  assessment_type: "",
  scope_description: "",
  included_components: "",
  excluded_components: "",
  liaison_name: "",
  liaison_email: "",
  institutional_email: "",
  institutional_affiliation: "",
};

const REQUIRED = Object.keys(INITIAL);

export default function IntakeForm({ onSuccess }) {
  const [form, setForm] = useState(INITIAL);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const set = (field, val) => setForm((f) => ({ ...f, [field]: val }));

  const isComplete = (() => {
    const requiredFields = form.assessment_type === "Research" 
      ? REQUIRED.filter(k => k !== "liaison_name" && k !== "liaison_email")
      : REQUIRED;
    return requiredFields.every((k) => form[k] && String(form[k]).trim().length > 0) &&
      (form.assessment_type !== "Research" || (form.institutional_email.trim() && form.institutional_affiliation.trim()));
  })();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isComplete) return;
    setSaving(true);
    try {
      const user = await base44.auth.me();
      const assessment = await base44.entities.Assessment.create({
        ...form,
        status: "intake_complete",
        assessor_email: user.email,
        intake_completed_at: new Date().toISOString(),
      });
      await base44.functions.invoke("logAction", {
        action: "created_assessment",
        entity_type: "Assessment",
        entity_id: assessment.id,
        details: { organization: form.organization_name, system: form.system_product_name },
      });
      toast({ title: "Assessment created", description: "Intake form submitted successfully." });
      onSuccess?.(assessment);
    } catch (err) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Field label="Organization Name" required>
          <Input placeholder="e.g. Ministry of Digital Affairs" value={form.organization_name} onChange={(e) => set("organization_name", e.target.value)} />
        </Field>
        <Field label="System / Product Name" required>
          <Input placeholder="e.g. Citizen Portal v2" value={form.system_product_name} onChange={(e) => set("system_product_name", e.target.value)} />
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
          <Select value={form.assessment_type} onValueChange={(v) => set("assessment_type", v)}>
            <SelectTrigger><SelectValue placeholder="Select type..." /></SelectTrigger>
            <SelectContent>
              {["Pilot", "Certification", "Reassessment", "Research"].map((t) => (
                <SelectItem key={t} value={t}>{t}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        {form.assessment_type !== "Research" && (
          <>
            <Field label="Institutional Liaison Name" required>
              <Input placeholder="Full name" value={form.liaison_name} onChange={(e) => set("liaison_name", e.target.value)} />
            </Field>

            <Field label="Institutional Liaison Email" required>
              <Input placeholder="email@organization.org" type="email" value={form.liaison_email} onChange={(e) => set("liaison_email", e.target.value)} />
            </Field>
          </>
        )}

        {form.assessment_type === "Research" && (
          <>
            <Field label="Institutional Email" required>
              <Input placeholder="researcher@institution.edu" type="email" value={form.institutional_email} onChange={(e) => set("institutional_email", e.target.value)} />
            </Field>
            <Field label="Institutional Affiliation" required>
              <Input placeholder="e.g. University of Cambridge" value={form.institutional_affiliation} onChange={(e) => set("institutional_affiliation", e.target.value)} />
            </Field>
          </>
        )}
      </div>

      <Field label="Scope Description" required>
        <Textarea rows={3} placeholder="Describe the full scope of this assessment..." value={form.scope_description} onChange={(e) => set("scope_description", e.target.value)} />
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
          <ClipboardList className="w-4 h-4 flex-shrink-0" />
          All fields are required before the assessment can proceed to scoring.
        </div>
      )}

      <div className="flex justify-end">
        <Button
          type="submit"
          disabled={!isComplete || saving}
          className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white px-8 shadow-lg disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
          Submit Intake Form
        </Button>
      </div>
    </form>
  );
}