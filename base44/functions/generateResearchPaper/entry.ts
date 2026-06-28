import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { jsPDF } from 'npm:jspdf@4.0.0';

// ── Shared helpers ────────────────────────────────────────────────────────────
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
function stripHtml(html) {
  if (!html) return '';
  return html.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { researchPaperId } = await req.json();
    if (!researchPaperId) return Response.json({ error: 'researchPaperId required' }, { status: 400 });

    const paper = await base44.asServiceRole.entities.ResearchPaper.get(researchPaperId);
    if (!paper) return Response.json({ error: `ResearchPaper ${researchPaperId} not found` }, { status: 404 });
    if (paper.createdBy !== user.email && user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const assessment = paper.linkedAssessmentId
      ? await base44.asServiceRole.entities.Assessment.get(paper.linkedAssessmentId).catch(() => null)
      : null;

    // Load full assessment data
    let evidence = [], scores = [], siaRecords = [], asmScores = [], asmPressureInputs = [];
    if (assessment) {
      [evidence, scores, siaRecords] = await Promise.all([
        base44.asServiceRole.entities.Evidence.filter({ assessment_id: assessment.id }).catch(() => []),
        base44.asServiceRole.entities.Score.filter({ assessment_id: assessment.id }).catch(() => []),
        base44.asServiceRole.entities.SIARecord.filter({ assessment_id: assessment.id }).catch(() => []),
      ]);
      asmScores = await base44.asServiceRole.entities.ASMScore.filter({ assessment_id: assessment.id }, '-created_date', 50).catch(() => []);
      asmPressureInputs = await base44.asServiceRole.entities.SocialPressureInput.filter({ assessment_id: assessment.id }, '-created_date', 50).catch(() => []);
    }

    const asmImportRecord = asmPressureInputs.find(r => r.snapshot_label === 'assessment-import') || null;

    let prelim = null, algReport = null;
    try { if (assessment?.preliminary_report) prelim = JSON.parse(assessment.preliminary_report); } catch (_) {}
    try { if (assessment?.algorithm_detection_report) algReport = JSON.parse(assessment.algorithm_detection_report); } catch (_) {}

    let rawDocs = null;
    if (assessment?.output_documents) {
      try {
        const meta = JSON.parse(assessment.output_documents);
        if (meta?._docs_url) {
          try { const r = await fetch(meta._docs_url); rawDocs = await r.json(); } catch (_) { rawDocs = meta; }
        } else { rawDocs = meta; }
      } catch (_) {}
    }
    const raw = rawDocs?._raw || null;
    const compliance = rawDocs?.compliance_report || {};
    const roadmap = rawDocs?.improvement_roadmap || {};

    // ── ASM payload ───────────────────────────────────────────────────────────
    let asmPayload = asmScores.map(s => ({
      platform: s.platform, snapshot_label: s.snapshot_label,
      asm_score: s.asm_score, api: s.attention_pressure_index,
      safeguard_activation_frequency: s.safeguard_activation_frequency,
      attention_load_volatility: s.attention_load_volatility,
      recovery_score: s.recovery_score,
    }));
    if (asmPayload.length === 0 && asmImportRecord) {
      const apiVal = calculateAPIFromRecord(asmImportRecord);
      asmPayload = [{ platform: asmImportRecord.website_label || asmImportRecord.platform, asm_score: asmFromAPI(apiVal), api: apiVal, computed: true }];
    }

    // ════════════════════════════════════════════════════════════════════════
    // PDF SETUP
    // ════════════════════════════════════════════════════════════════════════
    const doc = new jsPDF({ unit: 'pt', format: 'letter' });
    const PW = 612, PH = 792;
    const MAR = 54;
    const CW = PW - 2 * MAR;
    let y = MAR;
    const F = 'helvetica';
    const T = 'times';

    // ── Colors ────────────────────────────────────────────────────────────────
    const NAVY = [27, 42, 74];
    const GOLD = [201, 168, 76];
    const CREAM = [249, 246, 240];
    const WHITE = [255, 255, 255];
    const DARK = [25, 25, 25];
    const MED = [80, 80, 80];

    const checkPage = (need = 14) => {
      if (y + need > PH - MAR) { doc.addPage(); y = MAR; }
    };

    const fillBg = () => { doc.setFillColor(...CREAM); doc.rect(0, 0, PW, PH, 'F'); };

    // ── Paper header (inner pages of paper section) ───────────────────────────
    const drawPaperHeader = () => {
      doc.setFillColor(...NAVY);
      doc.rect(0, 0, PW, 34, 'F');
      doc.setFillColor(...GOLD);
      doc.rect(0, 34, PW, 2.5, 'F');
      doc.setFillColor(...GOLD);
      doc.rect(0, 36.5, 4, PH - 36.5 - 36, 'F');
      doc.setFont(F, 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...WHITE);
      doc.text('C.A.S. RESEARCH PAPER', MAR, 22);
      doc.setFont(F, 'normal');
      doc.setFontSize(7);
      doc.setTextColor(...GOLD);
      doc.text('Institute for Digital Equity and Attention Science', PW - MAR, 22, { align: 'right' });
    };

    // ── Appendix header (assessment section) ─────────────────────────────────
    const drawAppendixHeader = () => {
      doc.setFillColor(30, 41, 80);
      doc.rect(0, 0, PW, 34, 'F');
      doc.setFillColor(99, 102, 241);
      doc.rect(0, 34, PW, 2, 'F');
      doc.setFont(F, 'italic');
      doc.setFontSize(7.5);
      doc.setTextColor(220, 220, 240);
      const runHead = assessment ? `C.A.S. Full Assessment Report — ${assessment.organization_name}` : 'C.A.S. Full Assessment Report';
      doc.text(runHead, MAR, 22);
      doc.setFont(F, 'normal');
      doc.setFontSize(7);
      doc.setTextColor(180, 180, 210);
      doc.text('APPENDIX', PW - MAR, 22, { align: 'right' });
    };

    // ── Paper body text ───────────────────────────────────────────────────────
    const paperPara = (text, opts = {}) => {
      if (!text) return;
      const { size = 11, style = 'normal', indent = 0, lineGap = 6, color = DARK } = opts;
      doc.setFont(T, style);
      doc.setFontSize(size);
      doc.setTextColor(...color);
      const lines = doc.splitTextToSize(String(text), CW - indent);
      const lh = size * 1.45;
      lines.forEach(line => {
        checkPage(lh);
        doc.text(line, MAR + indent, y);
        y += lh;
      });
      y += lineGap;
    };

    const paperHeading = (text, level = 1) => {
      const sizes = { 1: 14, 2: 12, 3: 11 };
      const sz = sizes[level] || 11;
      checkPage(sz * 2.5);
      y += level === 1 ? 10 : 6;
      if (level === 1) {
        doc.setFillColor(...NAVY);
        doc.rect(MAR, y - sz, CW, sz + 8, 'F');
        doc.setFont(T, 'bold');
        doc.setFontSize(sz);
        doc.setTextColor(...WHITE);
        doc.text(String(text), MAR + 8, y);
        y += 14;
      } else if (level === 2) {
        doc.setFont(T, 'bold');
        doc.setFontSize(sz);
        doc.setTextColor(...GOLD);
        doc.text(String(text), MAR, y);
        y += sz * 1.2;
      } else {
        doc.setFont(T, 'bold');
        doc.setFontSize(sz);
        doc.setTextColor(...NAVY);
        doc.text(String(text), MAR, y);
        y += sz * 1.2;
      }
    };

    const paperTableRow = (label, value, i) => {
      if (!value && value !== 0) return;
      const bg = i % 2 === 0 ? [240, 236, 228] : WHITE;
      doc.setFillColor(...bg);
      doc.rect(MAR, y, CW, 18, 'F');
      doc.setDrawColor(200, 195, 185);
      doc.setLineWidth(0.3);
      doc.rect(MAR, y, CW, 18, 'S');
      doc.setFont(T, 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...NAVY);
      doc.text(String(label), MAR + 6, y + 12);
      doc.setFont(T, 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(...DARK);
      const valLines = doc.splitTextToSize(String(value), CW - 160);
      doc.text(valLines[0], MAR + 152, y + 12);
      y += 18;
    };

    const writePaperParagraphs = (content) => {
      if (!content || !stripHtml(content).trim()) return;
      const text = stripHtml(content);
      text.split(/\n\n+/).map(p => p.replace(/\n/g, ' ').trim()).filter(Boolean)
        .forEach(para => { paperPara(para); });
    };

    // ════════════════════════════════════════════════════════════════════════
    // PAGE 1: RESEARCH PAPER COVER PAGE (I.D.E.A.S. style)
    // ════════════════════════════════════════════════════════════════════════
    fillBg();

    // Full navy header bar
    doc.setFillColor(...NAVY);
    doc.rect(0, 0, PW, 108, 'F');
    doc.setFillColor(...GOLD);
    doc.rect(0, 106, PW, 4, 'F');

    // I.D.E.A.S. header text
    doc.setFont(F, 'bold');
    doc.setFontSize(15);
    doc.setTextColor(...WHITE);
    doc.text('Institute for Digital Equity', MAR, 36);
    doc.text('and Attention Science', MAR, 56);
    doc.setFont(F, 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...GOLD);
    doc.setCharSpace(2);
    doc.text('C . A . S .  F U L L  R E S E A R C H  P A P E R', MAR, 74);
    doc.setCharSpace(0);
    // Badge
    const cx = PW - 54, cy = 54, cr = 28;
    doc.setDrawColor(...GOLD);
    doc.setLineWidth(1.5);
    doc.circle(cx, cy, cr, 'S');
    doc.setFont(F, 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...GOLD);
    doc.text('I.D.E.A.S.', cx, cy + 3, { align: 'center' });

    // Paper title block
    y = 140;
    doc.setFont(T, 'bold');
    doc.setFontSize(22);
    doc.setTextColor(...NAVY);
    const titleLines = doc.splitTextToSize(paper.title || 'Untitled Research Paper', CW);
    titleLines.forEach(line => { doc.text(line, MAR, y); y += 30; });
    y += 10;

    // Author / institution / date
    doc.setFont(T, 'normal');
    doc.setFontSize(12);
    doc.setTextColor(100, 90, 70);
    if (paper.authorName) { doc.text(paper.authorName, MAR, y); y += 18; }
    if (paper.orcid) { doc.setFontSize(10); doc.text(`ORCID: ${paper.orcid}`, MAR, y); doc.setFontSize(12); y += 16; }
    if (paper.institution) { doc.text(paper.institution, MAR, y); y += 18; }
    const dateStr = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    doc.text(dateStr, MAR, y);
    y += 18;

    if (assessment) {
      y += 6;
      doc.setFont(T, 'italic');
      doc.setFontSize(11);
      doc.setTextColor(...MED);
      doc.text(`Assessment Subject: ${assessment.organization_name} — ${assessment.system_product_name}`, MAR, y);
      y += 16;
    }

    // Divider
    y += 10;
    doc.setDrawColor(...GOLD);
    doc.setLineWidth(1);
    doc.line(MAR, y, PW - MAR, y);
    y += 14;

    // Keywords
    if (paper.keywords) {
      doc.setFont(T, 'italic');
      doc.setFontSize(10);
      doc.setTextColor(...MED);
      doc.text(`Keywords: ${paper.keywords}`, MAR, y);
      y += 14;
    }

    // Publication type badge
    doc.setFont(F, 'bold');
    doc.setFontSize(9);
    doc.setFillColor(...NAVY);
    doc.roundedRect(MAR, y, 140, 18, 3, 3, 'F');
    doc.setTextColor(...WHITE);
    doc.text(paper.publicationType || 'Research Paper', MAR + 8, y + 12);
    y += 28;

    // Note about appendix
    if (assessment) {
      doc.setFont(T, 'italic');
      doc.setFontSize(9.5);
      doc.setTextColor(...MED);
      const noteLines = doc.splitTextToSize(`Note: The full C.A.S. Assessment Report for ${assessment.organization_name} — ${assessment.system_product_name} is attached as Appendix A following the research paper sections.`, CW);
      noteLines.forEach(l => { doc.text(l, MAR, y); y += 14; });
    }

    // Citation at bottom of cover page
    if (assessment?.citation) {
      y = PH - 80;
      doc.setFont(T, 'italic');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 90, 70);
      const cLines = doc.splitTextToSize(`Citation: ${assessment.citation}`, CW);
      cLines.forEach(l => { doc.text(l, MAR, y); y += 13; });
    }

    // Footer line on cover
    doc.setDrawColor(180, 180, 180);
    doc.setLineWidth(0.5);
    doc.line(MAR, PH - 28, PW - MAR, PH - 28);
    doc.setFont(F, 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 100, 100);
    doc.text('"Advancing knowledge, promoting digital equity, and empowering the next generation of researchers."', PW / 2, PH - 14, { align: 'center' });

    // ════════════════════════════════════════════════════════════════════════
    // PAGE 2: ABSTRACT
    // ════════════════════════════════════════════════════════════════════════
    if (paper.abstract) {
      doc.addPage();
      fillBg();
      drawPaperHeader();
      y = 58;
      paperHeading('Abstract', 1);
      y += 4;
      writePaperParagraphs(paper.abstract);
      if (paper.keywords) {
        doc.setFont(T, 'italic');
        doc.setFontSize(10.5);
        doc.setTextColor(...DARK);
        doc.text('Keywords: ', MAR, y);
        doc.setFont(T, 'normal');
        doc.text(paper.keywords, MAR + doc.getTextWidth('Keywords: '), y);
        y += 18;
      }
    }

    // ════════════════════════════════════════════════════════════════════════
    // PAPER BODY SECTIONS
    // ════════════════════════════════════════════════════════════════════════
    const bodySections = [
      { title: 'Introduction', content: paper.introduction },
      { title: 'Literature Review', content: paper.literatureReview },
      { title: 'Methods', content: paper.includeMethodsSection !== false ? paper.methods : null },
      { title: 'Discussion', content: paper.discussion },
      { title: 'Recommendations', content: paper.recommendations },
      { title: 'Conclusion', content: paper.conclusion },
    ];

    for (const section of bodySections) {
      if (!section.content || !stripHtml(section.content).trim()) continue;
      doc.addPage();
      fillBg();
      drawPaperHeader();
      y = 58;
      paperHeading(section.title, 1);
      y += 4;
      writePaperParagraphs(section.content);
    }

    // ════════════════════════════════════════════════════════════════════════
    // REFERENCES PAGE
    // ════════════════════════════════════════════════════════════════════════
    if (paper.references && stripHtml(paper.references).trim()) {
      doc.addPage();
      fillBg();
      drawPaperHeader();
      y = 58;
      paperHeading('References', 1);
      y += 4;
      const refEntries = stripHtml(paper.references).split(/\n+/).map(r => r.trim()).filter(Boolean);
      refEntries.forEach(entry => {
        if (y > PH - MAR - 20) { doc.addPage(); fillBg(); drawPaperHeader(); y = 58; }
        doc.setFont(T, 'normal');
        doc.setFontSize(10.5);
        doc.setTextColor(...DARK);
        const lines = doc.splitTextToSize(entry, CW);
        lines.forEach((line, i) => {
          checkPage(16);
          doc.text(line, i === 0 ? MAR : MAR + 24, y);
          y += 17;
        });
        y += 4;
      });
    }

    // ════════════════════════════════════════════════════════════════════════
    // APPENDIX A: FULL ASSESSMENT REPORT
    // ════════════════════════════════════════════════════════════════════════
    if (assessment) {
      // ── Appendix cover page ───────────────────────────────────────────────
      doc.addPage();
      doc.setFillColor(30, 41, 80);
      doc.rect(0, 0, PW, PH, 'F');
      doc.setFillColor(99, 102, 241);
      doc.rect(0, PH / 2 + 60, PW, 3, 'F');

      doc.setFont(F, 'bold');
      doc.setFontSize(11);
      doc.setTextColor(180, 180, 230);
      doc.text('APPENDIX A', PW / 2, PH / 2 - 60, { align: 'center' });

      doc.setFont(F, 'bold');
      doc.setFontSize(24);
      doc.setTextColor(255, 255, 255);
      doc.text('Full C.A.S.', PW / 2, PH / 2 - 20, { align: 'center' });
      doc.text('Assessment Report', PW / 2, PH / 2 + 14, { align: 'center' });

      doc.setFont(F, 'italic');
      doc.setFontSize(13);
      doc.setTextColor(180, 180, 210);
      const subjLines = doc.splitTextToSize(`${assessment.organization_name} — ${assessment.system_product_name}`, CW);
      y = PH / 2 + 52;
      subjLines.forEach(l => { doc.text(l, PW / 2, y, { align: 'center' }); y += 20; });

      doc.setFont(F, 'normal');
      doc.setFontSize(9);
      doc.setTextColor(150, 150, 190);
      doc.text(`Assessment ID: ${assessment.id}`, PW / 2, y + 20, { align: 'center' });
      doc.text(`Generated: ${new Date().toLocaleString('en-US')}`, PW / 2, y + 36, { align: 'center' });

      // ── Assessment helpers ────────────────────────────────────────────────
      const appCheckPage = (need = 14) => {
        if (y + need > PH - MAR) { doc.addPage(); fillBg(); drawAppendixHeader(); y = MAR + 20; }
      };

      const aHeading = (text, level = 1) => {
        const sz = level === 1 ? 14 : level === 2 ? 11.5 : 10.5;
        appCheckPage(sz * 2.6);
        y += level === 1 ? 16 : level === 2 ? 10 : 6;
        doc.setFont(F, 'bold');
        doc.setFontSize(sz);
        doc.setTextColor(level === 1 ? 30 : 60, level === 1 ? 41 : 60, level === 1 ? 80 : 90);
        doc.splitTextToSize(String(text), CW).forEach(l => { doc.text(l, MAR, y); y += sz * 1.1; });
        if (level === 1) { doc.setDrawColor(99, 102, 241); doc.setLineWidth(1.2); doc.line(MAR, y, MAR + CW, y); }
        y += level === 1 ? 10 : 4;
        doc.setTextColor(20, 20, 20);
      };

      const aPara = (text, opts = {}) => {
        if (text === null || text === undefined || text === '') return;
        const { size = 10, style = 'normal', indent = 0, color = [40, 40, 40], gap = 5 } = opts;
        doc.setFont(F, style); doc.setFontSize(size); doc.setTextColor(...color);
        const lines = doc.splitTextToSize(String(text), CW - indent);
        const lh = size * 1.5;
        lines.forEach(line => { appCheckPage(lh); doc.text(line, MAR + indent, y); y += lh; });
        y += gap;
      };

      const aLabeledBlock = (label, value) => {
        if (!value) return;
        doc.setFont(F, 'bold'); doc.setFontSize(9); doc.setTextColor(90, 90, 110);
        appCheckPage(13); doc.text(String(label).toUpperCase(), MAR, y); y += 13;
        aPara(value, { size: 10, gap: 8 });
      };

      const aColorBox = (text, r, g, b) => {
        if (!text) return;
        doc.setFontSize(9.5);
        const lines = doc.splitTextToSize(String(text), CW - 20);
        const bh = lines.length * 13 + 14;
        appCheckPage(bh + 4);
        doc.setFillColor(r, g, b);
        doc.roundedRect(MAR, y, CW, bh, 3, 3, 'F');
        doc.setFont(F, 'normal'); doc.setTextColor(30, 30, 30);
        lines.forEach((l, i) => doc.text(l, MAR + 10, y + 12 + i * 13));
        y += bh + 5;
      };

      const aNumberedList = (label, items) => {
        if (!Array.isArray(items) || !items.length) return;
        if (label) { doc.setFont(F, 'bold'); doc.setFontSize(9.5); doc.setTextColor(60, 60, 90); appCheckPage(13); doc.text(label, MAR, y); y += 14; }
        items.forEach((it, i) => aPara(`${i + 1}.  ${typeof it === 'string' ? it : JSON.stringify(it)}`, { indent: 16, gap: 3 }));
        y += 4;
      };

      const aScoreRow = (pills) => {
        appCheckPage(56);
        const boxW = CW / pills.length;
        const boxH = 48;
        pills.forEach((p, i) => {
          const x = MAR + i * boxW + 4, w = boxW - 8;
          doc.setFillColor(p.r, p.g, p.b);
          doc.roundedRect(x, y, w, boxH, 4, 4, 'F');
          doc.setFont(F, 'bold'); doc.setFontSize(22); doc.setTextColor(255, 255, 255);
          const val = String(p.value ?? '—'), vw = doc.getTextWidth(val);
          doc.text(val, x + w / 2 - vw / 2, y + 28);
          doc.setFont(F, 'bold'); doc.setFontSize(9); doc.setTextColor(230, 230, 255);
          const lw = doc.getTextWidth(p.label);
          doc.text(p.label, x + w / 2 - lw / 2, y + 42);
        });
        y += boxH + 10;
      };

      const aMetricGrid = (items, cols = 4) => {
        const rows = Math.ceil(items.length / cols);
        const boxW = CW / cols, boxH = 42;
        for (let row = 0; row < rows; row++) {
          appCheckPage(boxH + 6);
          for (let col = 0; col < cols; col++) {
            const idx = row * cols + col;
            if (idx >= items.length) break;
            const p = items[idx];
            const x = MAR + col * boxW + 3, w = boxW - 6;
            doc.setFillColor(p.r, p.g, p.b);
            doc.roundedRect(x, y, w, boxH, 3, 3, 'F');
            doc.setFont(F, 'bold'); doc.setFontSize(18); doc.setTextColor(255, 255, 255);
            const val = String(p.value ?? '—'), vw = doc.getTextWidth(val);
            doc.text(val, x + w / 2 - vw / 2, y + 22);
            doc.setFont(F, 'normal'); doc.setFontSize(8); doc.setTextColor(220, 220, 255);
            const lw = doc.getTextWidth(p.label);
            doc.text(p.label, x + w / 2 - lw / 2, y + 36);
          }
          y += boxH + 6;
        }
        y += 4;
      };

      const aHarmCard = (id, lbl, hpa, r, g, b) => {
        const parts = [];
        if (id || lbl) parts.push(`[${id || ''}] ${lbl || ''}`);
        if (hpa?.design_feature) parts.push(`Design Feature: ${hpa.design_feature}`);
        if (hpa?.structural_vulnerability) parts.push(`Structural Vulnerability: ${hpa.structural_vulnerability}`);
        if (hpa?.likely_harm_outcome) parts.push(`Likely Harm: ${hpa.likely_harm_outcome}`);
        aColorBox(parts.join('\n'), r, g, b);
      };

      // ── A1. Assessment Details ─────────────────────────────────────────────
      doc.addPage(); fillBg(); drawAppendixHeader();
      y = MAR + 20;
      aHeading('A1. Assessment Details', 1);

      const detailRows = [
        ['Organization:', assessment.organization_name],
        ['System / Product:', assessment.system_product_name],
        ['System Type:', assessment.system_type],
        ['Primary URL:', assessment.primary_url],
        ['Assessment Type:', assessment.assessment_type],
        ['Liaison:', `${assessment.liaison_name || ''} (${assessment.liaison_email || ''})`],
        ['Researcher:', assessment.researcher_full_name],
        ['School:', assessment.researcher_school],
        ['School Email:', assessment.researcher_school_email],
        ['ORCID:', assessment.researcher_orcid],
        ['Status:', (assessment.status || '').toUpperCase().replace(/_/g, ' ')],
        ['License Status:', assessment.license_status],
        ['Assessment ID:', assessment.id],
      ].filter(([, v]) => v && v !== '()');
      detailRows.forEach(([label, value], i) => {
        const bg = i % 2 === 0 ? [240, 240, 255] : WHITE;
        doc.setFillColor(...bg);
        doc.rect(MAR, y, CW, 18, 'F');
        doc.setFont(F, 'bold'); doc.setFontSize(9.5); doc.setTextColor(30, 41, 80);
        doc.text(String(label), MAR + 6, y + 12);
        doc.setFont(F, 'normal'); doc.setTextColor(25, 25, 25);
        const vLines = doc.splitTextToSize(String(value), CW - 160);
        doc.text(vLines[0], MAR + 152, y + 12);
        y += 18;
      });
      y += 10;

      if (assessment.scope_description) { aLabeledBlock('Scope Description', assessment.scope_description); }
      if (assessment.included_components) { aLabeledBlock('Included Components', assessment.included_components); }
      if (assessment.excluded_components) { aLabeledBlock('Excluded Components', assessment.excluded_components); }

      // ── A2. Preliminary Report ─────────────────────────────────────────────
      doc.addPage(); fillBg(); drawAppendixHeader();
      y = MAR + 20;
      aHeading('A2. Preliminary Assessment Report', 1);

      const prelimData = raw?.preliminary_report || prelim;
      if (prelimData) {
        aColorBox(`Generated: ${prelimData.generated_at ? new Date(prelimData.generated_at).toLocaleString() : 'N/A'} · Pages Scanned: ${prelimData.pages_scanned ?? 'N/A'}${prelimData.title ? '\n' + prelimData.title : ''}`, 235, 240, 255);
        aLabeledBlock('Executive Summary', prelimData.executive_summary);
        aLabeledBlock('Generated Findings', compliance.preliminary_findings);

        const signalGroup = (lbl, arr, r, g, b, prefix) => {
          if (!Array.isArray(arr) || !arr.length) return;
          aHeading(lbl, 3);
          arr.forEach(s => aColorBox(`${prefix}: ${s.signal || s.name || ''}${s.description || s.detail ? ' — ' + (s.description || s.detail) : ''}`, r, g, b));
        };
        signalGroup('AEA Signals', prelimData.attention_exposure_signals || prelimData.signals?.filter(s => s.tag === 'AEA'), 255, 251, 235, 'AEA');
        signalGroup('AIS Signals', prelimData.attention_equity_signals || prelimData.signals?.filter(s => s.tag === 'AIS'), 245, 243, 255, 'AIS');
        signalGroup('SPI Signals', prelimData.safeguard_signals || prelimData.signals?.filter(s => s.tag === 'SPI'), 236, 253, 245, 'SPI');
        aLabeledBlock('Next Steps', prelimData.next_steps);
      } else {
        aPara('No preliminary report recorded for this assessment.', { style: 'italic' });
      }

      // ── A3. Scoring ────────────────────────────────────────────────────────
      doc.addPage(); fillBg(); drawAppendixHeader();
      y = MAR + 20;
      aHeading('A3. Assessment Scoring (AEA / AIS / SPI)', 1);

      const sc = raw?.scores;
      const fallbackScores = { aea: null, ais: null, spi: null };
      scores.forEach(s => {
        const k = s.form_type?.toLowerCase();
        if (k && fallbackScores.hasOwnProperty(k)) {
          let ind = null; try { ind = s.scores ? JSON.parse(s.scores) : null; } catch (_) {}
          fallbackScores[k] = { total: s.total, assessor_email: s.assessor_email, saved_at: s.saved_at, highest_burden_group: s.highest_burden_group, indicators: ind };
        }
      });
      const scoreData = (sc && (sc.aea || sc.ais || sc.spi)) ? sc : fallbackScores;

      if (scoreData.aea || scoreData.ais || scoreData.spi) {
        aScoreRow([
          { label: 'AEA', value: scoreData.aea?.total, r: 180, g: 83, b: 9 },
          { label: 'AIS', value: scoreData.ais?.total, r: 109, g: 40, b: 217 },
          { label: 'SPI', value: scoreData.spi?.total, r: 4, g: 120, b: 87 },
        ]);
        doc.setFont(F, 'normal'); doc.setFontSize(9); doc.setTextColor(110, 110, 120);
        if (scoreData.aea) { appCheckPage(13); doc.text(`AEA Assessor: ${scoreData.aea.assessor_email || 'N/A'} · ${scoreData.aea.saved_at ? new Date(scoreData.aea.saved_at).toLocaleDateString() : 'N/A'}`, MAR, y); y += 13; }
        if (scoreData.ais) { appCheckPage(13); const hbg = scoreData.ais.highest_burden_group ? ` · Highest Burden Group: ${scoreData.ais.highest_burden_group}` : ''; doc.text(`AIS Assessor: ${scoreData.ais.assessor_email || 'N/A'}${hbg}`, MAR, y); y += 13; }
        if (scoreData.spi) { appCheckPage(13); doc.text(`SPI Assessor: ${scoreData.spi.assessor_email || 'N/A'} · ${scoreData.spi.saved_at ? new Date(scoreData.spi.saved_at).toLocaleDateString() : 'N/A'}`, MAR, y); y += 13; }
        y += 8;

        const DOMAIN_META = {
          AEA: { title: 'Attention Extraction Assessment', indicators: { NotificationPressure: { label: 'Notification Pressure', desc: 'Volume and urgency of push notifications designed to pull users back.' }, InfiniteScroll: { label: 'Infinite Scroll', desc: 'Bottomless feed mechanics that remove natural stopping cues.' }, VariableRewards: { label: 'Variable Rewards', desc: 'Unpredictable reward intervals that create compulsive checking.' }, EngagementLoops: { label: 'Engagement Loops', desc: 'Designed feedback loops that cycle users back into interactions.' } } },
          AIS: { title: 'Algorithmic Influence Scoring', indicators: { PersonalizationDepth: { label: 'Personalization Depth', desc: 'How deeply content is tailored to the individual.' }, AlgorithmOpacity: { label: 'Algorithm Opacity', desc: 'How hidden the ranking logic is from the user.' }, RecommendationStrength: { label: 'Recommendation Strength', desc: 'Force with which content is pushed at the user.' }, BehavioralPrediction: { label: 'Behavioral Prediction', desc: 'Extent the system predicts and pre-empts user behavior.' } } },
          SPI: { title: 'Social Pressure Indicators', indicators: { SocialValidation: { label: 'Social Validation', desc: 'Reliance on likes, follows, and approval signals.' }, ScarcityMechanics: { label: 'Scarcity Mechanics', desc: 'Artificial limits and expiring content driving urgency.' }, FOMO: { label: 'FOMO', desc: 'Fear-of-missing-out cues that compel constant return.' }, PeerInfluence: { label: 'Peer Influence', desc: 'Pressure created by visible peer activity and comparison.' } } },
        };
        const levelLabel = v => v >= 100 ? 'Severe' : v >= 80 ? 'High' : v >= 60 ? 'Moderate' : v >= 40 ? 'Low' : v >= 20 ? 'Minimal' : 'None';
        const domainClass = s => s < 20 ? { label: 'Minimal', band: '0–19' } : s < 40 ? { label: 'Low', band: '20–39' } : s < 60 ? { label: 'Moderate', band: '40–59' } : s < 80 ? { label: 'Elevated', band: '60–79' } : s < 90 ? { label: 'Severe', band: '80–89' } : { label: 'Critical', band: '90–100' };
        const drawBar = (value, br, bg, bb) => {
          appCheckPage(12);
          const bY = y - 2, bH = 7, bW = CW - 24;
          doc.setFillColor(220, 220, 230);
          doc.roundedRect(MAR + 12, bY, bW, bH, 2, 2, 'F');
          const filled = Math.max(0, Math.min(100, value)) / 100 * bW;
          if (filled > 0) { doc.setFillColor(br, bg, bb); doc.roundedRect(MAR + 12, bY, filled, bH, 2, 2, 'F'); }
          y += bH + 4;
        };

        const domainBlock = (formType, o, br, bg, bb) => {
          if (!o) return;
          const meta = DOMAIN_META[formType];
          const total = o.total ?? 0;
          const cls = domainClass(total);
          aHeading(`${formType} — ${meta.title}`, 2);
          appCheckPage(18);
          doc.setFont(F, 'bold'); doc.setFontSize(12); doc.setTextColor(br, bg, bb);
          doc.text(`${Number(total).toFixed(2)} / 100`, MAR, y);
          doc.setFont(F, 'normal'); doc.setFontSize(10); doc.setTextColor(80, 80, 100);
          doc.text(`· ${cls.label} (${cls.band})`, MAR + 70, y);
          y += 16;
          if (o.indicators && typeof o.indicators === 'object') {
            doc.setFont(F, 'bold'); doc.setFontSize(8.5); doc.setTextColor(100, 100, 120);
            appCheckPage(12); doc.text('INDICATOR CONTRIBUTIONS', MAR, y); y += 12;
            Object.keys(meta.indicators).forEach(k => {
              const v = Number.isFinite(Number(o.indicators[k])) ? Number(o.indicators[k]) : 0;
              const im = meta.indicators[k];
              appCheckPage(44);
              doc.setFont(F, 'bold'); doc.setFontSize(9.5); doc.setTextColor(40, 40, 40);
              doc.text(im.label, MAR + 12, y);
              doc.setFont(F, 'normal'); doc.setFontSize(9); doc.setTextColor(100, 100, 100);
              doc.text(`${v}  (${levelLabel(v)})`, MAR + CW - doc.getTextWidth(`${v}  (${levelLabel(v)})`), y);
              y += 13;
              drawBar(v, br, bg, bb);
              doc.setFont(F, 'normal'); doc.setFontSize(8.5); doc.setTextColor(120, 120, 130);
              doc.splitTextToSize(im.desc, CW - 24).forEach(l => { appCheckPage(11); doc.text(l, MAR + 12, y); y += 11; });
              y += 4;
            });
          }
          const why = `A domain score of ${Number(total).toFixed(2)} falls in the ${cls.band} band, classified as "${cls.label}".`;
          const whyLines = doc.splitTextToSize(why, CW - 20);
          const whyH = whyLines.length * 12 + 14;
          appCheckPage(whyH + 4);
          doc.setFillColor(235, 240, 255);
          doc.roundedRect(MAR, y, CW, whyH, 3, 3, 'F');
          doc.setFont(F, 'bold'); doc.setFontSize(8.5); doc.setTextColor(60, 80, 180);
          doc.text('WHY THIS SCORE', MAR + 10, y + 11);
          doc.setFont(F, 'normal'); doc.setFontSize(9); doc.setTextColor(30, 40, 100);
          whyLines.forEach((l, i) => doc.text(l, MAR + 10, y + 11 + (i + 1) * 12));
          y += whyH + 8;
        };

        domainBlock('AEA', scoreData.aea, 180, 83, 9);
        domainBlock('AIS', scoreData.ais, 109, 40, 217);
        domainBlock('SPI', scoreData.spi, 4, 120, 87);
        aLabeledBlock('Scores Summary', compliance.scores_summary);
      } else {
        aPara('No scores recorded for this assessment.', { style: 'italic' });
      }

      // ── A4. SIA ────────────────────────────────────────────────────────────
      const siaData = raw?.sia || (siaRecords.length > 0 ? (() => {
        const sia = siaRecords[0];
        const sp = v => { try { return v ? JSON.parse(v) : null; } catch { return null; } };
        return { mode: sia.mode, status: sia.status, completed_at: sia.completed_at, aio_triggers: sp(sia.aio_findings), ddio_flags: sp(sia.ddio_flags), rsio_flags: sp(sia.rsio_flags), hpa_entries: sp(sia.hpa_entries), tre_fixes: sp(sia.tre_fixes) };
      })() : null);

      doc.addPage(); fillBg(); drawAppendixHeader();
      y = MAR + 20;
      aHeading('A4. Sociological Impact Assessment (SIA)', 1);
      if (siaData) {
        aColorBox(`${siaData.mode === 'A_include' ? 'Mode A — Included' : 'Mode B — Exempted'}   |   ${siaData.status === 'complete' ? 'Complete' : 'In Progress'}${siaData.completed_at ? '   |   Finalized: ' + new Date(siaData.completed_at).toLocaleDateString() : ''}`, 230, 235, 255);
        aMetricGrid([
          { label: 'AIO Triggers', value: siaData.aio_triggers?.length ?? 0, r: 109, g: 40, b: 217 },
          { label: 'DDIO Flags', value: siaData.ddio_flags?.length ?? 0, r: 194, g: 65, b: 12 },
          { label: 'RSIO Flags', value: siaData.rsio_flags?.length ?? 0, r: 190, g: 18, b: 60 },
          { label: 'TRE Fixes', value: siaData.tre_fixes?.length ?? 0, r: 15, g: 118, b: 110 },
        ], 4);
        if (Array.isArray(siaData.aio_triggers) && siaData.aio_triggers.length) {
          aHeading('AIO — Age Impact Triggers', 2);
          siaData.aio_triggers.forEach(t => aHarmCard(t.id, t.label, t.hpa_override || t.hpa, 245, 243, 255));
        }
        if (Array.isArray(siaData.ddio_flags) && siaData.ddio_flags.length) {
          aHeading('DDIO — Digital Divide Flags', 2);
          siaData.ddio_flags.forEach(f => aHarmCard(f.id, f.label, f.hpa_override || f.hpa, 255, 247, 237));
        }
        if (Array.isArray(siaData.rsio_flags) && siaData.rsio_flags.length) {
          aHeading('RSIO — Racialized Structural Risk', 2);
          siaData.rsio_flags.forEach(f => aHarmCard(f.id, f.label, f.hpa_override || f.hpa, 255, 241, 242));
        }
        if (Array.isArray(siaData.hpa_entries) && siaData.hpa_entries.length) {
          aHeading('HPA — Harm Ledger', 2);
          siaData.hpa_entries.forEach(h => aHarmCard(h.id, h.label, h, 238, 242, 255));
        }
        if (Array.isArray(siaData.tre_fixes) && siaData.tre_fixes.length) {
          aHeading('TRE — Required Institutional Fixes', 2);
          siaData.tre_fixes.forEach(fix => {
            const parts = [fix.finding_id];
            if (fix.l1) parts.push(`L1 (Design): ${fix.l1}`);
            if (fix.l2) parts.push(`L2 (Structural): ${fix.l2}`);
            if (fix.l3) parts.push(`L3 (Governance): ${fix.l3}`);
            aColorBox(parts.join('\n'), 240, 253, 250);
          });
        }
        aLabeledBlock('SIA Narrative', compliance.sia_section);
      } else {
        aPara('No SIA conducted for this assessment.', { style: 'italic' });
      }

      // ── A5. ASM ────────────────────────────────────────────────────────────
      doc.addPage(); fillBg(); drawAppendixHeader();
      y = MAR + 20;
      aHeading('A5. Attention Safeguard Model (ASM) Results', 1);
      const asmColor = s => s <= 30 ? [22, 163, 74] : s <= 70 ? [234, 88, 12] : [220, 38, 38];
      const asmLabel = s => s <= 30 ? 'Safe' : s <= 70 ? 'Moderate' : 'Warning';

      const asmRuns = raw?.asm_runs;
      const asmScoreData = raw?.asm_scores;
      if (Array.isArray(asmRuns) && asmRuns.length) {
        asmRuns.forEach(run => {
          const s = run.final_asm_score != null ? Number(run.final_asm_score) : null;
          const [cr, cg, cb] = s != null ? asmColor(s) : [109, 40, 217];
          const bg = [Math.min(255, cr + 200), Math.min(255, cg + 200), Math.min(255, cb + 200)];
          aColorBox([run.run_identifier, `${run.target_identifier} · ${run.target_type}`, s != null ? `Final ASM Score: ${s}/100 — ${asmLabel(s)}` : '', run.asm_determination || '', `Status: ${run.status}`, run.scorer_annotations ? `Annotations: ${run.scorer_annotations}` : ''].filter(Boolean).join('\n'), bg[0], bg[1], bg[2]);
        });
      } else if (Array.isArray(asmScoreData) && asmScoreData.length) {
        asmScoreData.forEach(a => {
          aHeading(a.snapshot_label || a.platform, 2);
          const s = a.asm_score != null ? Number(a.asm_score) : null;
          const [cr, cg, cb] = s != null ? asmColor(s) : [100, 60, 160];
          aScoreRow([{ label: `ASM Score — ${s != null ? asmLabel(s) : '—'} (higher = more harmful)`, value: s != null ? s.toFixed(2) : '—', r: cr, g: cg, b: cb }]);
          aMetricGrid([
            { label: 'Attention Pressure', value: a.attention_pressure_index != null ? Number(a.attention_pressure_index).toFixed(2) : '—', r: cr, g: cg, b: cb },
            { label: 'Safeguard Activation', value: a.safeguard_activation_frequency != null ? Number(a.safeguard_activation_frequency).toFixed(2) : '—', r: cr, g: cg, b: cb },
            { label: 'Load Volatility', value: a.attention_load_volatility != null ? Number(a.attention_load_volatility).toFixed(2) : '—', r: cr, g: cg, b: cb },
            { label: 'Recovery', value: a.recovery_score != null ? Number(a.recovery_score).toFixed(2) : '—', r: cr, g: cg, b: cb },
          ], 4);
        });
      } else if (asmPayload.length) {
        asmPayload.forEach(a => {
          aHeading(a.snapshot_label || a.platform, 2);
          const s = a.asm_score != null ? Number(a.asm_score) : null;
          const [cr, cg, cb] = s != null ? asmColor(s) : [100, 60, 160];
          aScoreRow([{ label: `ASM Score — ${s != null ? asmLabel(s) : '—'}`, value: s != null ? s.toFixed(2) : '—', r: cr, g: cg, b: cb }]);
          aMetricGrid([
            { label: 'Attention Pressure', value: a.api != null ? Number(a.api).toFixed(2) : '—', r: cr, g: cg, b: cb },
            { label: 'Safeguard Activation', value: a.safeguard_activation_frequency != null ? Number(a.safeguard_activation_frequency).toFixed(2) : '—', r: cr, g: cg, b: cb },
            { label: 'Load Volatility', value: a.attention_load_volatility != null ? Number(a.attention_load_volatility).toFixed(2) : '—', r: cr, g: cg, b: cb },
            { label: 'Recovery', value: a.recovery_score != null ? Number(a.recovery_score).toFixed(2) : '—', r: cr, g: cg, b: cb },
          ], 4);
        });
      } else {
        aPara('No ASM Scorer runs linked to this assessment.', { style: 'italic' });
      }
      aLabeledBlock('ASM Narrative', compliance.asm_section);

      // ── A6. Compliance Report ──────────────────────────────────────────────
      if (compliance && Object.keys(compliance).some(k => compliance[k])) {
        doc.addPage(); fillBg(); drawAppendixHeader();
        y = MAR + 20;
        aHeading('A6. C.A.S. Compliance Report', 1);
        aLabeledBlock('Summary', compliance.summary);
        aLabeledBlock('Scope Limits', compliance.scope_limits);
        aLabeledBlock('Findings', compliance.findings);
        aLabeledBlock('Validity', compliance.validity);
        if (compliance.ethics_disclaimer) aColorBox(compliance.ethics_disclaimer, 255, 248, 220);
      }

      // ── A7. Improvement Roadmap ────────────────────────────────────────────
      if (roadmap && Object.keys(roadmap).some(k => roadmap[k])) {
        doc.addPage(); fillBg(); drawAppendixHeader();
        y = MAR + 20;
        aHeading('A7. C.A.S. Improvement Roadmap', 1);
        aLabeledBlock('Overview', roadmap.overview);
        aNumberedList('AEA — Attention Exposure', roadmap.aea_recommendations);
        aNumberedList('AIS — Attention Inequity', roadmap.ais_recommendations);
        aNumberedList('SPI — Safeguard & Protection', roadmap.spi_recommendations);
        aNumberedList('SIA — Sociological Impact', roadmap.sia_recommendations);
        aNumberedList('ASM — Attention Safeguard Model', roadmap.asm_recommendations);
        aLabeledBlock('Validity', roadmap.validity);
        if (roadmap.ethics_disclaimer) aColorBox(roadmap.ethics_disclaimer, 255, 248, 220);
      }

      // ── A8. Evidence ───────────────────────────────────────────────────────
      if (evidence.length > 0) {
        doc.addPage(); fillBg(); drawAppendixHeader();
        y = MAR + 20;
        aHeading('A8. Evidence Log', 1);
        evidence.forEach((ev, i) => {
          const bg = i % 2 === 0 ? [235, 240, 255] : WHITE;
          doc.setFillColor(...bg);
          doc.rect(MAR, y, CW, 18, 'F');
          doc.setFont(F, 'bold'); doc.setFontSize(9); doc.setTextColor(30, 41, 80);
          doc.text(`${ev.evidence_type} — ${ev.cas_domain}`, MAR + 6, y + 12);
          doc.setFont(F, 'normal'); doc.setFontSize(9); doc.setTextColor(25, 25, 25);
          doc.text(ev.file_name || 'Unnamed', MAR + 160, y + 12);
          y += 18;
          if (y > PH - MAR - 20) { doc.addPage(); fillBg(); drawAppendixHeader(); y = MAR + 20; }
        });
        y += 8;
      }
    }

    // ── Global page numbers ────────────────────────────────────────────────
    const totalPages = doc.internal.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      doc.setFont(F, 'normal');
      doc.setFontSize(8);
      doc.setTextColor(130, 130, 140);
      doc.text(`Page ${p} of ${totalPages}`, PW / 2, PH - MAR / 2, { align: 'center' });
    }

    // ── Upload ─────────────────────────────────────────────────────────────
    const pdfBytes = doc.output('arraybuffer');
    const pdfFile = new File([pdfBytes], `research_paper_${researchPaperId}.pdf`, { type: 'application/pdf' });
    const uploadRes = await base44.asServiceRole.integrations.Core.UploadFile({ file: pdfFile });

    await base44.asServiceRole.entities.ResearchPaper.update(researchPaperId, {
      generatedPDF: uploadRes.file_url,
    });

    return Response.json({ success: true, pdfUrl: uploadRes.file_url });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});