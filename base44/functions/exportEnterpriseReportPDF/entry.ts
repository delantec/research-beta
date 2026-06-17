import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { jsPDF } from 'npm:jspdf@2.5.2';

const METRIC_DEFINITIONS = {
  AL: {
    name: "Attention Load (AL)",
    long: "Attention Load measures the cognitive demand a system places on its users. It reflects the density of stimuli, the complexity of tasks, and the mental effort required to navigate the experience. High AL scores indicate that the system requires sustained, effortful focus.",
    low: "Light cognitive load. Users can engage briefly without depleting attention reserves.",
    high: "Heavy cognitive load. Users must invest significant mental effort to operate the system.",
  },
  EI: {
    name: "Exposure Intensity (EI)",
    long: "Exposure Intensity measures how aggressively the system pulls users back in or extends their session beyond their original intent. It captures notification frequency, autoplay behavior, infinite feeds, and other engagement-extracting design patterns.",
    low: "The system respects user intent and does not aggressively re-engage.",
    high: "The system uses strong pulls (notifications, autoplay, feeds) to extend sessions.",
  },
  CS: {
    name: "Cognitive Safeguard Deficit (CS)",
    long: "Cognitive Safeguard Deficit measures the absence of protective design — breaks, time-out prompts, opt-outs, friction, and visible session controls. A high CS score means the system lacks the structural safeguards users need to disengage.",
    low: "The system provides strong safeguards: breaks, controls, easy disengagement.",
    high: "The system lacks safeguards. Disengaging is hard or invisible.",
  },
  DI: {
    name: "Disparity Index (DI)",
    long: "Disparity Index measures how unevenly the system serves different user groups — across accessibility, language, device, literacy, and socioeconomic dimensions.",
    low: "The experience is broadly equitable across user groups.",
    high: "Significant equity or accessibility gaps exist between user groups.",
  },
  AB: {
    name: "Access Burden (AB)",
    long: "Access Burden measures the friction users face to reach core functionality — login walls, paywalls, mandatory registration, cookie gates, and navigation depth.",
    low: "Users can reach core value with minimal friction.",
    high: "Heavy gatekeeping: logins, paywalls, or deep navigation block access.",
  },
};

const TIER_DEFINITIONS = {
  Platinum: { range: "CAS <= 20", desc: "Exemplary attentional design. The system actively protects user cognition and treats user attention as a finite, respected resource." },
  Gold: { range: "CAS 21-35", desc: "Strong attentional design with minor areas for refinement. Well-aligned with C.A.S. principles." },
  Silver: { range: "CAS 36-55", desc: "Adequate baseline. Meets minimum thresholds but has meaningful opportunities to reduce attentional and equity burden." },
  Certified: { range: "CAS 56-75", desc: "Meets minimum certification threshold but exhibits notable concerns to address in the next iteration." },
  "High Risk": { range: "CAS > 75", desc: "Does not meet C.A.S. minimum standards. Remediation required before certification can be considered." },
};

function bandLabel(v) {
  if (v <= 0.2) return "Very Low";
  if (v <= 0.4) return "Low";
  if (v <= 0.6) return "Moderate";
  if (v <= 0.8) return "High";
  return "Very High";
}

function recommendationFor(key) {
  switch (key) {
    case "AL": return "Reduce cognitive load by simplifying task flows, lowering step counts, and minimizing context switches.";
    case "EI": return "Soften engagement-extracting patterns: reduce notification frequency, disable autoplay by default, add visible session boundaries.";
    case "CS": return "Introduce structural safeguards: explicit break prompts, easy exit affordances, transparent session timers, user-controlled pacing.";
    case "DI": return "Address equity gaps through accessibility audits, multilingual coverage, low-bandwidth support, inclusive content design.";
    case "AB": return "Reduce access burden by lowering login/paywall barriers for core value, flattening navigation, clarifying onboarding.";
    default: return "Review this dimension.";
  }
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { assessment_id } = await req.json();
    if (!assessment_id) return Response.json({ error: 'assessment_id required' }, { status: 400 });

    const list = await base44.entities.Assessment.filter({ id: assessment_id });
    if (!list || list.length === 0) return Response.json({ error: 'Assessment not found' }, { status: 404 });
    const a = list[0];

    let result = null;
    try { result = a.enterprise_result ? JSON.parse(a.enterprise_result) : null; } catch (_) {}
    if (!result) return Response.json({ error: 'No enterprise result on this assessment' }, { status: 400 });

    const doc = new jsPDF({ unit: 'pt', format: 'letter' });
    const PAGE_W = doc.internal.pageSize.getWidth();
    const PAGE_H = doc.internal.pageSize.getHeight();
    const MARGIN = 50;
    const MAX_W = PAGE_W - MARGIN * 2;
    let y = MARGIN;

    const ensureSpace = (need) => {
      if (y + need > PAGE_H - MARGIN) {
        doc.addPage();
        y = MARGIN;
      }
    };

    const writeHeading = (text, size = 14) => {
      ensureSpace(size + 14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(size);
      doc.setTextColor(20, 20, 40);
      doc.text(text, MARGIN, y);
      y += size + 6;
      doc.setDrawColor(200);
      doc.line(MARGIN, y, PAGE_W - MARGIN, y);
      y += 10;
    };

    const writeText = (text, opts = {}) => {
      const size = opts.size || 10;
      const bold = opts.bold || false;
      doc.setFont('helvetica', bold ? 'bold' : 'normal');
      doc.setFontSize(size);
      doc.setTextColor(40, 40, 50);
      const lines = doc.splitTextToSize(text, MAX_W);
      for (const line of lines) {
        ensureSpace(size + 4);
        doc.text(line, MARGIN, y);
        y += size + 4;
      }
    };

    const spacer = (h = 8) => { y += h; };

    // === COVER ===
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(50, 50, 120);
    doc.text("C.A.S. Enterprise Detailed Report", MARGIN, y);
    y += 26;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(90, 90, 110);
    doc.text("Cognitive Attentional Standard — Enterprise Platform Beta V1.0", MARGIN, y);
    y += 22;

    writeText(`Organization: ${a.organization_name || '—'}`, { size: 11, bold: true });
    writeText(`System / Product: ${a.system_product_name || '—'}`, { size: 11 });
    if (a.enterprise_system_profile) writeText(`Profile: ${a.enterprise_system_profile}`, { size: 11 });
    if (a.enterprise_scored_at) writeText(`Scored: ${new Date(a.enterprise_scored_at).toLocaleString()}`, { size: 10 });
    writeText(`Report ID: ${a.id}`, { size: 9 });
    spacer(10);

    // === HEADLINE SCORES ===
    writeHeading("Headline Scores");
    writeText(`CAS (Composite Attentional Score): ${result.CAS_Score}`, { bold: true, size: 12 });
    writeText(`ASM (Attentional Stewardship Measure): ${result.ASM_Score}`);
    writeText(`SIA (Societal Impact Assessment): ${result.SIA_Score}`);
    writeText(`Certification Tier: ${result.Tier || '—'}`, { bold: true });
    const tierDef = TIER_DEFINITIONS[result.Tier];
    if (tierDef) writeText(`Tier Range: ${tierDef.range}. ${tierDef.desc}`);
    spacer();

    // === EXECUTIVE SUMMARY ===
    writeHeading("Executive Summary");
    writeText(`${a.organization_name || 'The organization'} submitted ${a.system_product_name || 'the system under review'} for C.A.S. Enterprise evaluation. The evaluation produced a composite CAS score of ${result.CAS_Score} (${result.Tier || 'unrated'} tier).`);
    if (tierDef) writeText(tierDef.desc);
    if (result.reasoning) {
      spacer(4);
      writeText("Analytical Reasoning:", { bold: true });
      writeText(result.reasoning);
    }
    spacer();

    // === COMPOSITE SCORES EXPLAINED ===
    writeHeading("Composite Scores Explained");
    writeText("CAS — Composite Attentional Score", { bold: true });
    writeText("The CAS is the system's overall C.A.S. rating. It is a weighted blend of ASM (65%) and SIA (35%). Lower scores indicate better attentional and equity outcomes.");
    spacer(4);
    writeText("ASM — Attentional Stewardship Measure", { bold: true });
    writeText("Captures how the system treats its users' attention. Combines Attention Load (30%), Exposure Intensity (30%), and Cognitive Safeguard Deficit (40%).");
    spacer(4);
    writeText("SIA — Societal Impact Assessment", { bold: true });
    writeText("Captures the broader equity and accessibility footprint. Combines Disparity Index (60%) and Access Burden (40%).");
    spacer();

    // === VARIABLE-BY-VARIABLE FINDINGS ===
    writeHeading("Variable-by-Variable Findings");
    const vars = result.Variables || {};
    for (const [key, value] of Object.entries(vars)) {
      const def = METRIC_DEFINITIONS[key];
      if (!def) continue;
      const band = bandLabel(value);
      writeText(`${def.name} — Score: ${Number(value).toFixed(3)} (${band})`, { bold: true });
      writeText(def.long);
      writeText(`What this score means: ${value <= 0.4 ? def.low : value >= 0.6 ? def.high : 'Mixed signals — some protective design is present, but meaningful pressure points remain.'}`);
      spacer(6);
    }

    // === RECOMMENDATIONS ===
    writeHeading("Recommendations");
    const elevated = Object.entries(vars)
      .filter(([_, v]) => v >= 0.5)
      .sort((a, b) => b[1] - a[1]);
    if (elevated.length === 0) {
      writeText("All measured variables are within acceptable bounds. Continue periodic re-assessment to maintain compliance.");
    } else {
      for (const [key] of elevated) {
        const def = METRIC_DEFINITIONS[key];
        writeText(`• ${def?.name || key}`, { bold: true });
        writeText(recommendationFor(key));
        spacer(4);
      }
    }
    spacer();

    // === METHODOLOGY ===
    writeHeading("Methodology & Metric Glossary");
    writeText("The C.A.S. Enterprise scoring engine evaluates a system across five normalized variables (0–1, lower is better), blended into two composite measures (ASM, SIA) and a single headline score (CAS).");
    spacer(4);
    for (const [, def] of Object.entries(METRIC_DEFINITIONS)) {
      writeText(def.name, { bold: true });
      writeText(def.long);
      spacer(4);
    }

    // Footer on each page
    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(140, 140, 160);
      doc.text(`C.A.S. Enterprise Platform Beta V1.0 — Page ${i} of ${pageCount}`, MARGIN, PAGE_H - 25);
    }

    const pdfBytes = doc.output('arraybuffer');
    return new Response(pdfBytes, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="CAS-Enterprise-Report-${assessment_id}.pdf"`,
      },
    });
  } catch (error) {
    console.error('[exportEnterpriseReportPDF] error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});