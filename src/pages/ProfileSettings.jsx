import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { School, BookOpen, Loader2, CheckCircle2 } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

export default function ProfileSettings() {
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();
  const [firstName, setFirstName] = useState(user?.first_name || "");
  const [lastName, setLastName] = useState(user?.last_name || "");
  const [school, setSchool] = useState(user?.school || "");
  const [schoolEmail, setSchoolEmail] = useState(user?.school_email || "");
  const [major, setMajor] = useState(user?.major || "");
  const [reasonForAccess, setReasonForAccess] = useState(user?.reason_for_access || "");
  const [orcid, setOrcid] = useState(user?.orcid || "");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await base44.auth.updateMe({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        school: school.trim(),
        school_email: schoolEmail.trim(),
        major: major.trim(),
        reason_for_access: reasonForAccess.trim(),
        orcid: orcid.trim(),
      });
      const updated = await refreshUser();

      // Auto-propagate ORCID to this researcher's existing assessments that are missing it
      const trimmedOrcid = orcid.trim();
      if (trimmedOrcid) {
        try {
          const myAssessments = await base44.entities.Assessment.filter({ assessor_email: updated.email });
          const needsUpdate = myAssessments.filter(
            (a) => !a.researcher_orcid || String(a.researcher_orcid).trim().length === 0
          );
          if (needsUpdate.length > 0) {
            await base44.entities.Assessment.bulkUpdate(
              needsUpdate.map((a) => ({ id: a.id, researcher_orcid: trimmedOrcid }))
            );
          }
        } catch (_) { /* non-blocking — profile still saved */ }
      }

      const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();
      window.dispatchEvent(new CustomEvent("userProfileUpdated", { detail: { full_name: fullName, first_name: firstName.trim(), last_name: lastName.trim() } }));
      toast({
        title: "Profile Updated",
        description: "Your profile has been saved successfully.",
      });
    } catch (e) {
      toast({
        title: "Error",
        description: "Failed to save profile. Please try again.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const hasChanges = 
    firstName !== (user?.first_name || "") ||
    lastName !== (user?.last_name || "") ||
    school !== (user?.school || "") ||
    schoolEmail !== (user?.school_email || "") ||
    major !== (user?.major || "") ||
    reasonForAccess !== (user?.reason_for_access || "") ||
    orcid !== (user?.orcid || "");

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-6 md:p-8">
      <div className="max-w-2xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-indigo-600" />
              Edit Your Profile
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label className="text-sm text-slate-700 dark:text-slate-200">
                  First Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Your legal first name"
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-sm text-slate-700 dark:text-slate-200">
                  Last Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Your legal last name"
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-sm text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <School className="w-3.5 h-3.5 text-slate-400" />
                  School / Institution <span className="text-red-500">*</span>
                </Label>
                <Input
                  value={school}
                  onChange={(e) => setSchool(e.target.value)}
                  placeholder="e.g. University of California"
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-sm text-slate-700 dark:text-slate-200">
                  Institution Email <span className="text-red-500">*</span>
                </Label>
                <Input
                  value={schoolEmail}
                  onChange={(e) => setSchoolEmail(e.target.value)}
                  placeholder="e.g. name@university.edu"
                  type="email"
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-sm text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-slate-400" />
                  Major / Field of Study <span className="text-red-500">*</span>
                </Label>
                <Input
                  value={major}
                  onChange={(e) => setMajor(e.target.value)}
                  placeholder="e.g. Computer Science"
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-sm text-slate-700 dark:text-slate-200">
                  Assessment Limit <span className="text-red-500">*</span>
                </Label>
                <div className="mt-1 p-2 bg-slate-100 dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">3 assessments</p>
                </div>
              </div>
            </div>

            <div>
              <Label className="text-sm text-slate-700 dark:text-slate-200">
                ORCID iD
              </Label>
              <Input
                value={orcid}
                onChange={(e) => setOrcid(e.target.value)}
                placeholder="0000-0000-0000-0000"
                className="mt-1"
              />
              <p className="text-xs text-slate-500 mt-1">Optional — your 16-digit ORCID researcher identifier.</p>
            </div>

            <div>
              <Label className="text-sm text-slate-700 dark:text-slate-200">
                Reason for Access <span className="text-red-500">*</span>
              </Label>
              <Textarea
                value={reasonForAccess}
                onChange={(e) => setReasonForAccess(e.target.value)}
                placeholder="e.g. Academic research project on algorithm fairness"
                className="mt-1 min-h-24"
              />
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-700">
              <p className="text-xs text-slate-500">
                {hasChanges ? "You have unsaved changes" : "All changes are saved"}
              </p>
              <Button
                onClick={handleSave}
                disabled={saving || !hasChanges}
                className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
                Save Changes
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}