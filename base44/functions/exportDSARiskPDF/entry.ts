import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { jsPDF } from 'npm:jspdf@4.0.0';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { report } = body;

    if (!report) return Response.json({ error: 'No report data provided' }, { status: 400 });

    const doc = new jsPDF();
    const pageW = doc.internal.pageSize.getWidth();
    let y = 20;

    const addLine = (text, opts = {}) => {
      const { size = 10, bold = false, color = [30, 41, 59] } = opts;
      doc.setFontSize(size);
      doc.setFont("helvetica", bold ? "bold" : "normal");
      doc.setTextColor(...color);
      doc.text(text, 20, y);
      y += size * 0.6 + 3;
    };

    const addHR = () => {
      doc.setDrawColor(148, 163, 184);
      doc.line(20, y, pageW - 20, y);
      y += 6;
    };

    const checkPage = () => {
      if (y > 270) { doc.addPage(); y = 20; }
    };

    // Header
    doc.setFillColor(30, 41, 59);
    doc.rect(0, 0, pageW, 35, "F");
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(255, 255, 255);
    doc.text("DSA Systemic Risk Assessment Report", 20, 15);
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.text("EU Digital Services Act — Algorithmic Risk Evaluation", 20, 24);
    y = 45;

    // Platform summary
    addLine("1. PLATFORM SUMMARY", { size: 12, bold: true, color: [79, 70, 229] });
    addHR();
    addLine(`Platform: ${report.platform}`, { bold: true });
    addLine(`Timestamp: ${report.timestamp}`);
    addLine(`Total Systemic Risk Score: ${report.total_risk_score} / 100`, { bold: true });
    addLine(`Risk Classification: ${report.risk_classification}`, { bold: true });
    addLine(`Audit Ready: ${report.audit_ready ? "Yes" : "No"}`);
    y += 4;
    checkPage();

    // Risk breakdown
    addLine("2. RISK CATEGORY BREAKDOWN", { size: 12, bold: true, color: [79, 70, 229] });
    addHR();
    const profile = report.systemic_risk_profile || {};
    const cats = [
      ["Information Risk (IRS)",   profile.information_risk],
      ["Manipulation Risk (MRS)",  profile.manipulation_risk],
      ["Autonomy Risk (UARS)",     profile.autonomy_risk],
      ["Societal Impact (SIRS)",   profile.societal_impact],
      ["Addictiveness Score (AS)", profile.addictiveness]
    ];
    for (const [label, score] of cats) {
      const classification = score >= 81 ? "Severe" : score >= 61 ? "High" : score >= 31 ? "Moderate" : "Low";
      addLine(`${label}: ${score ?? "N/A"} — ${classification} Risk`);
      checkPage();
    }
    y += 4;

    // Risk explanations
    addLine("3. RISK CATEGORY EXPLANATIONS", { size: 12, bold: true, color: [79, 70, 229] });
    addHR();
    const explanations = [
      ["IRS (Information Risk)", "Measures virality rate, amplification bias, and exposure skew. High IRS indicates rapid content spread and concentration of exposure among few pieces of content, raising concerns about information imbalance."],
      ["MRS (Manipulation Risk)", "Evaluates algorithmic weight, engagement loop strength, and recommendation dependency. High MRS signals strong algorithmic reinforcement that may limit exposure to diverse content."],
      ["UARS (User Autonomy Risk)", "Assesses default bias, control accessibility, and opt-out barriers. High UARS indicates users face significant friction when attempting to reduce algorithmic control over their feed."],
      ["SIRS (Societal Impact Risk)", "Examines content clustering, echo chamber formation, and exposure divergence across user groups. High SIRS suggests potential for polarisation and fragmented public discourse."],
      ["AS (Addictiveness Score)", "Measures scroll trigger design, autoplay, infinite feed, and session duration patterns. High AS reflects design choices that may encourage compulsive platform use."]
    ];
    for (const [title, desc] of explanations) {
      checkPage();
      addLine(title, { bold: true, size: 10 });
      const lines = doc.splitTextToSize(desc, pageW - 40);
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(71, 85, 105);
      for (const line of lines) {
        checkPage();
        doc.text(line, 20, y);
        y += 5;
      }
      y += 3;
    }

    // Compliance flags
    addLine("4. COMPLIANCE FLAGS", { size: 12, bold: true, color: [79, 70, 229] });
    addHR();
    const flags = report.compliance_flags || [];
    if (!flags.length) {
      addLine("No compliance flags triggered.", { color: [16, 185, 129] });
    } else {
      for (const flag of flags) {
        checkPage();
        addLine(`⚠ ${flag}`, { color: [239, 68, 68] });
      }
    }
    y += 4;

    // Footer
    checkPage();
    addLine("5. REGULATORY NOTE", { size: 12, bold: true, color: [79, 70, 229] });
    addHR();
    const footerText = "This report was generated in accordance with EU Digital Services Act (DSA) Article 34 systemic risk assessment requirements. All data processed is aggregated and contains no personally identifiable information. This document is audit-ready for submission to designated Digital Services Coordinators.";
    const footerLines = doc.splitTextToSize(footerText, pageW - 40);
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 116, 139);
    for (const line of footerLines) {
      checkPage();
      doc.text(line, 20, y);
      y += 5;
    }

    const pdfBytes = doc.output('arraybuffer');
    return new Response(pdfBytes, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename=DSA_Risk_${report.platform}_${new Date().toISOString().slice(0,10)}.pdf`
      }
    });

  } catch (error) {
    console.error('exportDSARiskPDF error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});