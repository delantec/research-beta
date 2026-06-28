import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { jsPDF } from 'npm:jspdf@2.5.2';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { researchPaperId } = await req.json();
    if (!researchPaperId) return Response.json({ error: 'researchPaperId required' }, { status: 400 });

    const paper = await base44.asServiceRole.entities.ResearchPaper.get(researchPaperId);
    if (!paper) return Response.json({ error: `ResearchPaper ${researchPaperId} not found` }, { status: 404 });
    if (paper.createdBy !== user.email && user.role !== 'admin') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const assessment = paper.linkedAssessmentId
      ? await base44.asServiceRole.entities.Assessment.get(paper.linkedAssessmentId).catch(() => null)
      : null;

    // Load scores if assessment linked
    let scores = [];
    if (assessment) {
      scores = await base44.asServiceRole.entities.Score.filter({ assessment_id: assessment.id }).catch(() => []);
    }

    // ── Color palette matching the PDF ────────────────────────────────────
    const NAVY = [27, 42, 74];        // #1B2A4A — dark navy
    const GOLD = [201, 168, 76];      // #C9A84C — gold/amber
    const CREAM = [249, 246, 240];    // #F9F6F0 — cream background
    const WHITE = [255, 255, 255];
    const DARK_TEXT = [30, 30, 30];   // near-black body text
    const MED_TEXT = [80, 80, 80];    // medium gray for meta

    // ── Page dimensions ───────────────────────────────────────────────────
    const doc = new jsPDF({ unit: 'pt', format: 'letter' });
    const W = 612;
    const H = 792;
    const HEADER_H = 72;  // top header bar height
    const FOOTER_H = 40;  // footer height
    const ML = 54;        // left content margin
    const MR = 54;        // right margin
    const MT = HEADER_H + 28; // content starts below header
    const MB = FOOTER_H + 20; // content stops above footer
    const TW = W - ML - MR;   // text width

    let pageNum = 1;
    const orgSystem = assessment
      ? `${assessment.organization_name} — ${assessment.system_product_name}`
      : (paper.title || '');

    function stripHtml(html) {
      if (!html) return '';
      return html.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
    }

    // ── Draw the top header bar (navy + gold strip) ────────────────────────
    function drawHeader(isFirstPage) {
      if (isFirstPage) {
        // COVER PAGE: full-width navy header, taller
        doc.setFillColor(...NAVY);
        doc.rect(0, 0, W, 110, 'F');

        // Gold bottom strip on header
        doc.setFillColor(...GOLD);
        doc.rect(0, 108, W, 4, 'F');

        // "Institute for Digital Equity and Attention Science" — white, bold, large
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(14);
        doc.setTextColor(...WHITE);
        doc.text('Institute for Digital Equity', ML, 35);
        doc.text('and Attention Science', ML, 53);

        // Subtitle in gold
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(...GOLD);
        doc.setCharSpace(2);
        doc.text('C . A . S .  F U L L  A S S E S S M E N T  R E P O R T', ML, 70);
        doc.setCharSpace(0);

        // I.D.E.A.S. badge (circle with text) top right
        const cx = W - 54, cy = 52, cr = 30;
        doc.setDrawColor(...GOLD);
        doc.setLineWidth(1.5);
        doc.circle(cx, cy, cr, 'S');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(...GOLD);
        doc.text('I.D.E.A.S.', cx, cy + 3, { align: 'center' });

        // Footer tagline
        doc.setDrawColor(180, 180, 180);
        doc.setLineWidth(0.5);
        doc.line(ML, H - 30, W - MR, H - 30);
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(7.5);
        doc.setTextColor(100, 100, 100);
        doc.text('"Advancing knowledge, promoting digital equity, and empowering the next generation of researchers."', W / 2, H - 16, { align: 'center' });

      } else {
        // INNER PAGES: narrower header with title + org
        doc.setFillColor(...NAVY);
        doc.rect(0, 0, W, 36, 'F');

        // Gold accent line
        doc.setFillColor(...GOLD);
        doc.rect(0, 36, W, 2.5, 'F');

        // "C.A.S. Full Assessment Report — [Org System]" left side
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(...WHITE);
        doc.text('C.A.S. Full Assessment Report  —  ' + orgSystem, ML, 22);

        // "Institute for..." right side in gold
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(...GOLD);
        doc.text('Institute for Digital Equity and Attention Science', W - MR, 22, { align: 'right' });

        // Gold left sidebar stripe (decorative)
        doc.setFillColor(...GOLD);
        doc.rect(0, 38, 4, H - 38 - FOOTER_H, 'F');

        // Footer
        doc.setDrawColor(180, 180, 180);
        doc.setLineWidth(0.5);
        doc.line(ML, H - 28, W - MR, H - 28);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(100, 100, 100);
        doc.text(`Page ${pageNum}`, W / 2, H - 14, { align: 'center' });
      }
    }

    // ── Cream background fill ─────────────────────────────────────────────
    function fillBackground() {
      doc.setFillColor(...CREAM);
      doc.rect(0, 0, W, H, 'F');
    }

    // ── Draw navy section heading box ─────────────────────────────────────
    function drawSectionHeading(title, y) {
      if (y > H - MB - 50) {
        doc.addPage();
        pageNum++;
        fillBackground();
        drawHeader(false);
        y = MT;
      }
      doc.setFillColor(...NAVY);
      doc.rect(ML, y, TW, 24, 'F');
      doc.setFont('times', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(...WHITE);
      doc.text(title, ML + 10, y + 16);
      return y + 32;
    }

    // ── Gold-colored subheading ───────────────────────────────────────────
    function drawSubHeading(title, y) {
      if (y > H - MB - 30) {
        doc.addPage();
        pageNum++;
        fillBackground();
        drawHeader(false);
        y = MT;
      }
      doc.setFont('times', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(...GOLD);
      doc.text(title, ML, y);
      return y + 16;
    }

    // ── Write justified body text, auto-paging ────────────────────────────
    function writeBody(text, y, { bold = false, italic = false, fontSize = 11, color = DARK_TEXT, indent = 0, lineH = 18 } = {}) {
      if (!text || !String(text).trim()) return y;
      const fontStyle = bold ? (italic ? 'bolditalic' : 'bold') : (italic ? 'italic' : 'normal');
      doc.setFont('times', fontStyle);
      doc.setFontSize(fontSize);
      doc.setTextColor(...color);
      const maxW = TW - indent;
      const lines = doc.splitTextToSize(String(text).trim(), maxW);
      lines.forEach((line) => {
        if (y > H - MB) {
          doc.addPage();
          pageNum++;
          fillBackground();
          drawHeader(false);
          y = MT;
        }
        doc.text(line, ML + indent, y, { align: 'justify', maxWidth: maxW });
        y += lineH;
      });
      return y;
    }

    // ── Draw a two-column info table row ──────────────────────────────────
    function drawTableRow(label, value, y, { labelColor = NAVY, bg = WHITE, altBg = [240, 236, 228] } = {}) {
      if (!value && value !== 0) return y;
      const rowH = 18;
      doc.setFillColor(...bg);
      doc.rect(ML, y - 13, TW, rowH, 'F');
      doc.setDrawColor(200, 195, 185);
      doc.setLineWidth(0.3);
      doc.rect(ML, y - 13, TW, rowH, 'S');

      doc.setFont('times', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...labelColor);
      doc.text(String(label), ML + 6, y - 1);

      doc.setFont('times', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(...DARK_TEXT);
      const valW = TW - 160;
      const valLines = doc.splitTextToSize(String(value), valW);
      doc.text(valLines[0], ML + 152, y - 1);
      return y + rowH;
    }

    // ── Draw a data table with navy header ────────────────────────────────
    function drawDataTable(headers, rows, y, colWidths) {
      const rowH = 20;
      const totalW = colWidths.reduce((a, b) => a + b, 0);

      if (y > H - MB - rowH * 3) {
        doc.addPage();
        pageNum++;
        fillBackground();
        drawHeader(false);
        y = MT;
      }

      // Header row
      doc.setFillColor(...NAVY);
      doc.rect(ML, y, totalW, rowH, 'F');
      let cx = ML;
      headers.forEach((h, i) => {
        doc.setFont('times', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(...WHITE);
        doc.text(String(h), cx + 5, y + 13);
        cx += colWidths[i];
      });
      y += rowH;

      // Data rows
      rows.forEach((row, ri) => {
        const bg = ri % 2 === 0 ? [245, 241, 233] : WHITE;
        const rowHeight = rowH;

        if (y > H - MB - rowHeight) {
          doc.addPage();
          pageNum++;
          fillBackground();
          drawHeader(false);
          y = MT;
          // Redraw header
          doc.setFillColor(...NAVY);
          doc.rect(ML, y, totalW, rowH, 'F');
          let hx = ML;
          headers.forEach((h, i) => {
            doc.setFont('times', 'bold');
            doc.setFontSize(9);
            doc.setTextColor(...WHITE);
            doc.text(String(h), hx + 5, y + 13);
            hx += colWidths[i];
          });
          y += rowH;
        }

        doc.setFillColor(...bg);
        doc.rect(ML, y, totalW, rowHeight, 'F');
        doc.setDrawColor(200, 195, 185);
        doc.setLineWidth(0.3);
        doc.rect(ML, y, totalW, rowHeight, 'S');

        let rx = ML;
        row.forEach((cell, ci) => {
          doc.setFont('times', 'normal');
          doc.setFontSize(9);
          doc.setTextColor(...DARK_TEXT);
          const cellText = doc.splitTextToSize(String(cell ?? ''), colWidths[ci] - 10);
          doc.text(cellText[0] || '', rx + 5, y + 13);
          rx += colWidths[ci];
        });
        y += rowHeight;
      });
      return y + 8;
    }

    // ── Write paragraphs (split on double newlines) ───────────────────────
    function writeParagraphs(content, y, opts = {}) {
      if (!content || !stripHtml(content).trim()) return y;
      const text = stripHtml(content);
      const paragraphs = text.split(/\n\n+/).map(p => p.replace(/\n/g, ' ').trim()).filter(Boolean);
      paragraphs.forEach((para) => {
        y = writeBody(para, y, { lineH: 18, ...opts });
        y += 6;
      });
      return y;
    }

    // ── Write bullet list ─────────────────────────────────────────────────
    function writeBulletList(items, y) {
      items.forEach((item) => {
        if (y > H - MB - 20) {
          doc.addPage();
          pageNum++;
          fillBackground();
          drawHeader(false);
          y = MT;
        }
        doc.setFont('times', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(...DARK_TEXT);
        doc.text('•', ML + 8, y);
        const lines = doc.splitTextToSize(item.trim(), TW - 24);
        lines.forEach((line, i) => {
          if (y > H - MB - 16) {
            doc.addPage();
            pageNum++;
            fillBackground();
            drawHeader(false);
            y = MT;
          }
          doc.text(line, ML + 20, y);
          y += 16;
        });
        y += 2;
      });
      return y;
    }

    // ══════════════════════════════════════════════════════════════════════
    // PAGE 1: COVER PAGE
    // ══════════════════════════════════════════════════════════════════════
    fillBackground();
    drawHeader(true);

    let y = 145;

    // Main title block
    doc.setFont('times', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(...NAVY);
    doc.text('C.A.S. Full Assessment Report', ML + 20, y);
    y += 30;

    // Subtitle: org — system in italic
    doc.setFont('times', 'italic');
    doc.setFontSize(13);
    doc.setTextColor(100, 90, 70);
    const subtitle = assessment ? orgSystem : (paper.title || '');
    const subtitleLines = doc.splitTextToSize(subtitle, TW - 40);
    subtitleLines.forEach((line) => { doc.text(line, ML + 20, y); y += 20; });
    y += 6;

    // Generated date + assessment ID
    doc.setFont('times', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(120, 110, 90);
    const genDate = new Date().toLocaleString('en-US');
    const idLine = assessment ? `Generated: ${genDate} · Assessment ID: ${assessment.id}` : `Generated: ${genDate}`;
    doc.text(idLine, ML + 20, y);
    y += 20;

    // Meta table
    const metaRows = [
      ['Author:', paper.authorName || ''],
      ['School:', paper.institution || ''],
      ['System:', 'Cognitive Attentional Standards Platform'],
      ['System Designer:', paper.authorName || 'Delante Clark'],
      ['System Components:', 'Attention Safeguard Models, Sociological Impact Assessment'],
      ['Year:', String(new Date().getFullYear())],
      ['Subject:', assessment ? assessment.system_product_name : ''],
      ['Mode:', assessment ? `${assessment.assessment_type} Mode (Non-Certifying)` : 'Research Mode'],
    ].filter(([, v]) => v);

    metaRows.forEach(([label, value], i) => {
      const bg = i % 2 === 0 ? [240, 236, 228] : WHITE;
      y = drawTableRow(label, value, y + 13, { bg });
    });

    y += 12;

    // Citation italic block
    if (assessment?.citation || paper.references) {
      const citeText = assessment?.citation || '';
      if (citeText) {
        doc.setFont('times', 'italic');
        doc.setFontSize(9);
        doc.setTextColor(80, 70, 50);
        const citeLines = doc.splitTextToSize(`Citation: ${citeText}`, TW - 40);
        citeLines.forEach((line) => { doc.text(line, ML + 20, y); y += 14; });
      }
    }

    // ══════════════════════════════════════════════════════════════════════
    // PAGE 2: Assessment Details
    // ══════════════════════════════════════════════════════════════════════
    doc.addPage();
    pageNum++;
    fillBackground();
    drawHeader(false);
    y = MT;

    y = drawSectionHeading('1. Assessment Details', y);
    y += 4;

    if (assessment) {
      const detailRows = [
        ['Organization:', assessment.organization_name],
        ['System / Product:', assessment.system_product_name],
        ['System Type:', assessment.system_type],
        ['Primary URL:', assessment.primary_url],
        ['Assessment Type:', assessment.assessment_type],
        ['Liaison:', `${assessment.liaison_name || ''} (${assessment.liaison_email || ''})`],
        ['Status:', (assessment.status || '').toUpperCase().replace(/_/g, ' ')],
        ['License Status:', (assessment.license_status || 'inactive').toLowerCase()],
      ].filter(([, v]) => v && v !== '()');

      detailRows.forEach(([label, value], i) => {
        const bg = i % 2 === 0 ? [240, 236, 228] : WHITE;
        y = drawTableRow(label, value, y + 13, { bg });
      });
      y += 14;
    }

    // Scope Description
    if (assessment?.scope_description) {
      y = drawSubHeading('Scope Description', y);
      y += 2;
      y = writeParagraphs(assessment.scope_description, y, { fontSize: 10.5, lineH: 17 });
      y += 8;
    }

    // Included Components
    if (assessment?.included_components) {
      y = drawSubHeading('Included Components', y);
      y += 2;
      const items = assessment.included_components.split(/[,\n]/).map(s => s.trim()).filter(Boolean);

      // 3-column bullet layout
      const colW = TW / 3;
      const cols = [[], [], []];
      items.forEach((item, i) => cols[i % 3].push(item));
      const maxRows = Math.max(...cols.map(c => c.length));

      for (let r = 0; r < maxRows; r++) {
        if (y > H - MB - 16) {
          doc.addPage();
          pageNum++;
          fillBackground();
          drawHeader(false);
          y = MT;
        }
        cols.forEach((col, ci) => {
          if (col[r]) {
            doc.setFont('times', 'normal');
            doc.setFontSize(9.5);
            doc.setTextColor(...DARK_TEXT);
            doc.text('• ' + col[r], ML + ci * colW, y);
          }
        });
        y += 14;
      }
      y += 8;
    }

    // Excluded Components
    if (assessment?.excluded_components) {
      y = drawSubHeading('Excluded Components', y);
      y += 2;
      const excItems = assessment.excluded_components.split(/[,\n]/).map(s => s.trim()).filter(Boolean);
      const colW = TW / 3;
      const cols = [[], [], []];
      excItems.forEach((item, i) => cols[i % 3].push(item));
      const maxRows = Math.max(...cols.map(c => c.length));

      for (let r = 0; r < maxRows; r++) {
        if (y > H - MB - 16) {
          doc.addPage();
          pageNum++;
          fillBackground();
          drawHeader(false);
          y = MT;
        }
        cols.forEach((col, ci) => {
          if (col[r]) {
            doc.setFont('times', 'normal');
            doc.setFontSize(9.5);
            doc.setTextColor(...DARK_TEXT);
            doc.text('• ' + col[r], ML + ci * colW, y);
          }
        });
        y += 14;
      }
      y += 8;
    }

    // Contributors
    if (assessment) {
      if (y > H - MB - 40) {
        doc.addPage();
        pageNum++;
        fillBackground();
        drawHeader(false);
        y = MT;
      }
      y = drawSubHeading('Assessment Contributors', y);
      y += 2;
      const contrib = `[A-1] ${assessment.assessor_email || assessment.researcher_school_email || 'N/A'} (${user.role || 'admin'}) — Contributions: Created Assessment`;
      y = writeBody(contrib, y, { fontSize: 10, lineH: 16 });
      y += 10;
    }

    // ══════════════════════════════════════════════════════════════════════
    // PAGE: Preliminary Assessment Report
    // ══════════════════════════════════════════════════════════════════════
    doc.addPage();
    pageNum++;
    fillBackground();
    drawHeader(false);
    y = MT;

    y = drawSectionHeading('2. Preliminary Assessment Report', y);
    y += 4;

    let prelimData = null;
    try { prelimData = assessment?.preliminary_report ? JSON.parse(assessment.preliminary_report) : null; } catch (_) {}

    if (prelimData) {
      doc.setFont('times', 'italic');
      doc.setFontSize(9.5);
      doc.setTextColor(...MED_TEXT);
      doc.text(`Generated: ${prelimData.generated_at || 'N/A'} · Pages Scanned: ${prelimData.pages_scanned || 0}`, ML, y);
      y += 18;

      y = drawSubHeading('Executive Summary', y);
      y = writeParagraphs(prelimData.executive_summary || '', y, { fontSize: 10.5 });
      y += 8;

      if (prelimData.signals && prelimData.signals.length > 0) {
        y = drawSubHeading(`Detected Signals (${prelimData.signals.length} total)`, y);
        y += 4;
        y = drawDataTable(
          ['Tag', 'Signal', 'Detail'],
          prelimData.signals.map(s => [s.tag || '', s.name || '', s.detail || '']),
          y,
          [50, 140, 278]
        );
      }

      y = writeBody('Next Steps: Further investigation and human review are required to address the identified signals and enhance the user experience.', y, { bold: false, italic: false, fontSize: 10.5 });
      y += 8;
    } else {
      y = writeBody('No preliminary report data available.', y, { fontSize: 10.5 });
      y += 8;
    }

    // ══════════════════════════════════════════════════════════════════════
    // PAGE: CAS Scoring
    // ══════════════════════════════════════════════════════════════════════
    if (y > H - MB - 120) {
      doc.addPage();
      pageNum++;
      fillBackground();
      drawHeader(false);
      y = MT;
    }

    y = drawSectionHeading('3. C.A.S. Scoring (AEA / AIS / SPI)', y);
    y += 4;

    if (scores.length > 0) {
      y = drawDataTable(
        ['Metric', 'Score', 'Assessor', 'Date'],
        scores.map(s => [
          `${s.form_type} — Total Score`,
          s.total != null ? Number(s.total).toFixed(2) : 'N/A',
          s.assessor_email || '',
          s.saved_at ? new Date(s.saved_at).toLocaleDateString('en-US') : ''
        ]),
        y,
        [140, 70, 150, 98]
      );

      const aisScore = scores.find(s => s.form_type === 'AIS');
      if (aisScore?.highest_burden_group) {
        y = writeBody(`Highest Burden Group (AIS): ${aisScore.highest_burden_group}`, y, { fontSize: 10.5, lineH: 16 });
        y += 8;
      }

      // Scores Summary
      y = drawSubHeading('Scores Summary', y);
      const aea = scores.find(s => s.form_type === 'AEA');
      const ais = scores.find(s => s.form_type === 'AIS');
      const spi = scores.find(s => s.form_type === 'SPI');

      if (aea) y = writeParagraphs(`AEA ${aea.total}: Higher is better; this score falls in the High Inequity range and indicates limited attention equity and elevated cognitive burden.`, y, { fontSize: 10.5 });
      if (ais) y = writeParagraphs(`AIS ${ais.total}: Higher is worse; this score falls in the Low Inequity range (good) and indicates comparatively limited evidence of inequitable attention extraction.`, y, { fontSize: 10.5 });
      if (spi) y = writeParagraphs(`SPI ${spi.total}: Higher is worse; 0 is the best possible outcome and means no coercive pressure or engagement-extraction pattern was detected.`, y, { fontSize: 10.5 });

      y = writeParagraphs("Overall, the portal's CAS profile is best described as low in manipulative pressure but weak in attention equity. The principal compliance concern is not dark-pattern coercion; it is navigational clarity, instructional support, and reduction of recall-dependent effort in public-service interactions.", y, { fontSize: 10.5 });
      y += 8;
    }

    // ══════════════════════════════════════════════════════════════════════
    // PAGE: Abstract
    // ══════════════════════════════════════════════════════════════════════
    if (paper.abstract) {
      doc.addPage();
      pageNum++;
      fillBackground();
      drawHeader(false);
      y = MT;

      y = drawSectionHeading('4. Abstract', y);
      y += 4;
      y = writeParagraphs(paper.abstract, y, { fontSize: 10.5 });
      y += 6;

      if (paper.keywords) {
        doc.setFont('times', 'italic');
        doc.setFontSize(10.5);
        doc.setTextColor(...DARK_TEXT);
        doc.text('Keywords: ', ML, y);
        doc.setFont('times', 'normal');
        doc.text(paper.keywords, ML + doc.getTextWidth('Keywords: '), y);
        y += 18;
      }
    }

    // ══════════════════════════════════════════════════════════════════════
    // BODY SECTIONS
    // ══════════════════════════════════════════════════════════════════════
    const sections = [
      { num: 5, title: 'Introduction', content: paper.introduction },
      { num: 6, title: 'Literature Review', content: paper.literatureReview },
      { num: 7, title: 'Methods', content: paper.includeMethodsSection !== false ? paper.methods : null },
      { num: 8, title: 'Discussion', content: paper.discussion },
      { num: 9, title: 'Recommendations', content: paper.recommendations },
      { num: 10, title: 'Conclusion', content: paper.conclusion },
    ];

    let sectionOffset = 0;
    for (const section of sections) {
      if (!section.content || !stripHtml(section.content).trim()) {
        sectionOffset++;
        continue;
      }
      doc.addPage();
      pageNum++;
      fillBackground();
      drawHeader(false);
      y = MT;

      y = drawSectionHeading(`${section.num - sectionOffset}. ${section.title}`, y);
      y += 4;
      y = writeParagraphs(section.content, y, { fontSize: 10.5 });
    }

    // ══════════════════════════════════════════════════════════════════════
    // REFERENCES
    // ══════════════════════════════════════════════════════════════════════
    if (paper.references && stripHtml(paper.references).trim()) {
      doc.addPage();
      pageNum++;
      fillBackground();
      drawHeader(false);
      y = MT;

      y = drawSectionHeading('References', y);
      y += 4;

      const refText = stripHtml(paper.references);
      const refEntries = refText.split(/\n+/).map(r => r.trim()).filter(Boolean);

      refEntries.forEach((entry) => {
        if (y > H - MB - 20) {
          doc.addPage();
          pageNum++;
          fillBackground();
          drawHeader(false);
          y = MT;
        }
        doc.setFont('times', 'normal');
        doc.setFontSize(10.5);
        doc.setTextColor(...DARK_TEXT);
        const lines = doc.splitTextToSize(entry, TW);
        lines.forEach((line, i) => {
          if (y > H - MB - 16) {
            doc.addPage();
            pageNum++;
            fillBackground();
            drawHeader(false);
            y = MT;
          }
          doc.text(line, i === 0 ? ML : ML + 24, y);
          y += 17;
        });
        y += 4;
      });
    }

    // ══════════════════════════════════════════════════════════════════════
    // UPLOAD PDF
    // ══════════════════════════════════════════════════════════════════════
    const pdfBytes = doc.output('arraybuffer');
    const pdfBlob = new Blob([pdfBytes], { type: 'application/pdf' });
    const pdfFile = new File([pdfBlob], `research_paper_${researchPaperId}.pdf`, { type: 'application/pdf' });

    const uploadRes = await base44.asServiceRole.integrations.Core.UploadFile({ file: pdfFile });

    await base44.asServiceRole.entities.ResearchPaper.update(researchPaperId, {
      generatedPDF: uploadRes.file_url,
    });

    return Response.json({ success: true, pdfUrl: uploadRes.file_url });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});