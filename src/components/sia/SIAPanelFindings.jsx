/**
 * SIAPanelFindings — Reusable SIA structured findings block
 * Attaches to ANY platform panel (social media or website).
 *
 * Rules:
 * - Never modifies ASM or CAS scores
 * - Writes only to its own results object
 * - No demographic data collection, no ML inference
 * - All flags are rule-based and evidence-triggered only
 * - HPA must be complete before TRE fixes can generate
 * - AER exemptions must be documented — never silent
 */
import React, { useState, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Users, Flag, ShieldAlert, Wrench, ChevronDown, ChevronUp,
  MinusCircle, CheckCircle2, AlertTriangle, FileText
} from "lucide-react";
import { AIO_TRIGGERS, DDIO_FLAGS, RSIO_FLAGS, AER_CATEGORIES, AER_SCOPES } from "@/lib/siaRegistry";

// ── Derive applicable flags from platform API score ──────────────────────────
function deriveApplicableFlags(platform, apiScore) {
  // DDIO flags — always potentially applicable to social/digital systems
  const ddio = DDIO_FLAGS.filter(() => true);

  // AIO flags — based on known platform demographics
  const youthPlatforms = ["TikTok", "Instagram", "Threads", "Bluesky", "X"];
  const olderPlatforms = ["Facebook", "YouTube", "Reddit"];
  const allAgePlatforms = ["Website"];
  let aioRelevantCohorts = ["working_age_adults", "young_adults"];
  if (youthPlatforms.includes(platform)) aioRelevantCohorts = [...aioRelevantCohorts, "children", "adolescents"];
  if (olderPlatforms.includes(platform)) aioRelevantCohorts = [...aioRelevantCohorts, "older_adults"];
  if (allAgePlatforms.includes(platform)) aioRelevantCohorts = ["children", "adolescents", "working_age_adults", "young_adults", "older_adults"];

  const aio = AIO_TRIGGERS.filter((t) => t.cohorts.some((c) => aioRelevantCohorts.includes(c)));

  // RSIO — high API score raises structural risk
  const rsio = apiScore >= 40 ? RSIO_FLAGS : RSIO_FLAGS.slice(0, 2);

  return { aio, ddio, rsio };
}

// ── Auto-confirm flags based on scores ───────────────────────────────────────
// Returns a map of { flagId: true } for flags that should be pre-confirmed
function autoConfirmFlags(aio, ddio, rsio, apiScore, asmScore) {
  const confirmed = {};

  // AIO: confirm all relevant AIO flags when API > 40 (moderate pressure on age-vulnerable users)
  if (apiScore >= 40) {
    aio.forEach((f) => { confirmed[f.id] = true; });
  } else if (apiScore >= 20) {
    // Low pressure: only confirm first two AIO flags
    aio.slice(0, 2).forEach((f) => { confirmed[f.id] = true; });
  }

  // DDIO: confirm structural/access flags when API > 30 (digital divide risk at any moderate pressure)
  if (apiScore >= 30) {
    ddio.forEach((f) => { confirmed[f.id] = true; });
  } else if (apiScore >= 10) {
    ddio.slice(0, 3).forEach((f) => { confirmed[f.id] = true; });
  }

  // RSIO: confirm when API > 50 or ASM score is low (< 40 = weak regulation = higher structural risk)
  const asmLow = asmScore !== undefined && asmScore < 40;
  if (apiScore >= 50 || asmLow) {
    rsio.forEach((f) => { confirmed[f.id] = true; });
  } else if (apiScore >= 30) {
    rsio.slice(0, 2).forEach((f) => { confirmed[f.id] = true; });
  }

  return confirmed;
}

// ── TRE fix generator — rule-based, not ML ───────────────────────────────────
function generateTREFixes(flag, domain) {
  const fixes = {
    "AIO-A1": {
      l1: "Remove urgency language; replace punitive streak mechanics with positive encouragement.",
      l2: "Implement grace periods and notification opt-outs for all social pressure features.",
      l3: "Establish youth digital wellbeing governance review for all gamification releases.",
    },
    "AIO-A2": {
      l1: "Add grace periods and recovery windows for all deadline-based interactions.",
      l2: "Provide proxy and mediated access pathways for users with limited time autonomy.",
      l3: "Mandate adult mediation options in product governance policy for under-18 users.",
    },
    "AIO-O1": {
      l1: "Simplify interface density; implement progressive disclosure and state persistence.",
      l2: "Provide guided task flows with contextual prompts and session memory.",
      l3: "Commission accessibility audit for cognitive load across key user journeys.",
    },
    "AIO-O2": {
      l1: "Extend session timeouts; add configurable timer warnings before auto-logout.",
      l2: "Allow user-adjustable speed settings for confirmations and navigation.",
      l3: "Adopt WCAG 2.2 timing-adjustable requirements across platform standards.",
    },
    "AIO-Y1": {
      l1: "Add opt-out controls for after-hours alerts; build do-not-disturb scheduling.",
      l2: "Enforce notification rate limits; provide clear disengagement pathways.",
      l3: "Establish platform-level off-hours communication policies with enforcement mechanisms.",
    },
    "DD-1A": {
      l1: "Provide offline-capable core functions or non-digital equivalents.",
      l2: "Partner with community access points (libraries, kiosks) for offline access.",
      l3: "Mandate digital equity review before deploying digital-only compliance workflows.",
    },
    "DD-1B": {
      l1: "Implement a low-bandwidth/lite mode for all high-frequency content.",
      l2: "Optimize asset delivery for rural and mobile network conditions.",
      l3: "Set bandwidth efficiency standards in engineering governance policy.",
    },
    "DD-1C": {
      l1: "Ensure full functionality on mobile, tablet, and desktop without app installation.",
      l2: "Provide web-based fallback for all device-specific features.",
      l3: "Include device accessibility in product launch approval checklist.",
    },
    "DD-2A": {
      l1: "Add contextual tooltips, guided onboarding, and simplified task pathways.",
      l2: "Provide in-platform help desk and human support escalation paths.",
      l3: "Conduct regular digital literacy gap assessments with underserved user groups.",
    },
    "DD-2B": {
      l1: "Rewrite key UI text at plain-language reading levels (Grade 8 or below).",
      l2: "Provide multilingual support and translation for core functions.",
      l3: "Adopt plain-language standards in content governance policy.",
    },
    "DD-2C": {
      l1: "Implement session state persistence and visible progress indicators.",
      l2: "Add save-and-resume capability for all multi-step processes.",
      l3: "Set UX memory-load standards in design system governance.",
    },
    "DD-3A": {
      l1: "Replace automatic penalties with human-reviewed escalation workflows.",
      l2: "Add appeals pathways and mandatory grace periods before sanctions apply.",
      l3: "Establish a penalty review board with appeals jurisdiction.",
    },
    "DD-3B": {
      l1: "Design benefit realization pathways accessible without surplus resources.",
      l2: "Provide resource-matched support options (e.g., assisted completion).",
      l3: "Commission equity impact assessment before all major feature releases.",
    },
    "DD-3C": {
      l1: "Isolate system failure consequences; prevent cascade to linked systems.",
      l2: "Implement failure notification protocols and recovery bridging.",
      l3: "Mandate inter-system impact review in governance before deployment.",
    },
    "RSIO-R1": {
      l1: "Consolidate multi-step compliance into single, streamlined workflows.",
      l2: "Assign case navigation support for users in high-bureaucratic-density contexts.",
      l3: "Commission structural audit for over-representation of institutional burdens.",
    },
    "RSIO-R2": {
      l1: "Balance monitoring functions with equally prominent assistance features.",
      l2: "Add discretion and human override mechanisms to automated compliance tools.",
      l3: "Establish independent oversight for surveillance-weighted algorithmic decisions.",
    },
    "RSIO-R3": {
      l1: "Add in-person or human-assisted alternatives alongside digital channels.",
      l2: "Partner with community organizations for localized access support.",
      l3: "Mandate geographic and demographic access audits annually.",
    },
    "RSIO-R4": {
      l1: "Replace automated penalty escalation with human-reviewed decision gates.",
      l2: "Implement penalty caps and cross-system propagation controls.",
      l3: "Establish independent penalty review authority with override powers.",
    },
  };
  return fixes[flag.id] || {
    l1: "Review design for structural barriers and implement accessible alternatives.",
    l2: "Provide human-mediated support pathways for affected user groups.",
    l3: "Commission independent equity review and establish governance accountability.",
  };
}

// ── Sub-components ────────────────────────────────────────────────────────────
function HarmCard({ flag, domain, confirmed, onToggle, showTRE }) {
  const [open, setOpen] = useState(confirmed); // auto-open when pre-confirmed
  const hpa = flag.hpa;

  // When confirmed status changes from outside (auto-confirm), auto-open
  useEffect(() => {
    if (confirmed) setOpen(true);
  }, [confirmed]);
  const tre = showTRE ? generateTREFixes(flag, domain) : null;

  const domainColors = {
    AIO: "border-violet-200 dark:border-violet-700 bg-violet-50 dark:bg-violet-900/20",
    DDIO: "border-orange-200 dark:border-orange-700 bg-orange-50 dark:bg-orange-900/20",
    RSIO: "border-rose-200 dark:border-rose-700 bg-rose-50 dark:bg-rose-900/20",
  };
  const badgeColors = {
    AIO: "bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300",
    DDIO: "bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300",
    RSIO: "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300",
  };

  return (
    <div className={`border rounded-lg text-xs overflow-hidden ${domainColors[domain]}`}>
      <div className="flex items-center gap-2 p-2">
        <button
          onClick={() => onToggle(flag.id)}
          className={`w-4 h-4 rounded border-2 flex-shrink-0 transition-colors ${
            confirmed
              ? "bg-indigo-600 border-indigo-600"
              : "border-slate-400 dark:border-slate-500"
          }`}
        >
          {confirmed && <CheckCircle2 className="w-3 h-3 text-white" />}
        </button>
        <span className={`px-1.5 py-0.5 rounded font-mono font-bold text-xs flex-shrink-0 ${badgeColors[domain]}`}>{flag.id}</span>
        <span className="font-semibold text-slate-700 dark:text-slate-200 flex-1 min-w-0 truncate">{flag.label}</span>
        {confirmed && (
          <button onClick={() => setOpen((v) => !v)} className="text-slate-400 hover:text-slate-600 flex-shrink-0">
            {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>

      {confirmed && open && (
        <div className="px-3 pb-3 space-y-2 border-t border-current/10">
          {/* HPA */}
          {hpa && (
            <div className="mt-2 space-y-1">
              <p className="font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-xs">Harm Pathway (HPA)</p>
              <p><span className="font-semibold">Design Feature:</span> {hpa.design_feature}</p>
              <p><span className="font-semibold">Structural Vulnerability:</span> {hpa.structural_vulnerability}</p>
              <p><span className="font-semibold">Likely Harm:</span> {hpa.likely_harm_outcome}</p>
            </div>
          )}
          {/* TRE fixes — only shown when HPA is present */}
          {tre && hpa && (
            <div className="mt-2 space-y-1 border-t border-current/10 pt-2">
              <p className="font-bold text-teal-600 dark:text-teal-400 uppercase tracking-wider text-xs flex items-center gap-1">
                <Wrench className="w-3 h-3" /> TRE Remediation Fixes
              </p>
              {tre.l1 && <p><span className="font-semibold text-teal-700 dark:text-teal-300">L1 (Design):</span> {tre.l1}</p>}
              {tre.l2 && <p><span className="font-semibold text-blue-600 dark:text-blue-400">L2 (Structural):</span> {tre.l2}</p>}
              {tre.l3 && <p><span className="font-semibold text-purple-600 dark:text-purple-400">L3 (Governance):</span> {tre.l3}</p>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Main exported component ───────────────────────────────────────────────────
export default function SIAPanelFindings({ platform, apiScore, asmScore, onChange }) {
  const [open, setOpen] = useState(true);
  const [aerMode, setAerMode] = useState(false);
  const [aerJustification, setAerJustification] = useState("");
  const [aerCategory, setAerCategory] = useState("");

  const { aio, ddio, rsio } = deriveApplicableFlags(platform, apiScore);

  // Auto-confirm flags based on current scores — re-runs whenever scores change
  const [confirmedFlags, setConfirmedFlags] = useState(() =>
    autoConfirmFlags(aio, ddio, rsio, apiScore ?? 0, asmScore)
  );

  useEffect(() => {
    const { aio: a, ddio: d, rsio: r } = deriveApplicableFlags(platform, apiScore ?? 0);
    setConfirmedFlags(autoConfirmFlags(a, d, r, apiScore ?? 0, asmScore));
  }, [apiScore, asmScore, platform]);

  const toggleFlag = (id) => {
    setConfirmedFlags((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      // Bubble up to parent if provided
      onChange?.({
        confirmed_flags: Object.keys(next).filter((k) => next[k]),
        aer_mode: aerMode,
        aer_justification: aerJustification,
        aer_category: aerCategory,
      });
      return next;
    });
  };

  const confirmedCount = Object.values(confirmedFlags).filter(Boolean).length;

  return (
    <div className="mt-3 border-t border-slate-200 dark:border-slate-700 pt-3">
      {/* Toggle header */}
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
      >
        <span className="flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5" />
          SIA Structured Findings
          {confirmedCount > 0 && (
            <Badge className="ml-1 bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300 text-xs px-1.5 py-0">{confirmedCount} confirmed</Badge>
          )}
        </span>
        {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
      </button>

      {open && (
        <div className="mt-3 space-y-4">
          {/* Ethics notice */}
          <p className="text-xs text-slate-400 dark:text-slate-500 italic">
            Check each flag that is evidence-triggered for this platform. Checked flags expand the Harm Pathway (HPA) and TRE remediation fixes. SIA findings do not affect ASM or CAS scores.
          </p>

          {/* AER exemption toggle */}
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

          {aerMode && (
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
            </div>
          )}

          {!aerMode && (
            <>
              {/* AIO */}
              {aio.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-violet-700 dark:text-violet-400 flex items-center gap-1">
                    <Users className="w-3 h-3" /> AIO — Age-Based Impact Triggers
                  </p>
                  {aio.map((f) => (
                    <HarmCard
                      key={f.id}
                      flag={f}
                      domain="AIO"
                      confirmed={!!confirmedFlags[f.id]}
                      onToggle={toggleFlag}
                      showTRE={!!confirmedFlags[f.id]}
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
                  {ddio.map((f) => (
                    <HarmCard
                      key={f.id}
                      flag={f}
                      domain="DDIO"
                      confirmed={!!confirmedFlags[f.id]}
                      onToggle={toggleFlag}
                      showTRE={!!confirmedFlags[f.id]}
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
                  {rsio.map((f) => (
                    <HarmCard
                      key={f.id}
                      flag={f}
                      domain="RSIO"
                      confirmed={!!confirmedFlags[f.id]}
                      onToggle={toggleFlag}
                      showTRE={!!confirmedFlags[f.id]}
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