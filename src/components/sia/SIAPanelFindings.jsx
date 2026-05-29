/**
 * SIAPanelFindings — SIA structured findings block
 *
 * Flags are scored by lib/siaScoring.js using API, ASM, behaviors, and
 * crawler signal data. Scores drive auto-confirmation. Scorers can
 * override any flag. HPA + TRE fix detail expand per confirmed flag.
 */
import React, { useState, useEffect, useCallback } from "react";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import {
  Users, Flag, ShieldAlert, Wrench, ChevronDown, ChevronUp,
  MinusCircle, CheckCircle2, AlertTriangle, FileText, Info,
  Play, RefreshCw, Lock, ClipboardCheck
} from "lucide-react";
import { AIO_TRIGGERS, DDIO_FLAGS, RSIO_FLAGS, AER_CATEGORIES } from "@/lib/siaRegistry";
import { scoreSIAFlags, SEVERITY_LABELS, CONFIRM_THRESHOLD, SOCIAL_PLATFORMS } from "@/lib/siaScoring";
import { base44 } from "@/api/base44Client";

// ── TRE fix generator — rule-based ───────────────────────────────────────────
function generateTREFixes(flagId) {
  const fixes = {
    "AIO-A1": { l1: "Remove urgency language; replace punitive streak mechanics with positive encouragement.", l2: "Implement grace periods and notification opt-outs for all social pressure features.", l3: "Establish youth digital wellbeing governance review for all gamification releases." },
    "AIO-A2": { l1: "Add grace periods and recovery windows for all deadline-based interactions.", l2: "Provide proxy and mediated access pathways for users with limited time autonomy.", l3: "Mandate adult mediation options in product governance policy for under-18 users." },
    "AIO-O1": { l1: "Simplify interface density; implement progressive disclosure and state persistence.", l2: "Provide guided task flows with contextual prompts and session memory.", l3: "Commission accessibility audit for cognitive load across key user journeys." },
    "AIO-O2": { l1: "Extend session timeouts; add configurable timer warnings before auto-logout.", l2: "Allow user-adjustable speed settings for confirmations and navigation.", l3: "Adopt WCAG 2.2 timing-adjustable requirements across platform standards." },
    "AIO-Y1": { l1: "Add opt-out controls for after-hours alerts; build do-not-disturb scheduling.", l2: "Enforce notification rate limits; provide clear disengagement pathways.", l3: "Establish platform-level off-hours communication policies with enforcement mechanisms." },
    "DD-1A":  { l1: "Provide offline-capable core functions or non-digital equivalents.", l2: "Partner with community access points (libraries, kiosks) for offline access.", l3: "Mandate digital equity review before deploying digital-only compliance workflows." },
    "DD-1B":  { l1: "Implement a low-bandwidth/lite mode for all high-frequency content.", l2: "Optimize asset delivery for rural and mobile network conditions.", l3: "Set bandwidth efficiency standards in engineering governance policy." },
    "DD-1C":  { l1: "Ensure full functionality on mobile, tablet, and desktop without app installation.", l2: "Provide web-based fallback for all device-specific features.", l3: "Include device accessibility in product launch approval checklist." },
    "DD-2A":  { l1: "Add contextual tooltips, guided onboarding, and simplified task pathways.", l2: "Provide in-platform help desk and human support escalation paths.", l3: "Conduct regular digital literacy gap assessments with underserved user groups." },
    "DD-2B":  { l1: "Rewrite key UI text at plain-language reading levels (Grade 8 or below).", l2: "Provide multilingual support and translation for core functions.", l3: "Adopt plain-language standards in content governance policy." },
    "DD-2C":  { l1: "Implement session state persistence and visible progress indicators.", l2: "Add save-and-resume capability for all multi-step processes.", l3: "Set UX memory-load standards in design system governance." },
    "DD-3A":  { l1: "Replace automatic penalties with human-reviewed escalation workflows.", l2: "Add appeals pathways and mandatory grace periods before sanctions apply.", l3: "Establish a penalty review board with appeals jurisdiction." },
    "DD-3B":  { l1: "Design benefit realization pathways accessible without surplus resources.", l2: "Provide resource-matched support options (e.g., assisted completion).", l3: "Commission equity impact assessment before all major feature releases." },
    "DD-3C":  { l1: "Isolate system failure consequences; prevent cascade to linked systems.", l2: "Implement failure notification protocols and recovery bridging.", l3: "Mandate inter-system impact review in governance before deployment." },
    "RSIO-R1":{ l1: "Consolidate multi-step compliance into single, streamlined workflows.", l2: "Assign case navigation support for users in high-bureaucratic-density contexts.", l3: "Commission structural audit for over-representation of institutional burdens." },
    "RSIO-R2":{ l1: "Balance monitoring functions with equally prominent assistance features.", l2: "Add discretion and human override mechanisms to automated compliance tools.", l3: "Establish independent oversight for surveillance-weighted algorithmic decisions." },
    "RSIO-R3":{ l1: "Add in-person or human-assisted alternatives alongside digital channels.", l2: "Partner with community organizations for localized access support.", l3: "Mandate geographic and demographic access audits annually." },
    "RSIO-R4":{ l1: "Replace automated penalty escalation with human-reviewed decision gates.", l2: "Implement penalty caps and cross-system propagation controls.", l3: "Establish independent penalty review authority with override powers." },
  };
  return fixes[flagId] || { l1: "Review design for structural barriers and implement accessible alternatives.", l2: "Provide human-mediated support pathways for affected user groups.", l3: "Commission independent equity review and establish governance accountability." };
}

// ── Score bar ─────────────────────────────────────────────────────────────────
function ScoreBar({ score, severity }) {
  const colors = {
    critical: "bg-red-500",
    high: "bg-orange-500",
    moderate: "bg-yellow-500",
    low: "bg-slate-400",
  };
  return (
    <div className="flex items-center gap-2 flex-1">
      <div className="flex-1 bg-slate-200 dark:bg-slate-700 rounded-full h-1.5">
        <div
          className={`h-1.5 rounded-full transition-all duration-500 ${colors[severity]}`}
          style={{ width: `${score}%` }}
        />
      </div>
      <span className={`text-xs font-bold min-w-[28px] text-right ${SEVERITY_LABELS[severity].color}`}>{score}</span>
    </div>
  );
}

// ── HarmCard ──────────────────────────────────────────────────────────────────
function HarmCard({ flag, domain, confirmed, score, severity, onToggle }) {
  const [open, setOpen] = useState(confirmed && score >= CONFIRM_THRESHOLD);
  const hpa = flag.hpa;
  const tre = generateTREFixes(flag.id);

  useEffect(() => {
    if (confirmed) setOpen(true);
  }, [confirmed]);

  const domainColors = {
    AIO:  "border-violet-200 dark:border-violet-700 bg-violet-50 dark:bg-violet-900/20",
    DDIO: "border-orange-200 dark:border-orange-700 bg-orange-50 dark:bg-orange-900/20",
    RSIO: "border-rose-200 dark:border-rose-700 bg-rose-50 dark:bg-rose-900/20",
  };
  const badgeColors = {
    AIO:  "bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300",
    DDIO: "bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300",
    RSIO: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300",
  };

  return (
    <div className={`border rounded-lg text-xs overflow-hidden ${domainColors[domain]}`}>
      <div className="flex items-center gap-2 p-2">
        {/* Checkbox toggle */}
        <button
          onClick={() => onToggle(flag.id)}
          className={`w-4 h-4 rounded border-2 flex-shrink-0 transition-colors ${
            confirmed ? "bg-indigo-600 border-indigo-600" : "border-slate-400 dark:border-slate-500"
          }`}
        >
          {confirmed && <CheckCircle2 className="w-3 h-3 text-white" />}
        </button>

        {/* Flag ID badge */}
        <span className={`px-1.5 py-0.5 rounded font-mono font-bold text-xs flex-shrink-0 ${badgeColors[domain]}`}>
          {flag.id}
        </span>

        {/* Label */}
        <span className="font-semibold text-slate-700 dark:text-slate-200 flex-1 min-w-0 truncate">
          {flag.label}
        </span>

        {/* Algorithmic score bar */}
        <div className="w-24 flex-shrink-0">
          <ScoreBar score={score} severity={severity} />
        </div>

        {/* Severity badge */}
        <span className={`px-1.5 py-0.5 rounded text-xs font-semibold flex-shrink-0 ${SEVERITY_LABELS[severity].bg} ${SEVERITY_LABELS[severity].color}`}>
          {SEVERITY_LABELS[severity].label}
        </span>

        {/* Expand toggle */}
        <button
          onClick={() => setOpen((v) => !v)}
          className="text-slate-400 hover:text-slate-600 flex-shrink-0"
        >
          {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {open && (
        <div className="px-3 pb-3 space-y-2 border-t border-current/10">
          {/* HPA */}
          {hpa && (
            <div className="mt-2 space-y-1">
              <p className="font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-xs">Harm Pathway Analysis (HPA)</p>
              <p><span className="font-semibold">Design Feature:</span> {hpa.design_feature}</p>
              <p><span className="font-semibold">Structural Vulnerability:</span> {hpa.structural_vulnerability}</p>
              <p><span className="font-semibold">Likely Harm:</span> {hpa.likely_harm_outcome}</p>
            </div>
          )}
          {/* TRE Fixes */}
          <div className="mt-2 space-y-1 border-t border-current/10 pt-2">
            <p className="font-bold text-teal-600 dark:text-teal-400 uppercase tracking-wider text-xs flex items-center gap-1">
              <Wrench className="w-3 h-3" /> TRE Remediation Fixes
            </p>
            <p><span className="font-semibold text-teal-700 dark:text-teal-300">L1 (Design):</span> {tre.l1}</p>
            <p><span className="font-semibold text-blue-600 dark:text-blue-400">L2 (Structural):</span> {tre.l2}</p>
            <p><span className="font-semibold text-purple-600 dark:text-purple-400">L3 (Governance):</span> {tre.l3}</p>
          </div>
          {/* Evidence questions for scorer guidance */}
          {flag.evidence_questions && (
            <div className="mt-2 pt-2 border-t border-current/10 space-y-1">
              <p className="font-bold text-slate-400 uppercase tracking-wider text-xs flex items-center gap-1">
                <Info className="w-3 h-3" /> Scorer Evidence Questions
              </p>
              {flag.evidence_questions.map((q, i) => (
                <p key={i} className="text-slate-500 dark:text-slate-400 italic">· {q}</p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Main exported component ───────────────────────────────────────────────────
export default function SIAPanelFindings({ platform, apiScore, asmScore, behaviors, crawlerMetrics, assessmentId, onChange, onSIAScored }) {
  const [open, setOpen] = useState(false);
  const [aerMode, setAerMode] = useState(false);
  const [aerJustification, setAerJustification] = useState("");
  const [aerCategory, setAerCategory] = useState("");
  const [hasRun, setHasRun] = useState(false);
  const [scoring, setScoring] = useState(null);
  const [scorerOverrides, setScorerOverrides] = useState({});
  const [aerHoldSubmitted, setAerHoldSubmitted] = useState(false);
  const [aerHoldLoading, setAerHoldLoading] = useState(false);
  const [assessmentScores, setAssessmentScores] = useState(null);

  // Fetch linked assessment CAS scores when assessmentId is provided
  useEffect(() => {
    if (!assessmentId) return;
    base44.entities.Score.filter({ assessment_id: assessmentId }).then((scores) => {
      if (!scores?.length) return;
      const aea = scores.find((s) => s.form_type === "AEA");
      const ais = scores.find((s) => s.form_type === "AIS");
      const spi = scores.find((s) => s.form_type === "SPI");
      setAssessmentScores({
        aeaTotal: aea?.total ?? null,
        aisTotal: ais?.total ?? null,
        spiTotal: spi?.total ?? null,
      });
    }).catch(() => {});
  }, [assessmentId]);

  const runAnalysis = useCallback((e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }

    const olderPlatformsLocal = ["Facebook", "YouTube", "X"];
    let aioRelevantCohortsLocal = ["working_age_adults", "young_adults"];
    if (SOCIAL_PLATFORMS.includes(platform)) aioRelevantCohortsLocal = [...aioRelevantCohortsLocal, "children", "adolescents"];
    if (olderPlatformsLocal.includes(platform)) aioRelevantCohortsLocal = [...aioRelevantCohortsLocal, "older_adults"];
    if (platform === "Reddit") aioRelevantCohortsLocal = [...aioRelevantCohortsLocal, "adolescents", "older_adults"];
    if (platform === "Website") aioRelevantCohortsLocal = ["children", "adolescents", "working_age_adults", "young_adults", "older_adults"];
    const aioFlags = AIO_TRIGGERS.filter((t) => t.cohorts.some((c) => aioRelevantCohortsLocal.includes(c)));

    const result = scoreSIAFlags({
      platform,
      api: apiScore ?? 0,
      asmScore,
      behaviors: behaviors ?? [],
      crawlerMetrics: crawlerMetrics ?? null,
      assessmentScores: assessmentScores ?? null,
    });
    setScoring(result);
    setScorerOverrides({});
    setHasRun(true);
    setOpen(true);

    // Report per-domain confirmed counts to parent
    if (onSIAScored) {
      const aioCount = aioFlags.filter((f) => result.confirmed[f.id]).length;
      const ddioCount = DDIO_FLAGS.filter((f) => result.confirmed[f.id]).length;
      const rsioCount = RSIO_FLAGS.filter((f) => result.confirmed[f.id]).length;
      onSIAScored({ aio: aioCount, ddio: ddioCount, rsio: rsioCount });
    }
  }, [platform, apiScore, asmScore, behaviors, crawlerMetrics, assessmentScores, onSIAScored]);

  // Effective confirmed = algorithm result + scorer overrides
  const effectiveConfirmed = (flagId) => {
    if (!scoring) return false;
    if (flagId in scorerOverrides) return scorerOverrides[flagId];
    return scoring.confirmed[flagId] ?? false;
  };

  const toggleFlag = (id) => {
    if (!scoring) return;
    setScorerOverrides((prev) => {
      const algoDefault = scoring.confirmed[id] ?? false;
      const current = id in prev ? prev[id] : algoDefault;
      const next = { ...prev, [id]: !current };
      onChange?.({
        confirmed_flags: Object.keys(scoring.scores).filter((k) => (k in next ? next[k] : scoring.confirmed[k])),
        scores: scoring.scores,
        severity: scoring.severity,
        aer_mode: aerMode,
        aer_justification: aerJustification,
        aer_category: aerCategory,
      });

      // Re-report updated counts to parent
      if (onSIAScored) {
        const effectiveFn = (fId) => (fId in next ? next[fId] : (scoring.confirmed[fId] ?? false));
        const aioCount = AIO_TRIGGERS.filter((f) => effectiveFn(f.id)).length;
        const ddioCount = DDIO_FLAGS.filter((f) => effectiveFn(f.id)).length;
        const rsioCount = RSIO_FLAGS.filter((f) => effectiveFn(f.id)).length;
        onSIAScored({ aio: aioCount, ddio: ddioCount, rsio: rsioCount });
      }

      return next;
    });
  };

  // Detect if ALL scored flags are "low" severity → AER exemption required
  const allFlagsLow = scoring
    ? Object.values(scoring.severity).every((s) => s === "low")
    : false;

  // Submit AER hold for Authority manual review
  const submitAERHold = async () => {
    if (!aerJustification.trim() || !aerCategory) return;
    setAerHoldLoading(true);
    try {
      const user = await base44.auth.me();
      await base44.entities.SIARecord.create({
        assessment_id: assessmentId ?? "unlinked",
        assessor_email: user?.email ?? "unknown",
        mode: "B_exempt",
        aer_entries: JSON.stringify([{
          platform,
          category: aerCategory,
          justification: aerJustification,
          all_flags_low: true,
          submitted_at: new Date().toISOString(),
        }]),
        status: "in_progress",
      });
      setAerHoldSubmitted(true);
      onChange?.({ aer_hold: true, aer_category: aerCategory, aer_justification: aerJustification });
    } catch (err) {
      console.error("AER hold submission failed:", err);
    }
    setAerHoldLoading(false);
  };

  // Derive applicable flags (same logic as scoring engine)
  const olderPlatforms = ["Facebook", "YouTube", "X"];
  let aioRelevantCohorts = ["working_age_adults", "young_adults"];
  if (SOCIAL_PLATFORMS.includes(platform)) aioRelevantCohorts = [...aioRelevantCohorts, "children", "adolescents"];
  if (olderPlatforms.includes(platform)) aioRelevantCohorts = [...aioRelevantCohorts, "older_adults"];
  if (platform === "Reddit") aioRelevantCohorts = [...aioRelevantCohorts, "adolescents", "older_adults"];
  if (platform === "Website") aioRelevantCohorts = ["children", "adolescents", "working_age_adults", "young_adults", "older_adults"];

  const aio = AIO_TRIGGERS.filter((t) => t.cohorts.some((c) => aioRelevantCohorts.includes(c)));
  const ddio = DDIO_FLAGS;
  const rsio = RSIO_FLAGS;

  const confirmedCount = scoring ? [...aio, ...ddio, ...rsio].filter((f) => effectiveConfirmed(f.id)).length : 0;

  return (
    <div className="mt-3 border-t border-slate-200 dark:border-slate-700 pt-3">
      {/* Toggle header */}
      <div className="w-full flex items-center justify-between gap-2">
        <button
          onClick={() => hasRun && setOpen((v) => !v)}
          className={`flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider transition-colors ${
            hasRun
              ? "text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer"
              : "text-slate-400 dark:text-slate-500 cursor-default"
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          SIA Structured Findings
          {hasRun && confirmedCount > 0 && (
            <Badge className="ml-1 bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300 text-xs px-1.5 py-0">
              {confirmedCount} confirmed
            </Badge>
          )}
        </button>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          {hasRun && (
            <button
              onClick={() => setOpen((v) => !v)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
            >
              {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          )}
          <div
            role="button"
            tabIndex={0}
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              runAnalysis(e);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                runAnalysis(e);
              }
            }}
            style={{
              height: '24px',
              padding: '0 8px',
              fontSize: '12px',
              fontWeight: '500',
              borderRadius: '6px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              border: hasRun ? '1px solid #cbd5e1' : '0',
              backgroundColor: hasRun ? 'transparent' : '#4f46e5',
              color: hasRun ? '#475569' : '#ffffff',
              cursor: 'pointer',
              transition: 'all 0.2s',
              zIndex: 50,
              position: 'relative',
              userSelect: 'none',
            }}
            onMouseEnter={(e) => {
              if (!hasRun) e.currentTarget.style.backgroundColor = '#4338ca';
              else e.currentTarget.style.backgroundColor = '#f1f5f9';
            }}
            onMouseLeave={(e) => {
              if (!hasRun) e.currentTarget.style.backgroundColor = '#4f46e5';
              else e.currentTarget.style.backgroundColor = 'transparent';
            }}
          >
            {hasRun ? (
              <><RefreshCw className="w-3 h-3" /> Re-run</>
            ) : (
              <><Play className="w-3 h-3" /> Run SIA Analysis</>
            )}
          </div>
        </div>
      </div>

      {!hasRun && (
        <p className="mt-2 text-xs text-slate-400 dark:text-slate-500 italic">
          No SIA analysis run yet. Click "Run SIA Analysis" to score this platform.
        </p>
      )}

      {hasRun && open && (
        <div className="mt-3 space-y-4">
          {/* Algorithm notice */}
          <div className="flex items-start gap-2 p-2 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-700 rounded-lg">
            <Info className="w-3.5 h-3.5 text-indigo-500 flex-shrink-0 mt-0.5" />
            <div className="text-xs text-indigo-700 dark:text-indigo-300 space-y-1">
              <p>
                Flags are algorithmically scored using API pressure, ASM regulation quality, detected signals, and platform demographics.
                Scores ≥ {CONFIRM_THRESHOLD} are auto-confirmed. <strong>Scorers can check or uncheck any flag.</strong>
              </p>
              {assessmentScores && (assessmentScores.aeaTotal != null || assessmentScores.aisTotal != null || assessmentScores.spiTotal != null) && (
                <p className="font-semibold text-indigo-600 dark:text-indigo-400">
                  ✓ Linked assessment CAS scores included — AEA: {assessmentScores.aeaTotal ?? "—"} · AIS: {assessmentScores.aisTotal ?? "—"} · SPI: {assessmentScores.spiTotal ?? "—"}
                </p>
              )}
            </div>
          </div>

          {/* ALL-LOW banner — AER exemption mandatory */}
          {allFlagsLow && !aerHoldSubmitted && (
            <div className="flex items-start gap-2 p-3 bg-amber-50 dark:bg-amber-900/20 border-2 border-amber-400 dark:border-amber-600 rounded-lg">
              <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
              <div className="flex-1 space-y-2">
                <p className="text-xs font-bold text-amber-700 dark:text-amber-300 uppercase tracking-wide">
                  AER Exemption Required
                </p>
                <p className="text-xs text-amber-700 dark:text-amber-400">
                  All SIA flags scored <strong>Low</strong> for <strong>{platform}</strong>. An AER (Assessment Exemption Record) must be applied and this report will be held for mandatory Authority sign-off before the assessment can be completed.
                </p>
                <button
                  onClick={() => { setAerMode(true); setOpen(true); }}
                  className="px-3 py-1.5 rounded text-xs font-semibold bg-amber-500 hover:bg-amber-600 text-white transition-colors"
                >
                  <MinusCircle className="w-3 h-3 inline mr-1" />
                  Apply AER Exemption Now
                </button>
              </div>
            </div>
          )}

          {/* AER hold confirmed state */}
          {aerHoldSubmitted && (
            <div className="flex items-start gap-2 p-3 bg-rose-50 dark:bg-rose-900/20 border-2 border-rose-400 dark:border-rose-600 rounded-lg">
              <Lock className="w-4 h-4 text-rose-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-rose-700 dark:text-rose-300 uppercase tracking-wide">
                  Assessment Held — Pending Authority Sign-Off
                </p>
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                  This SIA report has been submitted under AER Mode B (Exempt). An Authority must manually review and sign off before this assessment can proceed to completion.
                </p>
              </div>
            </div>
          )}

          {/* AER exemption toggle (manual, always available) */}
          {!allFlagsLow && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setAerMode((v) => !v)}
                className={`px-2 py-1 rounded text-xs font-semibold border transition-colors ${
                  aerMode
                    ? "bg-amber-100 border-amber-400 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300"
                    : "border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-400 hover:border-amber-400"
                }`}
              >
                <MinusCircle className="w-3 h-3 inline mr-1" />
                {aerMode ? "AER Exemption Active" : "Apply AER Exemption"}
              </button>
              {aerMode && (
                <span className="text-xs text-amber-600 dark:text-amber-400">Document reason below — exemption must never be silent</span>
              )}
            </div>
          )}

          {/* AER form — shown when aerMode active (all-low mandatory or manual) */}
          {aerMode && !aerHoldSubmitted && (
            <div className="space-y-2 p-2 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-lg">
              <select
                value={aerCategory}
                onChange={(e) => setAerCategory(e.target.value)}
                className="w-full text-xs border border-amber-300 dark:border-amber-700 rounded-lg px-2 py-1.5 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
              >
                <option value="">Select AER category…</option>
                {AER_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.label}>{c.label}</option>
                ))}
              </select>
              <Textarea
                placeholder="Justification for AER exemption (required)…"
                value={aerJustification}
                onChange={(e) => setAerJustification(e.target.value)}
                className="text-xs min-h-[60px]"
              />
              {allFlagsLow && (
                <button
                  onClick={submitAERHold}
                  disabled={aerHoldLoading || !aerJustification.trim() || !aerCategory}
                  className="w-full py-1.5 rounded text-xs font-semibold bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white transition-colors flex items-center justify-center gap-1"
                >
                  <ClipboardCheck className="w-3 h-3" />
                  {aerHoldLoading ? "Submitting…" : "Submit & Hold for Authority Review"}
                </button>
              )}
            </div>
          )}

          {!aerMode && !aerHoldSubmitted && (
            <>
              {/* AIO */}
              {aio.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-violet-700 dark:text-violet-400 flex items-center gap-1">
                    <Users className="w-3 h-3" /> AIO — Age-Based Impact Triggers
                  </p>
                  {[...aio]
                    .sort((a, b) => (scoring?.scores[b.id] ?? 0) - (scoring?.scores[a.id] ?? 0))
                    .map((f) => (
                      <HarmCard
                        key={f.id}
                        flag={f}
                        domain="AIO"
                        confirmed={effectiveConfirmed(f.id)}
                        score={scoring?.scores[f.id] ?? 0}
                        severity={scoring?.severity[f.id] ?? "low"}
                        onToggle={toggleFlag}
                      />
                    ))}
                </div>
              )}

              {/* DDIO */}
              {ddio.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-orange-700 dark:text-orange-400 flex items-center gap-1">
                    <Flag className="w-3 h-3" /> DDIO — Digital Divide Flags
                  </p>
                  {[...ddio]
                    .sort((a, b) => (scoring?.scores[b.id] ?? 0) - (scoring?.scores[a.id] ?? 0))
                    .map((f) => (
                      <HarmCard
                        key={f.id}
                        flag={f}
                        domain="DDIO"
                        confirmed={effectiveConfirmed(f.id)}
                        score={scoring?.scores[f.id] ?? 0}
                        severity={scoring?.severity[f.id] ?? "low"}
                        onToggle={toggleFlag}
                      />
                    ))}
                </div>
              )}

              {/* RSIO */}
              {rsio.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-rose-700 dark:text-rose-400 flex items-center gap-1">
                    <ShieldAlert className="w-3 h-3" /> RSIO — Racialized Structural Risk Flags
                  </p>
                  {[...rsio]
                    .sort((a, b) => (scoring?.scores[b.id] ?? 0) - (scoring?.scores[a.id] ?? 0))
                    .map((f) => (
                      <HarmCard
                        key={f.id}
                        flag={f}
                        domain="RSIO"
                        confirmed={effectiveConfirmed(f.id)}
                        score={scoring?.scores[f.id] ?? 0}
                        severity={scoring?.severity[f.id] ?? "low"}
                        onToggle={toggleFlag}
                      />
                    ))}
                </div>
              )}
            </>
          )}

          <p className="text-xs text-slate-400 dark:text-slate-500 flex items-center gap-1">
            <FileText className="w-3 h-3" />
            SIA findings are appended to the assessment report. They do not modify ASM, API, or CAS scores.
          </p>
        </div>
      )}
    </div>
  );
}