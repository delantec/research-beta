import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { jsPDF } from 'npm:jspdf@2.5.2';

const VARIABLE_LABELS = {
  content_frequency_score: "Content Frequency",
  session_depth_score: "Session Depth",
  engagement_loop_intensity_score: "Engagement Loop Intensity",
  recommendation_speed_score: "Recommendation Speed",
  notification_pressure_score: "Notification Pressure",
  interaction_friction_score: "Interaction Friction"
};

const SIA_FLAG_LABELS = {
  "AIO-A1": "Adolescent Attention Overload",
  "AIO-A2": "Child/Adolescent Design Risk",
  "AIO-Y1": "Young Adult Algorithmic Pressure",
  "DD-1A": "Digital Access Barrier",
  "DD-1B": "Social Platform Divide",
  "DD-2A": "Complexity Burden",
  "RSIO-R2": "Algorithmic Structural Risk",
  "RSIO-R4": "Structural Pressure Indicator"
};

function scoreColor(value) {
  if (value <= 2.5) return [16, 185, 129]; // emerald
  if (value <= 5) return [249, 115, 22];   // orange
  return [239, 68, 68];                    // red
}

function classificationColor(cls) {
  if (cls === "Low Attention Extraction") return [16, 185, 129];
  if (cls === "Moderate Attention Extraction") return [249, 115, 22];
  return [239, 68, 68];
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { report, asmAnalysis, siaResults, narrative } = body;

    if (!report) return Response.json({ error: 'No report data provided' }, { status: 400 });

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const W = 210;
    const MARGIN = 18;
    const CONTENT_W = W - MARGIN * 2;
    let y = 0;

    // ─── COVER / HEADER ──────────────────────────────────────────────────
    // Dark header band
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, W, 50, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(20);
    doc.setFont('helvetica', 'bold');
    doc.text('TikTok C.A.S. Assessment Report', MARGIN, 22);

    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text('Cognitive Attentional Standard (C.A.S.) — Platform Intelligence Report', MARGIN, 30);
    doc.text(`Generated: ${new Date(report.timestamp || Date.now()).toLocaleString()}`, MARGIN, 36);
    doc.text(`Prepared by: ${user.full_name || user.email}`, MARGIN, 42);

    y = 60;

    // ─── FINAL SCORE BANNER ──────────────────────────────────────────────
    const clsColor = classificationColor(report.classification);
    doc.setFillColor(...clsColor);
    doc.roundedRect(MARGIN, y, CONTENT_W, 22, 3, 3, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text(`Final C.A.S. Score: ${report.final_cas_score?.toFixed(1)} / 10`, MARGIN + 6, y + 9);
    doc.setFontSize(10);
    doc.text(report.classification || '', MARGIN + 6, y + 17);
    y += 30;

    // ─── ASM VARIABLE SCORES ─────────────────────────────────────────────
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('ASM Variable Scores', MARGIN, y);
    y += 6;

    doc.setDrawColor(226, 232, 240);
    doc.line(MARGIN, y, W - MARGIN, y);
    y += 5;

    doc.setFontSize(8.5);
    for (const [key, label] of Object.entries(VARIABLE_LABELS)) {
      const val = report[key] ?? 0;
      const pct = (val / 10);
      const barW = CONTENT_W - 45;
      const color = scoreColor(val);

      doc.setTextColor(71, 85, 105);
      doc.setFont('helvetica', 'normal');
      doc.text(label, MARGIN, y + 3.5);

      // Bar background
      doc.setFillColor(226, 232, 240);
      doc.roundedRect(MARGIN + 50, y, barW, 5, 1, 1, 'F');

      // Bar fill
      doc.setFillColor(...color);
      if (pct > 0) doc.roundedRect(MARGIN + 50, y, barW * pct, 5, 1, 1, 'F');

      // Value
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...color);
      doc.text(`${val?.toFixed(1)}`, W - MARGIN, y + 3.5, { align: 'right' });

      y += 10;
    }

    // Legend
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(16, 185, 129); doc.text('● 0–2.5 Low', MARGIN, y + 4);
    doc.setTextColor(249, 115, 22); doc.text('● 2.6–5.0 Moderate', MARGIN + 22, y + 4);
    doc.setTextColor(239, 68, 68);  doc.text('● 5.1+ High', MARGIN + 56, y + 4);
    y += 12;

    // ─── ASM ANALYSIS ────────────────────────────────────────────────────
    if (asmAnalysis) {
      doc.setFillColor(241, 245, 249);
      doc.roundedRect(MARGIN, y, CONTENT_W, 8, 2, 2, 'F');
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('ASM Analysis', MARGIN + 4, y + 5.5);
      y += 13;

      // 3-col metrics
      const colW = CONTENT_W / 3;
      const metrics = [
        { label: 'Attention Pressure Index', value: `${asmAnalysis.api?.toFixed(1)}/100`, colorVal: asmAnalysis.api / 10 },
        { label: 'ASM Score', value: `${asmAnalysis.asm_score?.toFixed(1)}/100`, colorVal: (100 - asmAnalysis.asm_score) / 10 },
        { label: 'Recovery Score', value: `${asmAnalysis.recovery_score?.toFixed(1)}/10`, colorVal: asmAnalysis.recovery_score }
      ];

      metrics.forEach((m, i) => {
        const x = MARGIN + colW * i;
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(x, y, colW - 3, 18, 2, 2, 'FD');
        doc.setFontSize(7);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(100, 116, 139);
        doc.text(m.label, x + 3, y + 5);
        const c = scoreColor(m.colorVal);
        doc.setFontSize(12);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...c);
        doc.text(m.value, x + 3, y + 14);
      });
      y += 24;

      // Determination badge
      const determination = asmAnalysis.asm_score >= 75 ? "Meets ASM Standards" 
        : asmAnalysis.asm_score >= 35 ? "Partially Meets ASM Standards" 
        : "Does Not Meet ASM Standards";
      const detColor = asmAnalysis.asm_score >= 75 ? [16, 185, 129]
        : asmAnalysis.asm_score >= 35 ? [249, 115, 22]
        : [239, 68, 68];
      doc.setFillColor(...detColor.map(c => Math.round(c * 0.15 + 235)));
      doc.setDrawColor(...detColor);
      doc.roundedRect(MARGIN, y, CONTENT_W, 9, 2, 2, 'FD');
      doc.setTextColor(...detColor);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.text(determination, MARGIN + 4, y + 6);
      y += 14;

      if (asmAnalysis.behaviors?.length > 0) {
        doc.setFontSize(8);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(71, 85, 105);
        doc.text('Active ASM Behaviors:', MARGIN, y);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(100, 116, 139);
        const behaviorText = asmAnalysis.behaviors.map(b => b.replace(/_/g, ' ')).join('  ·  ');
        doc.text(behaviorText, MARGIN + 40, y);
        y += 8;
      }
    }

    // ─── SIA FLAG SCORING ─────────────────────────────────────────────────
    if (siaResults) {
      // Check page break
      if (y > 230) { doc.addPage(); y = 20; }

      doc.setFillColor(241, 245, 249);
      doc.roundedRect(MARGIN, y, CONTENT_W, 8, 2, 2, 'F');
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('SIA Flag Scoring', MARGIN + 4, y + 5.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(`${siaResults.confirmed_count} confirmed flags  ·  Avg: ${siaResults.avg_sia_score}/100`, W - MARGIN, y + 5.5, { align: 'right' });
      y += 13;

      doc.setFontSize(8.5);
      for (const [flagId, score] of Object.entries(siaResults.flag_scores || {})) {
        if (y > 265) { doc.addPage(); y = 20; }
        const label = `${flagId} — ${SIA_FLAG_LABELS[flagId] || flagId}`;
        const pct = score / 100;
        const barW = CONTENT_W - 70;
        const color = scoreColor(score / 10);

        doc.setTextColor(71, 85, 105);
        doc.setFont('helvetica', 'normal');
        doc.text(label, MARGIN, y + 3.5);

        doc.setFillColor(226, 232, 240);
        doc.roundedRect(MARGIN + 65, y, barW, 5, 1, 1, 'F');
        doc.setFillColor(...color);
        if (pct > 0) doc.roundedRect(MARGIN + 65, y, barW * pct, 5, 1, 1, 'F');

        if (score >= 40) {
          doc.setFillColor(239, 68, 68, 0.2);
          doc.setTextColor(239, 68, 68);
          doc.setFontSize(6.5);
          doc.setFont('helvetica', 'bold');
          doc.text('CONFIRMED', W - MARGIN - 18, y + 3.5);
          doc.setFontSize(8.5);
        }

        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...color);
        doc.text(`${score}/100`, W - MARGIN - 20, y + 3.5);

        y += 10;
      }
    }

    // ─── NARRATIVE ────────────────────────────────────────────────────────
    if (narrative) {
      if (y > 220) { doc.addPage(); y = 20; }

      y += 4;
      doc.setFillColor(241, 245, 249);
      doc.roundedRect(MARGIN, y, CONTENT_W, 8, 2, 2, 'F');
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('Assessment Narrative', MARGIN + 4, y + 5.5);
      y += 13;

      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(51, 65, 85);

      // Word wrap narrative
      const lines = doc.splitTextToSize(narrative, CONTENT_W);
      for (const line of lines) {
        if (y > 270) { doc.addPage(); y = 20; }
        doc.text(line, MARGIN, y);
        y += 5.5;
      }
    }

    // ─── FOOTER ──────────────────────────────────────────────────────────
    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFillColor(15, 23, 42);
      doc.rect(0, 285, W, 12, 'F');
      doc.setTextColor(148, 163, 184);
      doc.setFontSize(7);
      doc.setFont('helvetica', 'normal');
      doc.text('Cognitive Attentional Standard (C.A.S.) — Confidential Assessment Report', MARGIN, 291);
      doc.text(`Page ${i} of ${pageCount}`, W - MARGIN, 291, { align: 'right' });
    }

    const pdfBytes = doc.output('arraybuffer');

    return new Response(pdfBytes, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="TikTok_C.A.S._Assessment_${Date.now()}.pdf"`
      }
    });

  } catch (error) {
    console.error('exportTikTokPDF error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});