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
    if (!paper) return Response.json({ error: 'Paper not found' }, { status: 404 });
    if (paper.createdBy !== user.email && user.role !== 'admin') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const assessment = paper.linkedAssessmentId
      ? await base44.asServiceRole.entities.Assessment.get(paper.linkedAssessmentId).catch(() => null)
      : null;

    // ── Build PDF ──────────────────────────────────────────────────────────
    const doc = new jsPDF({ unit: 'pt', format: 'letter' });
    const W = doc.internal.pageSize.getWidth();
    const H = doc.internal.pageSize.getHeight();
    const ML = 72; // margin left
    const MR = 72; // margin right
    const TW = W - ML - MR; // text width
    const navy = [26, 54, 93];
    const gold = [184, 148, 80];
    const cream = [248, 246, 240];
    const darkText = [30, 40, 60];

    let page = 1;

    function addHeader(label) {
      doc.setFillColor(...navy);
      doc.rect(0, 0, W, 52, 'F');
      doc.setFillColor(...gold);
      doc.rect(0, 52, W, 3, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(255, 255, 255);
      doc.text('C.A.S. Research Paper', ML, 28);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(...[184, 148, 80]);
      if (label) doc.text(label, ML, 44);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(200, 200, 200);
      doc.text('Institute for Digital Equity and Attention Science', W - MR, 28, { align: 'right' });
    }

    function addFooter(pageNum) {
      doc.setDrawColor(200, 200, 200);
      doc.line(ML, H - 36, W - MR, H - 36);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(120, 120, 120);
      doc.text(`Page ${pageNum}`, W / 2, H - 18, { align: 'center' });
      doc.text('"Advancing knowledge, promoting digital equity, and empowering the next generation of researchers."', W / 2, H - 6, { align: 'center' });
    }

    function stripHtml(html) {
      if (!html) return '';
      return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    }

    function addSectionHeader(doc, text, y) {
      doc.setFillColor(...navy);
      doc.rect(ML, y, TW, 24, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(255, 255, 255);
      doc.text(text, ML + 10, y + 16);
      return y + 32;
    }

    function writeText(doc, text, x, y, maxW, fontSize, style, color) {
      doc.setFont('helvetica', style || 'normal');
      doc.setFontSize(fontSize || 10);
      doc.setTextColor(...(color || darkText));
      const lines = doc.splitTextToSize(text, maxW);
      const lineH = (fontSize || 10) * 1.45;
      lines.forEach((line) => {
        if (y > H - 80) {
          addFooter(page);
          doc.addPage();
          page++;
          addHeader('');
          y = 80;
        }
        doc.text(line, x, y);
        y += lineH;
      });
      return y;
    }

    // ── PAGE 1: Title Page ─────────────────────────────────────────────────
    doc.setFillColor(...navy);
    doc.rect(0, 0, W, 90, 'F');
    doc.setFillColor(...gold);
    doc.rect(0, 90, W, 4, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(255, 255, 255);
    doc.text('Institute for Digital Equity', ML, 36);
    doc.text('and Attention Science', ML, 56);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...gold);
    doc.text('C . A . S .  R E S E A R C H  P A P E R', ML, 76);

    // I.D.E.A.S. badge
    doc.setDrawColor(...gold);
    doc.setLineWidth(1.5);
    doc.circle(W - MR - 30, 45, 28, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...gold);
    doc.text('I.D.E.A.S.', W - MR - 30, 48, { align: 'center' });

    doc.setFillColor(...cream);
    doc.rect(0, 94, W, H - 94, 'F');

    let y = 150;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(...navy);
    const titleLines = doc.splitTextToSize(paper.title || 'Untitled Research Paper', TW);
    doc.text(titleLines, ML, y);
    y += titleLines.length * 26 + 8;

    const assessmentSubtitle = assessment
      ? `${assessment.organization_name} — ${assessment.system_product_name}`
      : '';
    if (assessmentSubtitle) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(12);
      doc.setTextColor(100, 100, 120);
      doc.text(assessmentSubtitle, ML, y);
      y += 20;
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(120, 120, 120);
    doc.text(`Generated: ${new Date().toLocaleString()} · Paper ID: ${researchPaperId}`, ML, y + 8);
    y += 32;

    // Metadata table
    const meta = [
      ['Author:', paper.authorName || ''],
      ['ORCID:', paper.orcid || ''],
      ['Institution:', paper.institution || ''],
      ['Publication Type:', paper.publicationType || ''],
      ['Keywords:', paper.keywords || ''],
      ['Version:', String(paper.versionNumber || 1)],
      ['Year:', new Date().getFullYear().toString()],
    ];
    if (assessment) {
      meta.push(['Assessment Subject:', `${assessment.organization_name} — ${assessment.system_product_name}`]);
      meta.push(['Assessment Type:', assessment.assessment_type || '']);
    }
    meta.push(['Mode:', 'Research Mode (C.A.S. EDU)']);

    const colW = 130;
    meta.forEach(([label, value]) => {
      if (!value) return;
      doc.setDrawColor(...gold);
      doc.setFillColor(240, 235, 220);
      doc.rect(ML, y, colW, 18, 'FD');
      doc.setDrawColor(200, 190, 160);
      doc.rect(ML + colW, y, TW - colW, 18, 'D');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...navy);
      doc.text(label, ML + 5, y + 12);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...darkText);
      const valLines = doc.splitTextToSize(value, TW - colW - 10);
      doc.text(valLines[0], ML + colW + 5, y + 12);
      y += 18;
    });

    y += 20;
    if (assessment?.citation) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 90, 70);
      const citeLines = doc.splitTextToSize(`Citation: ${assessment.citation}`, TW);
      doc.text(citeLines, ML, y);
    }

    addFooter(page);

    // ── BODY SECTIONS ──────────────────────────────────────────────────────
    const sections = [
      { title: '1. Abstract', content: paper.abstract, required: true },
      { title: '2. Introduction', content: paper.introduction, required: true },
      { title: '3. Literature Review', content: paper.literatureReview, required: true },
    ];
    if (paper.includeMethodsSection !== false) {
      sections.push({ title: '4. Methods', content: paper.methods });
    }
    sections.push(
      { title: paper.includeMethodsSection !== false ? '5. Discussion' : '4. Discussion', content: paper.discussion, required: true },
      { title: paper.includeMethodsSection !== false ? '6. Recommendations' : '5. Recommendations', content: paper.recommendations, required: true },
      { title: paper.includeMethodsSection !== false ? '7. Conclusion' : '6. Conclusion', content: paper.conclusion, required: true },
      { title: paper.includeMethodsSection !== false ? '8. References' : '7. References', content: paper.references, required: true }
    );
    if (paper.appendix) {
      sections.push({ title: paper.includeMethodsSection !== false ? '9. Appendix' : '8. Appendix', content: paper.appendix });
    }

    for (const section of sections) {
      if (!section.content && !section.required) continue;
      doc.addPage();
      page++;
      addHeader(paper.title || '');
      y = 80;
      y = addSectionHeader(doc, section.title, y);
      y += 12;
      const text = stripHtml(section.content || '');
      if (text) {
        y = writeText(doc, text, ML, y, TW, 10, 'normal', darkText);
      }
      addFooter(page);
    }

    // ── ASSESSMENT SUMMARY APPENDIX ────────────────────────────────────────
    if (assessment) {
      doc.addPage();
      page++;
      addHeader(paper.title || '');
      y = 80;
      y = addSectionHeader(doc, 'Source Assessment Summary', y);
      y += 12;

      const assessMeta = [
        ['Organization:', assessment.organization_name || ''],
        ['System / Product:', assessment.system_product_name || ''],
        ['System Type:', assessment.system_type || ''],
        ['Primary URL:', assessment.primary_url || ''],
        ['Assessment Type:', assessment.assessment_type || ''],
        ['Status:', (assessment.status || '').toUpperCase()],
      ];
      assessMeta.forEach(([label, value]) => {
        if (!value) return;
        doc.setFillColor(240, 235, 220);
        doc.setDrawColor(...gold);
        doc.rect(ML, y, colW, 18, 'FD');
        doc.setDrawColor(200, 190, 160);
        doc.rect(ML + colW, y, TW - colW, 18, 'D');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(...navy);
        doc.text(label, ML + 5, y + 12);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...darkText);
        doc.text(String(value), ML + colW + 5, y + 12);
        y += 18;
      });
      addFooter(page);
    }

    const pdfBytes = doc.output('arraybuffer');
    const pdfBase64 = btoa(String.fromCharCode(...new Uint8Array(pdfBytes)));

    // Upload PDF
    const uploadRes = await base44.asServiceRole.integrations.Core.UploadFile({
      file: `data:application/pdf;base64,${pdfBase64}`
    });

    // Save to ResearchPaper
    await base44.asServiceRole.entities.ResearchPaper.update(researchPaperId, {
      generatedPDF: uploadRes.file_url,
      status: paper.status === 'Draft' ? 'Draft' : paper.status,
    });

    return Response.json({ success: true, pdfUrl: uploadRes.file_url });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});