import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FlaskConical, ArrowRight, AlertTriangle } from "lucide-react";

export default function SignupPage() {
  const [accepted, setAccepted] = useState(false);
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");

  const validateEmail = (emailValue) => {
    if (!emailValue) {
      setEmailError("");
      return true;
    }
    const isAllowed = emailValue.toLowerCase().endsWith(".edu") || emailValue.toLowerCase().endsWith(".org");
    if (!isAllowed) {
      setEmailError("Only .edu or .org email addresses can sign up. Contact an admin for other access.");
      return false;
    }
    setEmailError("");
    return true;
  };

  const handleProceed = () => {
    if (!accepted) return;
    if (!validateEmail(email)) return;
    base44.auth.redirectToLogin("/cas-dashboard");
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <Card className="max-w-lg w-full border-slate-700 bg-slate-900 shadow-2xl overflow-hidden p-0">
        
        {/* Logo spans full width, flush with card edges */}
        <img
          src="https://media.base44.com/images/public/6a367aa595bf3981c6d0a12e/e3a44413f_Screenshot2026-06-20at101134AM.png"
          alt="C.A.S. Logo"
          className="w-full h-52 object-cover"
        />

        <CardContent className="space-y-6 pt-6">
          <div className="text-center">
            <h2 className="text-xl font-bold text-slate-100">
              Research Registration
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              C.A.S. Research Beta v1.0
            </p>
          </div>

          <div className="flex items-start gap-3 p-4 bg-amber-900/30 border border-amber-700/40 rounded-xl">
            <AlertTriangle className="w-5 h-5 text-amber-400 mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-bold text-amber-300 text-sm">
                Important — Research Platform
              </p>
              <p className="text-xs text-amber-400/80 mt-0.5">
                This is a research-only platform. All assessments and data are subject to research terms.
              </p>
            </div>
          </div>

          <div className="p-4 bg-indigo-900/20 border border-indigo-700/40 rounded-xl space-y-3">
            <div className="flex items-start gap-3">
              <FlaskConical className="w-5 h-5 text-indigo-400 mt-0.5 flex-shrink-0" />
              <p className="text-sm text-indigo-200 leading-relaxed">
                By using this platform, you acknowledge that any assessment generated will include an automatic citation listed on the assessment:{" "}
                <span className="font-bold text-indigo-100">
                  Clark, D. (2026). Cognitive Attentional Standards Platform (C.A.S.).
                </span>
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-300">Email Address</label>
            <input
              type="email"
              placeholder="yourname@university.edu or name@org.org"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                validateEmail(e.target.value);
              }}
              className="w-full px-4 py-2.5 rounded-lg border border-slate-600 bg-slate-800 text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {emailError && <p className="text-xs text-red-400">{emailError}</p>}
            {email && !emailError && <p className="text-xs text-emerald-400">✓ Valid email</p>}
          </div>

          <label className="flex items-start gap-3 cursor-pointer group p-3 rounded-lg hover:bg-slate-800/50 transition-colors">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
              className="mt-0.5 w-5 h-5 rounded border-slate-500 text-indigo-600 focus:ring-indigo-500"
            />
            <span className="text-sm text-slate-300 group-hover:text-slate-100 leading-relaxed">
              I have read and agree to the research citation terms. I understand that all assessments I create will include the Clark (2026) citation, and I cannot access the platform without accepting these terms.
            </span>
          </label>

          <Button
            onClick={handleProceed}
            disabled={!accepted || !email || !!emailError}
            className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white py-6 text-base font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {accepted && email && !emailError ? (
              <>
                Proceed to Sign Up <ArrowRight className="w-5 h-5 ml-2" />
              </>
            ) : (
              "Accept Terms & Enter .edu or .org Email"
            )}
          </Button>

          {!accepted && (
            <p className="text-xs text-center text-red-400/80">
              You must accept the research citation terms before signing up.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}