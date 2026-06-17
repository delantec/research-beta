/*
 * Shared content library for the Enterprise Detailed Report
 * — metric definitions, tier definitions, and narrative generators.
 * Used by both the on-screen detail page and the PDF exporter.
 */

export const METRIC_DEFINITIONS = {
  AL: {
    name: "Attention Load (AL)",
    short: "Cognitive demand placed on the user",
    long:
      "Attention Load measures the cognitive demand a system places on its users. It reflects the density of stimuli, the complexity of tasks, and the mental effort required to navigate the experience. High AL scores indicate that the system requires sustained, effortful focus — often due to dense interfaces, frequent context switches, or complex multi-step flows.",
    lowMeans: "Light cognitive load. Users can engage briefly without depleting attention reserves.",
    highMeans: "Heavy cognitive load. Users must invest significant mental effort to operate the system.",
  },
  EI: {
    name: "Exposure Intensity (EI)",
    short: "Engagement-extracting design and feed pressure",
    long:
      "Exposure Intensity measures how aggressively the system pulls users back in or extends their session beyond their original intent. It captures notification frequency, autoplay behavior, infinite feeds, and other engagement-extracting design patterns. High EI is closely tied to attention capture and compulsive use.",
    lowMeans: "The system respects user intent and does not aggressively re-engage.",
    highMeans: "The system uses strong pulls (notifications, autoplay, feeds) to extend sessions.",
  },
  CS: {
    name: "Cognitive Safeguard Deficit (CS)",
    short: "Lack of breaks, friction, and opt-outs",
    long:
      "Cognitive Safeguard Deficit measures the absence of protective design — breaks, time-out prompts, opt-outs, friction, and visible session controls. A high CS score means the system lacks the structural safeguards users need to disengage or pace themselves.",
    lowMeans: "The system provides strong safeguards: breaks, controls, easy disengagement.",
    highMeans: "The system lacks safeguards. Disengaging is hard or invisible.",
  },
  DI: {
    name: "Disparity Index (DI)",
    short: "Accessibility and equity gaps across user groups",
    long:
      "Disparity Index measures how unevenly the system serves different user groups — across accessibility, language, device, literacy, and socioeconomic dimensions. A high DI score indicates that some users face significantly worse experiences or are effectively excluded.",
    lowMeans: "The experience is broadly equitable across user groups.",
    highMeans: "Significant equity or accessibility gaps exist between user groups.",
  },
  AB: {
    name: "Access Burden (AB)",
    short: "Login walls, paywalls, and navigation friction",
    long:
      "Access Burden measures the friction users face to reach core functionality — login walls, paywalls, mandatory registration, cookie gates, and navigation depth. A high AB score indicates the system gatekeeps its core value.",
    lowMeans: "Users can reach core value with minimal friction.",
    highMeans: "Heavy gatekeeping: logins, paywalls, or deep navigation block access.",
  },
};

export const TIER_DEFINITIONS = {
  Platinum: {
    label: "Platinum",
    range: "CAS ≤ 20",
    description:
      "Exemplary attentional design. The system actively protects user cognition, minimizes extraction pressure, and treats user attention as a finite, respected resource.",
  },
  Gold: {
    label: "Gold",
    range: "CAS 21–35",
    description:
      "Strong attentional design with minor areas for refinement. The system is well-aligned with C.A.S. principles and demonstrates responsible attentional stewardship.",
  },
  Silver: {
    label: "Silver",
    range: "CAS 36–55",
    description:
      "Adequate baseline. Several design choices warrant review. The system meets minimum thresholds but has meaningful opportunities to reduce attentional and equity burden.",
  },
  Certified: {
    label: "Certified",
    range: "CAS 56–75",
    description:
      "Meets the minimum threshold for certification but exhibits notable attentional or equity concerns that should be addressed in the next iteration.",
  },
  "High Risk": {
    label: "High Risk",
    range: "CAS > 75",
    description:
      "Does not meet C.A.S. minimum standards. The system exhibits significant attentional extraction or equity concerns. Remediation is required before certification can be considered.",
  },
};

export const SCORE_BANDS = [
  { max: 0.2, label: "Very Low", tone: "excellent" },
  { max: 0.4, label: "Low", tone: "good" },
  { max: 0.6, label: "Moderate", tone: "neutral" },
  { max: 0.8, label: "High", tone: "concern" },
  { max: 1.0, label: "Very High", tone: "critical" },
];

export function bandForVariable(value) {
  for (const b of SCORE_BANDS) if (value <= b.max) return b;
  return SCORE_BANDS[SCORE_BANDS.length - 1];
}

export function bandForCAS(cas) {
  if (cas <= 20) return { label: "Excellent", tone: "excellent" };
  if (cas <= 35) return { label: "Strong", tone: "good" };
  if (cas <= 55) return { label: "Adequate", tone: "neutral" };
  if (cas <= 75) return { label: "Marginal", tone: "concern" };
  return { label: "Below Standard", tone: "critical" };
}

export function variableNarrative(key, value) {
  const def = METRIC_DEFINITIONS[key];
  const band = bandForVariable(value);
  const pct = Math.round(value * 100);
  const interpretation =
    value <= 0.4
      ? def.lowMeans
      : value >= 0.6
      ? def.highMeans
      : "The system shows mixed signals on this dimension — some protective design is present, but meaningful pressure points remain.";
  return {
    key,
    name: def.name,
    short: def.short,
    long: def.long,
    value,
    percent: pct,
    band: band.label,
    tone: band.tone,
    interpretation,
  };
}

export function compositeNarrative(scores) {
  const casBand = bandForCAS(scores.CAS_Score);
  return {
    cas: {
      value: scores.CAS_Score,
      band: casBand.label,
      tone: casBand.tone,
      description:
        "The Composite Attentional Score (CAS) is the system's overall C.A.S. rating. It is a weighted blend of the Attentional Stewardship Measure (65%) and the Societal Impact Assessment (35%). Lower scores indicate better attentional and equity outcomes.",
    },
    asm: {
      value: scores.ASM_Score,
      description:
        "The Attentional Stewardship Measure (ASM) captures how the system treats its users' attention. It combines Attention Load (30%), Exposure Intensity (30%), and Cognitive Safeguard Deficit (40%).",
    },
    sia: {
      value: scores.SIA_Score,
      description:
        "The Societal Impact Assessment (SIA) captures the broader equity and accessibility footprint of the system. It combines the Disparity Index (60%) and Access Burden (40%).",
    },
  };
}

export function executiveSummary({ orgName, systemName, scores, tier, reasoning }) {
  const tierDef = TIER_DEFINITIONS[tier] || {};
  const intro = `${orgName || "The organization"} submitted ${systemName || "the system under review"} for C.A.S. Enterprise evaluation. The evaluation produced a composite CAS score of ${scores.CAS_Score} (${tierDef.label || tier} tier).`;
  const tierExplain = tierDef.description || "";
  const evidence = reasoning
    ? `Analytical reasoning: ${reasoning}`
    : "Reasoning narrative was not provided for this run.";
  return [intro, tierExplain, evidence].filter(Boolean).join(" ");
}

export function recommendations(variables) {
  const recs = [];
  const entries = Object.entries(variables).sort((a, b) => b[1] - a[1]);
  for (const [key, value] of entries) {
    if (value < 0.5) continue;
    const def = METRIC_DEFINITIONS[key];
    if (!def) continue;
    let rec;
    switch (key) {
      case "AL":
        rec = "Reduce cognitive load by simplifying task flows, lowering step counts, and minimizing context switches.";
        break;
      case "EI":
        rec = "Soften engagement-extracting patterns: reduce notification frequency, disable autoplay by default, and add visible session boundaries.";
        break;
      case "CS":
        rec = "Introduce structural safeguards: explicit break prompts, easy exit affordances, transparent session timers, and user-controlled pacing.";
        break;
      case "DI":
        rec = "Address equity gaps through accessibility audits, multilingual coverage, low-bandwidth support, and inclusive content design.";
        break;
      case "AB":
        rec = "Reduce access burden by lowering login/paywall barriers for core value, flattening navigation, and clarifying onboarding paths.";
        break;
      default:
        rec = `Review ${def.name} — current score is elevated.`;
    }
    recs.push({ key, name: def.name, value, recommendation: rec });
  }
  if (recs.length === 0) {
    recs.push({
      key: "general",
      name: "Maintain Standards",
      value: 0,
      recommendation:
        "All measured variables are within acceptable bounds. Continue periodic re-assessment to maintain compliance.",
    });
  }
  return recs;
}