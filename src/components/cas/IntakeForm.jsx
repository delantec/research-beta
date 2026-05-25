import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CheckCircle2, Loader2, ClipboardList, FlaskConical } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import FieldSelector from "@/components/tiktok/FieldSelector";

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
  api_platform: "None",
  assessment_type: "",
  scope_description: "",
  included_components: "",
  excluded_components: "",
  liaison_name: "",
  liaison_email: "",
  researcher_full_name: "",
  researcher_school: "",
  researcher_school_email: "",
};

const DEFAULT_TIKTOK_FIELDS = [
  "like_count", "comment_count", "share_count", "view_count",
  "total_session_duration", "items_served_per_minute",
  "notification_frequency_per_day", "engagement_rate_per_item"
];

export default function IntakeForm({ onSuccess, restrictToResearch = false }) {
  const [form, setForm] = useState({ ...INITIAL, assessment_type: restrictToResearch ? "Research" : "" });
  const [selectedFields, setSelectedFields] = useState(DEFAULT_TIKTOK_FIELDS);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const set = (field, val) => setForm((f) => ({ ...f, [field]: val }));
  const isResearch = restrictToResearch || form.assessment_type === "Research";

  const isComplete = (() => {
    const base = ['organization_name', 'system_product_name', 'system_type', 'primary_url', 'assessment_type', 'scope_description', 'included_components', 'excluded_components'];
    const extra = isResearch
      ? ['researcher_full_name', 'researcher_school', 'researcher_school_email']
      : ['liaison_name', 'liaison_email'];
    return [...base, ...extra].every((k) => form[k] && String(form[k]).trim().length > 0);
  })();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isComplete) return;
    setSaving(true);
    try {
      const user = await base44.auth.me();
      const assessment = await base44.entities.Assessment.create({
        ...form,
        status: isResearch ? "pending_approval" : "intake_complete",
        assessor_email: user.email,
        intake_completed_at: new Date().toISOString(),
        ...(form.api_platform === "TikTok" && { detected_signals: JSON.stringify({ tiktok_selected_fields: selectedFields }) }),
      });
      await base44.functions.invoke("logAction", {
        action: "created_assessment",
        entity_type: "Assessment",
        entity_id: assessment.id,
        details: { organization: form.organization_name, system: form.system_product_name, type: form.assessment_type },
      });
      toast({
        title: "Assessment created",
        description: isResearch
          ? "Research assessment submitted for admin review."
          : "Intake form submitted successfully.",
      });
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

        <Field label="API Platform">
          <Select value={form.api_platform} onValueChange={(v) => set("api_platform", v)}>
            <SelectTrigger><SelectValue placeholder="Select platform…" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="None">None (Website Crawl only)</SelectItem>
              <SelectItem value="TikTok">TikTok</SelectItem>
            </SelectContent>
          </Select>
          {form.api_platform && form.api_platform !== "None" && (
            <p className="text-xs text-indigo-600 dark:text-indigo-400 mt-1">
              ✓ Algorithm Detection will use the {form.api_platform} API instead of a website crawl.
            </p>
          )}
        </Field>

        <Field label="Assessment Type" required>
          {restrictToResearch ? (
            <div className="flex items-center gap-2 px-3 py-2 border border-slate-200 dark:border-slate-700 rounded-md bg-slate-50 dark:bg-slate-800 text-sm text-slate-700 dark:text-slate-300 font-medium">
              <FlaskConical className="w-4 h-4 text-amber-500" /> Research
            </div>
          ) : (
            <Select value={form.assessment_type} onValueChange={(v) => set("assessment_type", v)}>
              <SelectTrigger><SelectValue placeholder="Select type..." /></SelectTrigger>
              <SelectContent>
                {["Pilot", "Certification", "Reassessment", "Research"].map((t) => (
                  <SelectItem key={t} value={t}>{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </Field>

        {/* Non-research: liaison fields */}
        {!isResearch && (
          <>
            <Field label="Institutional Liaison Name" required>
              <Input placeholder="Full name" value={form.liaison_name} onChange={(e) => set("liaison_name", e.target.value)} />
            </Field>
            <Field label="Institutional Liaison Email" required>
              <Input placeholder="email@organization.org" type="email" value={form.liaison_email} onChange={(e) => set("liaison_email", e.target.value)} />
            </Field>
          </>
        )}

        {/* Research: researcher identity fields */}
        {isResearch && (
          <>
            <Field label="Researcher Full Legal Name" required>
              <Input placeholder="Full legal name as on official ID" value={form.researcher_full_name} onChange={(e) => set("researcher_full_name", e.target.value)} />
            </Field>
            <Field label="School / Institution" required>
              <Input placeholder="e.g. University of Florida" value={form.researcher_school} onChange={(e) => set("researcher_school", e.target.value)} />
            </Field>
            <Field label="School Email Address" required>
              <Input placeholder="researcher@university.edu" type="email" value={form.researcher_school_email} onChange={(e) => set("researcher_school_email", e.target.value)} />
            </Field>
          </>
        )}
      </div>

      {/* TikTok Field Selector — shown when TikTok API is selected */}
      {form.api_platform === "TikTok" && (
        <div className="space-y-3">
          <div className="p-3 rounded-xl bg-cyan-50 dark:bg-cyan-900/20 border border-cyan-200 dark:border-cyan-800">
            <p className="text-sm font-semibold text-cyan-700 dark:text-cyan-300">TikTok API — Select Data Fields</p>
            <p className="text-xs text-cyan-600 dark:text-cyan-400 mt-1">
              Choose which categories and fields will be pulled from the TikTok Research API during algorithm detection scoring.
            </p>
          </div>
          <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-4 max-h-96 overflow-y-auto">
            <FieldSelector selectedFields={selectedFields} onChange={setSelectedFields} />
          </div>
        </div>
      )}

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

      {/* Research disclaimer */}
      {isResearch && (
        <div className="flex items-start gap-3 p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl">
          <FlaskConical className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-amber-800 dark:text-amber-300 font-medium">
            This assessment is for research purposes only. The information shared is not for commercial use.
            It will be submitted for admin review before being available for export.
          </p>
        </div>
      )}

      {!isComplete && (
        <div className="flex items-center gap-2 p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-500 dark:text-slate-400">
          <ClipboardList className="w-4 h-4 flex-shrink-0" />
          All fields are required before the assessment can be submitted.
        </div>
      )}

      <div className="flex justify-end">
        <Button
          type="submit"
          disabled={!isComplete || saving}
          className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white px-8 shadow-lg disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
          {isResearch ? "Submit for Review" : "Submit Intake Form"}
        </Button>
      </div>
    </form>
  );
}