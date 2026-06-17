/*
 * C.A.S. ENTERPRISE ENGINE (V4.0)
 * Upload → Parse → Map → Normalize → Compute → Output
 * Lower = Better
 */

// =====================================================
// SECTION 1: FORMAT DETECTION + PARSING
// =====================================================

export function detectFormat(fileContent) {
  const trimmed = (fileContent || "").trim();
  if (!trimmed) throw new Error("Empty file");
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) return "json";
  if (trimmed.includes(",")) return "csv";
  return "unknown";
}

function parseJSON(fileContent) {
  return JSON.parse(fileContent);
}

function parseCSV(fileContent) {
  const lines = fileContent.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) throw new Error("CSV must contain at least a header and one row");
  const headers = lines[0].split(",").map((h) => h.trim());
  const values = lines[1].split(",").map((v) => v.trim());
  const obj = {};
  headers.forEach((h, i) => {
    const num = parseFloat(values[i]);
    obj[h] = Number.isFinite(num) ? num : values[i];
  });
  return obj;
}

export function parseFile(fileContent) {
  const format = detectFormat(fileContent);
  if (format === "json") return parseJSON(fileContent);
  if (format === "csv") return parseCSV(fileContent);
  throw new Error("Unsupported file format");
}

// =====================================================
// SECTION 2: FLEXIBLE MAPPING ENGINE
// =====================================================

export function mapMetrics(raw) {
  const r = raw || {};
  return {
    avgSessionTime: r.avgSessionTime ?? r.session_time ?? r.avg_time ?? 10,
    completionRate: r.completionRate ?? r.completion_rate ?? r.success_rate ?? 0.7,
    stepsPerTask: r.stepsPerTask ?? r.steps ?? r.task_steps ?? 6,
    notificationsPerHour: r.notificationsPerHour ?? r.notifications ?? r.alerts_per_hour ?? 4,
    taskSwitchingRate: r.taskSwitchingRate ?? r.switching_rate ?? r.context_switch_rate ?? 0.5,
    interruptionsRate: r.interruptionsRate ?? r.interruptions ?? r.disruption_rate ?? 0.5,
    totalUsers: r.totalUsers ?? r.users ?? r.user_count ?? 1000,
    diversityIndex: r.diversityIndex ?? r.diversity ?? r.user_diversity ?? 0.6,
  };
}

// =====================================================
// SECTION 3: NORMALIZATION + VARIABLE ENGINE
// =====================================================

function normalize(value, max) {
  return Math.min(1, Math.max(0, value / max));
}

function computeAL(m) {
  return Math.min(1,
    normalize(m.stepsPerTask, 12) * 0.3 +
    m.taskSwitchingRate * 0.3 +
    normalize(m.avgSessionTime, 20) * 0.2 +
    m.interruptionsRate * 0.2
  );
}

function computeEI(m) {
  return Math.min(1,
    normalize(m.notificationsPerHour, 10) * 0.6 +
    m.interruptionsRate * 0.4
  );
}

function computeCS(m) {
  return Math.min(1,
    normalize(m.avgSessionTime, 20) * 0.5 +
    normalize(m.stepsPerTask, 12) * 0.5
  );
}

function computeDI(m) {
  const scaleImpact = Math.min(0.2, m.totalUsers / 100000);
  return Math.min(1, (1 - m.diversityIndex) + scaleImpact);
}

function computeAB(m) {
  return Math.min(1,
    normalize(m.stepsPerTask, 12) * 0.5 +
    (1 - m.completionRate) * 0.5
  );
}

// =====================================================
// SECTION 4: SYSTEM PROFILE BLEND
// =====================================================

import { SYSTEM_PROFILES } from "./enterpriseSystemProfiles";

function blendWithProfile(vars, profileName) {
  if (!profileName || !SYSTEM_PROFILES[profileName]) return vars;
  const p = SYSTEM_PROFILES[profileName];
  // 70% computed signal, 30% domain baseline
  const blend = (a, b) => Math.min(1, Math.max(0, a * 0.7 + b * 0.3));
  return {
    AL: blend(vars.AL, p.AL),
    EI: blend(vars.EI, p.EI),
    CS: blend(vars.CS, p.CS),
    DI: blend(vars.DI, p.DI),
    AB: blend(vars.AB, p.AB),
  };
}

// =====================================================
// SECTION 5: CAS ENGINE
// =====================================================

export function runCAS(metrics, profileName) {
  const baseVars = {
    AL: computeAL(metrics),
    EI: computeEI(metrics),
    CS: computeCS(metrics),
    DI: computeDI(metrics),
    AB: computeAB(metrics),
  };
  const v = blendWithProfile(baseVars, profileName);

  const ASM = 100 * (0.30 * v.AL + 0.30 * v.EI + 0.40 * v.CS);
  const SIA = 100 * (0.60 * v.DI + 0.40 * v.AB);
  const CAS = 0.65 * ASM + 0.35 * SIA;

  let tier;
  if (CAS <= 20) tier = "Platinum";
  else if (CAS <= 35) tier = "Gold";
  else if (CAS <= 55) tier = "Silver";
  else if (CAS <= 75) tier = "Certified";
  else tier = "High Risk";

  return {
    CAS_Score: Number(CAS.toFixed(2)),
    Tier: tier,
    ASM_Score: Number(ASM.toFixed(2)),
    SIA_Score: Number(SIA.toFixed(2)),
    Variables: {
      AL: Number(v.AL.toFixed(3)),
      EI: Number(v.EI.toFixed(3)),
      CS: Number(v.CS.toFixed(3)),
      DI: Number(v.DI.toFixed(3)),
      AB: Number(v.AB.toFixed(3)),
    },
    Profile: profileName || null,
  };
}

// =====================================================
// SECTION 6: FULL PIPELINE (client-side, no DB writes)
// =====================================================

export function runCASPipeline({ fileContent, profileName }) {
  const parsed = parseFile(fileContent);
  const metrics = mapMetrics(parsed);
  const result = runCAS(metrics, profileName);
  return { parsed, metrics, result };
}

export const TIER_COLORS = {
  Platinum: "bg-cyan-100 text-cyan-800 border-cyan-200",
  Gold: "bg-amber-100 text-amber-800 border-amber-200",
  Silver: "bg-slate-200 text-slate-800 border-slate-300",
  Certified: "bg-emerald-100 text-emerald-800 border-emerald-200",
  "High Risk": "bg-red-100 text-red-800 border-red-200",
};