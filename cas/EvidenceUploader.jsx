import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Upload, FileText, Loader2, CheckCircle2 } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import PIIWarning from "./PIIWarning";

const ACCEPTED_TYPES = ".pdf,.png,.jpg,.jpeg,.gif,.webp,.txt,.md,.csv";

export default function EvidenceUploader({ assessmentId, onUploaded }) {
  const [file, setFile] = useState(null);
  const [evidenceType, setEvidenceType] = useState("");
  const [casDomain, setCasDomain] = useState("");
  const [notes, setNotes] = useState("");
  const [uploading, setUploading] = useState(false);
  const { toast } = useToast();

  const handleFileChange = (e) => {
    const f = e.target.files?.[0];
    if (f) setFile(f);
  };

  const canSubmit = file && evidenceType && casDomain;

  const handleUpload = async () => {
    if (!canSubmit) return;
    setUploading(true);
    try {
      const user = await base44.auth.me();
      const { file_url } = await base44.integrations.Core.UploadFile({ file });

      const evidence = await base44.entities.Evidence.create({
        assessment_id: assessmentId,
        file_url,
        file_name: file.name,
        file_type: file.type,
        evidence_type: evidenceType,
        cas_domain: casDomain,
        assessor_notes: notes,
        uploaded_by: user.email,
        uploaded_at: new Date().toISOString(),
      });

      await base44.functions.invoke("logAction", {
        action: "uploaded_evidence",
        entity_type: "Evidence",
        entity_id: evidence.id,
        details: { assessment_id: assessmentId, evidence_type: evidenceType, cas_domain: casDomain, file_name: file.name },
      });

      toast({ title: "Evidence uploaded", description: `${file.name} has been tagged and saved.` });
      setFile(null);
      setEvidenceType("");
      setCasDomain("");
      setNotes("");
      document.getElementById("evidence-file-input").value = "";
      onUploaded?.(evidence);
    } catch (err) {
      toast({ title: "Upload failed", description: err.message, variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-5">
      <PIIWarning />

      <div className="space-y-1.5">
        <Label className="text-sm font-semibold text-slate-700 dark:text-slate-200">
          Select File <span className="text-red-500">*</span>
          <span className="ml-2 text-xs text-slate-400 dark:text-slate-500 font-normal">(PDF, image, or text)</span>
        </Label>
        <div
          className="border-2 border-dashed border-slate-300 dark:border-slate-600 rounded-xl p-6 text-center hover:border-indigo-400 hover:bg-indigo-50/30 dark:hover:bg-indigo-900/10 transition-colors cursor-pointer"
          onClick={() => document.getElementById("evidence-file-input").click()}
        >
          <input
            id="evidence-file-input"
            type="file"
            accept={ACCEPTED_TYPES}
            onChange={handleFileChange}
            className="hidden"
          />
          {file ? (
            <div className="flex items-center justify-center gap-3 text-indigo-700">
              <FileText className="w-6 h-6" />
              <span className="font-medium">{file.name}</span>
              <span className="text-xs text-slate-400">({(file.size / 1024).toFixed(1)} KB)</span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 text-slate-500 dark:text-slate-400">
              <Upload className="w-8 h-8 text-slate-400 dark:text-slate-500" />
              <p className="text-sm font-medium">Click to browse or drop file here</p>
              <p className="text-xs text-slate-400 dark:text-slate-500">PDF, PNG, JPG, TXT, MD accepted</p>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Evidence Type <span className="text-red-500">*</span>
          </Label>
          <Select value={evidenceType} onValueChange={setEvidenceType}>
            <SelectTrigger><SelectValue placeholder="Select type..." /></SelectTrigger>
            <SelectContent>
              {["Policy", "UX", "Governance", "Design"].map((t) => (
                <SelectItem key={t} value={t}>{t}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Linked CAS Domain <span className="text-red-500">*</span>
          </Label>
          <Select value={casDomain} onValueChange={setCasDomain}>
            <SelectTrigger><SelectValue placeholder="Select domain..." /></SelectTrigger>
            <SelectContent>
              <SelectItem value="AEA">AEA — Attentional Engagement Architecture</SelectItem>
              <SelectItem value="AIS">AIS — Attentional Interface Standards</SelectItem>
              <SelectItem value="SPI">SPI — Systemic Performance Indicators</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className="text-sm font-semibold text-slate-700 dark:text-slate-200">Assessor Notes</Label>
        <Textarea
          rows={3}
          placeholder="Describe what this evidence demonstrates and how it supports the CAS domain..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      <div className="flex justify-end">
        <Button
          onClick={handleUpload}
          disabled={!canSubmit || uploading}
          className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white px-8 shadow-lg disabled:opacity-50"
        >
          {uploading ? (
            <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Uploading...</>
          ) : (
            <><CheckCircle2 className="w-4 h-4 mr-2" /> Upload Evidence</>
          )}
        </Button>
      </div>
    </div>
  );
}