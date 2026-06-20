import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle, CheckCircle2, User, School, BookOpen, Loader2, FlaskConical } from "lucide-react";

export default function ResearcherProfileSetup({ user, onComplete }) {
  const [firstName, setFirstName] = useState(user?.first_name || "");
  const [lastName, setLastName] = useState(user?.last_name || "");
  const [school, setSchool] = useState(user?.school || "");
  const [major, setMajor] = useState(user?.major || "");
  const [accepted, setAccepted] = useState(user?.profile_warning_accepted || false);
  const [disclaimerAccepted, setDisclaimerAccepted] = useState(user?.research_disclaimer_accepted || false);
  const [saving, setSaving] = useState(false);

  const isComplete = firstName.trim() && lastName.trim() && school.trim() && major.trim() && accepted && disclaimerAccepted;

  const handleSave = async () => {
    if (!isComplete) return;
    setSaving(true);
    try {
      await base44.auth.updateMe({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        school: school.trim(),
        major: major.trim(),
        profile_warning_accepted: true,
        research_disclaimer_accepted: true,
      });
      onComplete?.();
    } catch (e) {
      // silent
    } finally {
      setSaving(false);
    }
  };

  // If profile is already complete, show a summary
  if (user?.profile_warning_accepted && user?.school && user?.major) {
    return (
      <Card className="border-emerald-200 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-900/20 shadow-sm">
        <CardContent className="py-4 px-5">
          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 mb-3">
            <CheckCircle2 className="w-5 h-5" />
            <span className="font-semibold text-sm">Researcher Profile Verified</span>
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-slate-500 dark:text-slate-400 text-xs">Name</span>
              <p className="text-slate-800 dark:text-slate-200 font-medium">{user.first_name} {user.last_name}</p>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 text-xs">School</span>
              <p className="text-slate-800 dark:text-slate-200 font-medium">{user.school}</p>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 text-xs">Major</span>
              <p className="text-slate-800 dark:text-slate-200 font-medium">{user.major}</p>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 text-xs">Email</span>
              <p className="text-slate-800 dark:text-slate-200 font-medium">{user.email}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/20 shadow-lg">
      <CardHeader className="pb-3">
        <CardTitle className="text-base text-amber-800 dark:text-amber-300 flex items-center gap-2">
          <User className="w-5 h-5" />
          Complete Your Researcher Profile
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {/* Warning */}
        <div className="flex items-start gap-3 p-4 bg-red-50 dark:bg-red-900/30 border-2 border-red-300 dark:border-red-600 rounded-xl">
          <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 mt-0.5 flex-shrink-0" />
          <div>
            <p className="font-bold text-red-700 dark:text-red-400 text-sm">
              Any false information will result in profile being deleted and an IP ban.
            </p>
            <p className="text-xs text-red-600 dark:text-red-500 mt-0.5">
              All researcher profiles are verified. Use your real name, institution, and .edu email.
            </p>
          </div>
        </div>

        {/* Form */}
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
        </div>

        {/* Research disclaimer checkbox */}
        <div className="p-4 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-700 rounded-xl space-y-3">
          <div className="flex items-start gap-3">
            <FlaskConical className="w-5 h-5 text-indigo-600 dark:text-indigo-400 mt-0.5 flex-shrink-0" />
            <p className="text-sm text-indigo-800 dark:text-indigo-300 font-medium leading-relaxed">
              By using this platform, you acknowledge that any assessment generated will include an automatic citation listed on the assessment: <span className="font-bold">Clark, D. (2026). Cognitive Attentional Standards Platform (C.A.S.).</span>
            </p>
          </div>
          <label className="flex items-start gap-3 cursor-pointer group ml-8">
            <input
              type="checkbox"
              checked={disclaimerAccepted}
              onChange={(e) => setDisclaimerAccepted(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span className="text-xs text-slate-600 dark:text-slate-400 group-hover:text-slate-800 dark:group-hover:text-slate-200">
              I have read and agree to the research citation terms. I understand this citation will appear on every assessment I create.
            </span>
          </label>
        </div>

        {/* Acceptance checkbox */}
        <label className="flex items-start gap-3 cursor-pointer group">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            className="mt-0.5 w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span className="text-xs text-slate-600 dark:text-slate-400 group-hover:text-slate-800 dark:group-hover:text-slate-200">
            I confirm that all information provided is accurate and truthful. I understand that false information will result in immediate profile deletion and IP ban from the C.A.S. Research Beta platform.
          </span>
        </label>

        <Button
          onClick={handleSave}
          disabled={!isComplete || saving}
          className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
          Save & Confirm Profile
        </Button>
      </CardContent>
    </Card>
  );
}