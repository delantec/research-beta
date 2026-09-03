import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { jsPDF } from 'npm:jspdf@4.0.0';

// Mirror of lib/casASM.js calculateAPI — keeps ASM data in sync with the on-page ASM tab
function calculateAPIFromRecord(p) {
  const cf = (p.content_frequency || 0) / 100;
  const aa = (p.algorithmic_amplification || 0) / 10;
  const es = (p.emotional_salience || 0) / 10;
  const ev = (p.engagement_velocity || 0) / 10;
  const fi = (p.feedback_intensity || 0) / 10;
  const basePressure = cf * Math.pow(aa, 1.4) * (1 + es);
  const feedbackLoop = ev * fi * (1 + cf);
  const raw = (basePressure * 0.6 + feedbackLoop * 0.4) * 100;
  return Math.min(100, Math.round(raw * 10) / 10);
}

function asmFromAPI(apiVal) {
  let harm;
  if (apiVal > 85) harm = 90 + (apiVal - 85) * 0.2;
  else if (apiVal > 75) harm = 80 + (apiVal - 75) * 1.2;
  else if (apiVal > 60) harm = 60 + (apiVal - 60) * 0.8;
  else if (apiVal > 40) harm = 40 + (apiVal - 40) * 0.4;
  else harm = apiVal * 0.5;
  return Math.round(Math.max(0, Math.min(100, harm)) * 10) / 10;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { assessmentId } = await req.json();
    const assessment = await base44.entities.Assessment.get(assessmentId);
    const evidence = await base44.entities.Evidence.filter({ assessment_id: assessmentId });
    const scores = await base44.entities.Score.filter({ assessment_id: assessmentId });
    const siaRecords = await base44.entities.SIARecord.filter({ assessment_id: assessmentId });

    let asmScores = [];
    let asmPressureInputs = [];
    try { asmScores = await base44.entities.ASMScore.filter({ assessment_id: assessmentId }, '-created_date', 50); } catch (_) {}
    try { asmPressureInputs = await base44.entities.SocialPressureInput.filter({ assessment_id: assessmentId }, '-created_date', 50); } catch (_) {}
    const asmImportRecord = asmPressureInputs.find((r) => r.snapshot_label === 'assessment-import') || null;

    let prelim = null;
    try { if (assessment.preliminary_report) prelim = JSON.parse(assessment.preliminary_report); } catch (_) {}
    let signals = null;
    try { if (assessment.detected_signals) signals = JSON.parse(assessment.detected_signals); } catch (_) {}
    let algReport = null;
    try { if (assessment.algorithm_detection_report) algReport = JSON.parse(assessment.algorithm_detection_report); } catch (_) {}

    // ── Build the structured data context for the LLM ──
    const scoringPayload = scores.map((s) => {
      let parsed = null; try { parsed = s.scores ? JSON.parse(s.scores) : null; } catch (_) {}
      return {
        form_type: s.form_type,
        total: s.total,
        highest_burden_group: s.highest_burden_group || null,
        indicators: parsed,
        assessor: s.assessor_email,
        saved_at: s.saved_at,
      };
    });

    const siaPayload = siaRecords.map((sia) => {
      const safeParse = (v) => { try { return v ? JSON.parse(v) : null; } catch { return null; } };
      return {
        mode: sia.mode,
        status: sia.status,
        completed_at: sia.completed_at,
        aer_entries: safeParse(sia.aer_entries),
        aio_findings: safeParse(sia.aio_findings),
        ddio_flags: safeParse(sia.ddio_flags),
        rsio_flags: safeParse(sia.rsio_flags),
        hpa_entries: safeParse(sia.hpa_entries),
        tre_fixes: safeParse(sia.tre_fixes),
      };
    });

    let asmPayload = asmScores.map((s) => ({
      platform: s.platform,
      snapshot_label: s.snapshot_label,
      asm_score: s.asm_score,
      api: s.attention_pressure_index,
      safeguard_activation: s.safeguard_activation_frequency,
      attention_load_volatility: s.attention_load_volatility,
      recovery_score: s.recovery_score,
    }));
    if (asmPayload.length === 0 && asmImportRecord) {
      const apiVal = calculateAPIFromRecord(asmImportRecord);
      asmPayload = [{
        platform: asmImportRecord.website_label || asmImportRecord.platform || assessment.system_product_name,
        snapshot_label: 'assessment-import',
        asm_score: asmFromAPI(apiVal),
        api: apiVal,
        content_frequency: asmImportRecord.content_frequency,
        algorithmic_amplification: asmImportRecord.algorithmic_amplification,
        emotional_salience: asmImportRecord.emotional_salience,
        engagement_velocity: asmImportRecord.engagement_velocity,
        feedback_intensity: asmImportRecord.feedback_intensity,
        computed: true,
      }];
    }

    const llmContext = {
      assessment: {
        sequential_id: assessment.sequential_id,
        organization: assessment.organization_name,
        system_product: assessment.system_product_name,
        system_type: assessment.system_type,
        primary_url: assessment.primary_url,
        assessment_type: assessment.assessment_type,
        scope: assessment.scope_description,
        included: assessment.included_components,
        excluded: assessment.excluded_components,
        researcher: assessment.researcher_full_name,
        school: assessment.researcher_school,
        status: assessment.status,
      },
      preliminary: prelim,
      signals,
      scoring: scoringPayload,
      sia: siaPayload,
      asm: asmPayload,
      algorithm_detection: algReport,
      evidence_count: evidence.length,
    };

    // ── LLM: compose a publishable academic report ──
    const reportSchema = {
      type: 'object',
      properties: {
        title: { type: 'string' },
        subtitle: { type: 'string' },
        abstract: { type: 'string', description: '200-300 word formal abstract.' },
        keywords: { type: 'array', items: { type: 'string' } },
        sections: {
          type: 'array',
          description: 'Ordered academic sections. Use formal scholarly tone, third person, no contractions, no em-dashes (use commas). Each section may contain paragraphs and optional tabular findings.',
          items: {
            type: 'object',
            properties: {
              heading: { type: 'string' },
              number: { type: 'string', description: 'Section number, e.g. "1", "1.1", "2"' },
              paragraphs: { type: 'array', items: { type: 'string' }, description: 'Substantive, multi-sentence paragraphs (3-6 sentences each). Avoid bullet fragments.' },
              table: {
                type: 'object',
                description: 'Optional structured table to present scoring or findings.',
                properties: {
                  caption: { type: 'string' },
                  columns: { type: 'array', items: { type: 'string' } },
                  rows: { type: 'array', items: { type: 'array', items: { type: 'string' } } },
                },
              },
              list_items: { type: 'array', items: { type: 'string' }, description: 'Optional enumerated findings list. Use sparingly.' },
            },
            required: ['heading', 'paragraphs'],
          },
        },
        conclusion: { type: 'string', description: 'A formal closing paragraph, 150-250 words.' },
        references: {
          type: 'array',
          items: { type: 'string' },
          description: 'APA-style references. Always include the Clark (2026) C.A.S. reference.',
        },
      },
      required: ['title', 'abstract', 'sections', 'conclusion', 'references'],
    };

    const llmPrompt = `You are a senior academic editor producing a publishable Cognitive Attentional Standards (C.A.S.) Assessment Report. Compose a formal, scholarly report suitable for a peer-reviewed academic journal.

REQUIREMENTS:
- Tone: formal, third person, scholarly, evidence-based.
- Use commas instead of em-dashes or hyphens for compound clauses.
- Do not include certification language; this is a research evaluation only.
- Structure the report with these sections, in order, using the data provided:
  1. Introduction and Scope
  2. Methodology (Attention Extraction Assessment, Algorithmic Influence Scoring, Social Pressure Indicators, Sociological Impact Assessment, Attention Safeguard Model)
  3. Preliminary Findings
  4. Quantitative Scoring Results (AEA, AIS, SPI), include a table showing each domain, score, classification, and a brief interpretation
  5. Sociological Impact Assessment Findings (if present)
  6. Attention Safeguard Model Results (if present), include a table with platform, API, ASM score, determination
  7. Algorithmic Detection Findings (if present)
  8. Discussion and Interpretation
  9. Recommendations for Mitigation

CRITICAL:
- Paragraphs must be substantive (3-6 sentences). Avoid one-line fragments.
- Include the formal Clark (2026) C.A.S. citation in references.
- Abstract must summarize purpose, methods, key findings, implications.
- Conclusion must synthesize, not repeat.

DATA:
${JSON.stringify(llmContext, null, 2)}`;

    const reportContent = await base44.integrations.Core.InvokeLLM({
      prompt: llmPrompt,
      response_json_schema: reportSchema,
      model: 'gpt_5_mini',
    });

    // Enforce the canonical C.A.S. citation in every report, deduped.
    const CANONICAL_CITATION = 'Clark, Delante. (2026). Cognitive Attentional Standards (C.A.S.): An operational system incorporating Attention Safeguard Models (A.S.M.) and the Sociological Impact Assessment (S.I.A.) for measuring attention harm in digital environments. Proprietary Assessment System.';
    const existingRefs = Array.isArray(reportContent.references) ? reportContent.references : [];
    const filteredRefs = existingRefs.filter((r) => !/Clark[, ]+(D|S|Delante)\.?\s*\(\s*2026/i.test(String(r)));
    reportContent.references = [CANONICAL_CITATION, ...filteredRefs];

    // ── Render to PDF with academic typography ──
    const doc = new jsPDF({ unit: 'pt', format: 'letter' });
    const pageWidth = doc.internal.pageSize.width;   // 612pt (8.5")
    const pageHeight = doc.internal.pageSize.height; // 792pt (11")
    const margin = 72; // 1 inch margins (academic standard)
    const contentWidth = pageWidth - 2 * margin;
    let y = margin;

    const BODY_FONT = 'times';
    const HEADING_FONT = 'helvetica';
    const BODY_SIZE = 11;
    const LINE_HEIGHT = 15;

    const checkPage = (need = LINE_HEIGHT) => {
      if (y + need > pageHeight - margin) { doc.addPage(); y = margin; }
    };

    const drawParagraph = (text, opts = {}) => {
      if (!text) return;
      const { size = BODY_SIZE, font = BODY_FONT, style = 'normal', indent = 0, lineGap = 0, align = 'justify' } = opts;
      doc.setFont(font, style);
      doc.setFontSize(size);
      doc.setTextColor(20, 20, 20);
      const w = contentWidth - indent;
      const lines = doc.splitTextToSize(String(text), w);
      const lh = size * 1.4;
      lines.forEach((line, idx) => {
        checkPage(lh);
        if (align === 'justify' && idx < lines.length - 1 && line.trim().split(/\s+/).length > 3) {
          // Manual justification: distribute extra space across word gaps
          const words = line.split(/\s+/).filter(Boolean);
          const naturalWidth = doc.getTextWidth(words.join(' '));
          const gapCount = words.length - 1;
          if (gapCount > 0 && naturalWidth < w) {
            const extra = (w - naturalWidth) / gapCount;
            const spaceW = doc.getTextWidth(' ') + extra;
            let cx = margin + indent;
            words.forEach((wd, i) => {
              doc.text(wd, cx, y);
              cx += doc.getTextWidth(wd) + (i < words.length - 1 ? spaceW : 0);
            });
          } else {
            doc.text(line, margin + indent, y);
          }
        } else {
          doc.text(line, margin + indent, y);
        }
        y += lh;
      });
      y += lineGap;
    };

    // APA 7th edition: headings never carry a numeric section prefix.
    // Strip any leading number the LLM may have embedded (e.g. "1. ", "1.1 ", "2) ").
    const stripHeadingNumber = (t) =>
      String(t || '').replace(/^\s*\d+(\.\d+)*[.)]?\s+/, '').trim();

    const drawHeading = (text, level = 1) => {
      const sizes = { 1: 15, 2: 12.5, 3: 11.5 };
      const sz = sizes[level] || 11.5;
      checkPage(sz * 2);
      y += level === 1 ? 8 : 4;
      doc.setFont(HEADING_FONT, 'bold');
      doc.setFontSize(sz);
      doc.setTextColor(20, 20, 60);
      doc.text(stripHeadingNumber(text), margin, y);
      y += sz * 1.2;
      doc.setTextColor(20, 20, 20);
    };

    // APA 7th edition table: no fills, no vertical rules, only horizontal
    // rules above and below the header and at the bottom of the table.
    const drawTable = (table) => {
      if (!table || !table.columns?.length || !table.rows?.length) return;
      const cols = table.columns;
      const rows = table.rows;
      const colW = contentWidth / cols.length;
      const cellPad = 6;
      const rowMinH = 20;

      checkPage(48);
      // APA caption: "Table N" line, then italic title
      if (table.caption) {
        doc.setFont(BODY_FONT, 'italic');
        doc.setFontSize(10);
        doc.setTextColor(40, 40, 40);
        const capLines = doc.splitTextToSize(table.caption, contentWidth);
        capLines.forEach((l) => { checkPage(13); doc.text(l, margin, y); y += 13; });
        y += 4;
      }

      // Top rule
      doc.setDrawColor(40, 40, 40);
      doc.setLineWidth(0.8);
      doc.line(margin, y, margin + contentWidth, y);
      y += 4;

      // Header row (bold, no fill)
      const headerLines = cols.map((c) => doc.splitTextToSize(String(c), colW - 2 * cellPad));
      const headerH = Math.max(rowMinH, ...headerLines.map((ls) => ls.length * 12 + 8));
      doc.setFont(HEADING_FONT, 'bold');
      doc.setFontSize(10);
      doc.setTextColor(20, 20, 20);
      headerLines.forEach((lines, i) => {
        let cy = y + 13;
        lines.forEach((ln) => { doc.text(ln, margin + i * colW + cellPad, cy); cy += 12; });
      });
      y += headerH;

      // Rule under header
      doc.setLineWidth(0.5);
      doc.line(margin, y, margin + contentWidth, y);
      y += 4;

      // Body rows — no fills, no row dividers
      doc.setFont(BODY_FONT, 'normal');
      doc.setFontSize(10);
      doc.setTextColor(30, 30, 30);
      rows.forEach((row) => {
        const cellLines = row.map((cell) => doc.splitTextToSize(String(cell ?? ''), colW - 2 * cellPad));
        const tallest = Math.max(rowMinH, ...cellLines.map((ls) => ls.length * 12 + 8));
        checkPage(tallest + 8);
        cellLines.forEach((lines, i) => {
          let cy = y + 13;
          lines.forEach((ln) => { doc.text(ln, margin + i * colW + cellPad, cy); cy += 12; });
        });
        y += tallest;
      });

      // Bottom rule
      doc.setDrawColor(40, 40, 40);
      doc.setLineWidth(0.8);
      doc.line(margin, y, margin + contentWidth, y);
      y += 12;
    };

    // ── COVER PAGE ──
    const cover = 'Cognitive Attentional Standards Research Assessment Report';
    const sub = 'Cognitive Attentional Standards Research Platform';

    y = margin + 80;
    doc.setFont(HEADING_FONT, 'bold');
    doc.setFontSize(22);
    doc.setTextColor(20, 20, 60);
    const titleLines = doc.splitTextToSize(cover, contentWidth);
    titleLines.forEach((l) => { doc.text(l, margin, y, { align: 'left' }); y += 28; });

    y += 8;
    doc.setFont(BODY_FONT, 'italic');
    doc.setFontSize(14);
    doc.setTextColor(80, 80, 100);
    const subLines = doc.splitTextToSize(sub, contentWidth);
    subLines.forEach((l) => { doc.text(l, margin, y); y += 20; });

    // Cover metadata block
    y += 40;
    doc.setDrawColor(180, 180, 200);
    doc.setLineWidth(0.7);
    doc.line(margin, y, margin + contentWidth, y);
    y += 18;

    doc.setFont(BODY_FONT, 'normal');
    doc.setFontSize(11);
    doc.setTextColor(40, 40, 40);
    const meta = [
      ['Author', assessment.researcher_full_name || 'C.A.S. Research Team'],
      ...(assessment.researcher_orcid ? [['ORCID iD', assessment.researcher_orcid]] : []),
      ['Affiliation', assessment.researcher_school || 'Institute for Digital Equity and Attention Science'],
      ['Subject System', `${assessment.organization_name}, ${assessment.system_product_name}`],
      ['Assessment Type', assessment.assessment_type || 'Research'],
      ['Report Date', new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })],
      ['Document ID', assessmentId],
    ];
    meta.forEach(([k, v]) => {
      doc.setFont(HEADING_FONT, 'bold');
      doc.text(`${k}:`, margin, y);
      doc.setFont(BODY_FONT, 'normal');
      const vLines = doc.splitTextToSize(String(v), contentWidth - 120);
      vLines.forEach((l, i) => { doc.text(l, margin + 110, y + i * 14); });
      y += Math.max(18, vLines.length * 14 + 4);
    });

    doc.line(margin, y, margin + contentWidth, y);
    y += 24;

    // Abstract on cover/second page
    doc.addPage();
    y = margin;
    drawHeading('Abstract', 1);
    drawParagraph(reportContent.abstract, { size: 11, font: BODY_FONT, lineGap: 6 });

    if (reportContent.keywords?.length) {
      doc.setFont(BODY_FONT, 'italic');
      doc.setFontSize(10.5);
      doc.setTextColor(60, 60, 60);
      const kw = `Keywords: ${reportContent.keywords.join(', ')}`;
      const kwLines = doc.splitTextToSize(kw, contentWidth);
      kwLines.forEach((l) => { checkPage(14); doc.text(l, margin, y); y += 14; });
      y += 10;
    }

    // ── SECTIONS ──
    (reportContent.sections || []).forEach((sec) => {
      // APA 7th: headings carry no numeric section prefix
      drawHeading(sec.heading, 1);
      (sec.paragraphs || []).forEach((p) => {
        drawParagraph(p, { lineGap: 8 });
      });
      if (sec.list_items?.length) {
        sec.list_items.forEach((it, i) => {
          drawParagraph(`${i + 1}.  ${it}`, { indent: 16, lineGap: 4 });
        });
        y += 4;
      }
      if (sec.table) {
        drawTable(sec.table);
      }
    });

    // ── CONCLUSION ──
    drawHeading('Conclusion', 1);
    drawParagraph(reportContent.conclusion, { lineGap: 8 });

    // ── REFERENCES ──
    drawHeading('References', 1);
    (reportContent.references || []).forEach((ref) => {
      // hanging indent style
      doc.setFont(BODY_FONT, 'normal');
      doc.setFontSize(10.5);
      doc.setTextColor(20, 20, 20);
      const lines = doc.splitTextToSize(ref, contentWidth - 24);
      lines.forEach((line, idx) => {
        checkPage(14);
        doc.text(line, margin + (idx === 0 ? 0 : 24), y);
        y += 14;
      });
      y += 6;
    });

    // ── CITATION PAGE (final page) ──
    doc.addPage();
    y = margin + 100;
    doc.setFont(HEADING_FONT, 'bold');
    doc.setFontSize(14);
    doc.setTextColor(20, 20, 60);
    doc.text('Citation', margin, y);
    y += 28;
    doc.setDrawColor(180, 180, 200);
    doc.setLineWidth(0.7);
    doc.line(margin, y, margin + contentWidth, y);
    y += 24;
    doc.setFont(BODY_FONT, 'normal');
    doc.setFontSize(11);
    doc.setTextColor(20, 20, 20);
    const citationLines = doc.splitTextToSize(CANONICAL_CITATION, contentWidth);
    citationLines.forEach((l) => { checkPage(16); doc.text(l, margin, y); y += 16; });

    // ── PAGE NUMBERS & RUNNING HEADER ──
    const totalPages = doc.internal.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      // Running header (skip cover page)
      if (p > 1) {
        doc.setFont(BODY_FONT, 'italic');
        doc.setFontSize(9);
        doc.setTextColor(120, 120, 130);
        const runHead = `C.A.S. Assessment Report, ${assessment.organization_name}`;
        doc.text(runHead, margin, margin - 30);
        doc.setDrawColor(200, 200, 210);
        doc.setLineWidth(0.4);
        doc.line(margin, margin - 22, margin + contentWidth, margin - 22);
      }
      // Page number footer
      doc.setFont(BODY_FONT, 'normal');
      doc.setFontSize(9);
      doc.setTextColor(120, 120, 130);
      doc.text(`${p}`, pageWidth / 2, pageHeight - margin / 2, { align: 'center' });
    }

    const pdfBytes = doc.output('arraybuffer');
    const pdfFile = new File([pdfBytes], `C.A.S.-Assessment-${assessmentId}.pdf`, { type: 'application/pdf' });
    const uploadResult = await base44.integrations.Core.UploadFile({ file: pdfFile });
    const fileUrl = uploadResult?.file_url || uploadResult?.url || uploadResult?.data?.file_url;
    if (!fileUrl) return Response.json({ error: `Failed to upload PDF: ${JSON.stringify(uploadResult)}` }, { status: 500 });
    return Response.json({ fileUrl });
  } catch (error) {
    console.error('Error exporting assessment:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});