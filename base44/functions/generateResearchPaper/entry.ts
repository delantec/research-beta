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
    if (!paper) return Response.json({ error: `Entity ResearchPaper with ID ${researchPaperId} not found` }, { status: 404 });
    if (paper.createdBy !== user.email && user.role !== 'admin') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const assessment = paper.linkedAssessmentId
      ? await base44.asServiceRole.entities.Assessment.get(paper.linkedAssessmentId).catch(() => null)
      : null;

    // ── APA 7th Edition Document Setup ─────────────────────────────────────
    // Letter: 8.5 x 11 inches = 612 x 792 pt
    const doc = new jsPDF({ unit: 'pt', format: 'letter' });
    const W = 612;
    const H = 792;
    const ML = 72;   // 1 inch left margin
    const MR = 72;   // 1 inch right margin
    const MT = 72;   // 1 inch top margin
    const MB = 72;   // 1 inch bottom margin
    const TW = W - ML - MR; // 468pt text width
    const FS = 12;           // 12pt Times New Roman
    const LINE_H = FS * 2;   // double spacing = 24pt
    const PARA_INDENT = 36;  // 0.5 inch first-line indent

    let pageNum = 1;

    function stripHtml(html) {
      if (!html) return '';
      return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    }

    function addPageNumber() {
      doc.setFont('times', 'normal');
      doc.setFontSize(FS);
      doc.setTextColor(0, 0, 0);
      doc.text(String(pageNum), W - MR, MT - 24, { align: 'right' });
    }

    // Write body text with double spacing, auto page breaks, optional first-line indent
    function writeBody(text, y, { indent = false } = {}) {
      if (!text || !text.trim()) return y;
      doc.setFont('times', 'normal');
      doc.setFontSize(FS);
      doc.setTextColor(0, 0, 0);
      const maxW = indent ? TW - PARA_INDENT : TW;
      const x = indent ? ML + PARA_INDENT : ML;
      const lines = doc.splitTextToSize(text.trim(), maxW);
      lines.forEach((line, i) => {
        if (y > H - MB - LINE_H) {
          doc.addPage();
          pageNum++;
          addPageNumber();
          y = MT;
        }
        // First line of paragraph gets indent if requested
        const lineX = (indent && i === 0) ? ML + PARA_INDENT : (indent ? ML : ML);
        doc.text(line, indent && i === 0 ? ML + PARA_INDENT : ML, y);
        y += LINE_H;
      });
      return y;
    }

    // APA Level 1 heading: centered, bold
    function writeLvl1Heading(text, y) {
      if (y > H - MB - LINE_H * 2) {
        doc.addPage();
        pageNum++;
        addPageNumber();
        y = MT;
      }
      doc.setFont('times', 'bold');
      doc.setFontSize(FS);
      doc.setTextColor(0, 0, 0);
      doc.text(text, W / 2, y, { align: 'center' });
      return y + LINE_H;
    }

    // Split text into paragraphs and write each with indentation
    function writeParagraphs(content, y) {
      if (!content || !content.trim()) return y;
      const text = stripHtml(content);
      const paragraphs = text.split(/\n\n+/).map(p => p.replace(/\n/g, ' ').trim()).filter(Boolean);
      paragraphs.forEach((para) => {
        y = writeBody(para, y, { indent: true });
        y += 0; // no extra space between paragraphs in APA
      });
      return y;
    }

    // ── PAGE 1: APA Title Page ─────────────────────────────────────────────
    addPageNumber();

    // Title page content is centered, double-spaced, no indent
    // Per APA 7: about 3-4 blank lines from top, then title
    let y = MT + LINE_H * 3;

    // Paper Title — Bold, centered
    doc.setFont('times', 'bold');
    doc.setFontSize(FS);
    doc.setTextColor(0, 0, 0);
    const titleLines = doc.splitTextToSize(paper.title || 'Untitled Research Paper', TW);
    titleLines.forEach((line) => {
      doc.text(line, W / 2, y, { align: 'center' });
      y += LINE_H;
    });

    y += LINE_H; // blank line

    // Author Name — normal, centered
    if (paper.authorName) {
      doc.setFont('times', 'normal');
      doc.text(paper.authorName, W / 2, y, { align: 'center' });
      y += LINE_H;
    }

    // ORCID — normal, centered
    if (paper.orcid) {
      doc.setFont('times', 'normal');
      doc.text(`ORCID: ${paper.orcid}`, W / 2, y, { align: 'center' });
      y += LINE_H;
    }

    // Institution — normal, centered
    if (paper.institution) {
      doc.setFont('times', 'normal');
      doc.text(paper.institution, W / 2, y, { align: 'center' });
      y += LINE_H;
    }

    // Date — normal, centered
    const dateStr = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    doc.setFont('times', 'normal');
    doc.text(dateStr, W / 2, y, { align: 'center' });
    y += LINE_H;

    // Assessment subject line
    if (assessment) {
      y += LINE_H;
      doc.setFont('times', 'italic');
      doc.text(`${assessment.organization_name} — ${assessment.system_product_name}`, W / 2, y, { align: 'center' });
      y += LINE_H;
    }

    // Note at bottom of title page
    if (assessment?.citation) {
      y = H - MB - LINE_H * 3;
      doc.setFont('times', 'italic');
      doc.setFontSize(10);
      const citeLines = doc.splitTextToSize(`Author Note: ${assessment.citation}`, TW);
      citeLines.forEach((line) => {
        doc.text(line, ML, y);
        y += LINE_H * 0.85;
      });
    }

    // ── PAGE 2: Abstract ───────────────────────────────────────────────────
    if (paper.abstract) {
      doc.addPage();
      pageNum++;
      addPageNumber();
      y = MT;

      y = writeLvl1Heading('Abstract', y);
      y += 0;

      // Abstract body: no indent, single paragraph
      const abstractText = stripHtml(paper.abstract);
      y = writeBody(abstractText, y, { indent: false });
      y += LINE_H;

      // Keywords
      if (paper.keywords) {
        doc.setFont('times', 'italic');
        doc.setFontSize(FS);
        doc.setTextColor(0, 0, 0);
        doc.text('Keywords:', ML, y);
        const kwWidth = doc.getTextWidth('Keywords: ');
        doc.setFont('times', 'normal');
        const kwLines = doc.splitTextToSize(paper.keywords, TW - kwWidth);
        doc.text(kwLines[0], ML + kwWidth, y);
        if (kwLines.length > 1) {
          y += LINE_H;
          kwLines.slice(1).forEach((l) => {
            doc.text(l, ML + kwWidth, y);
            y += LINE_H;
          });
        } else {
          y += LINE_H;
        }
      }
    }

    // ── BODY SECTIONS (start on page 3+) ───────────────────────────────────
    const bodySections = [
      { title: 'Introduction', content: paper.introduction },
      { title: 'Literature Review', content: paper.literatureReview },
    ];
    if (paper.includeMethodsSection !== false && paper.methods) {
      bodySections.push({ title: 'Methods', content: paper.methods });
    }
    bodySections.push(
      { title: 'Discussion', content: paper.discussion },
      { title: 'Recommendations', content: paper.recommendations },
      { title: 'Conclusion', content: paper.conclusion },
    );

    // Introduction starts on new page
    let firstBodySection = true;
    for (const section of bodySections) {
      if (!section.content || !stripHtml(section.content).trim()) continue;

      if (firstBodySection) {
        doc.addPage();
        pageNum++;
        addPageNumber();
        y = MT;
        firstBodySection = false;
      }

      y = writeLvl1Heading(section.title, y);
      y = writeParagraphs(section.content, y);
      y += LINE_H;

      // Start each section on same page unless running out of space
      // (sections continue on same page per APA unless it's References/Appendix)
    }

    // ── REFERENCES PAGE ────────────────────────────────────────────────────
    if (paper.references && stripHtml(paper.references).trim()) {
      doc.addPage();
      pageNum++;
      addPageNumber();
      y = MT;

      y = writeLvl1Heading('References', y);

      const refText = stripHtml(paper.references);
      const refEntries = refText.split(/\n+/).map(r => r.trim()).filter(Boolean);

      refEntries.forEach((entry) => {
        if (y > H - MB - LINE_H) {
          doc.addPage();
          pageNum++;
          addPageNumber();
          y = MT;
        }
        // Hanging indent: first line at ML, wraps at ML + PARA_INDENT
        doc.setFont('times', 'normal');
        doc.setFontSize(FS);
        const firstLineW = TW;
        const wrapW = TW - PARA_INDENT;
        const allLines = doc.splitTextToSize(entry, firstLineW);

        // First line at ML, continuation lines at ML + PARA_INDENT
        allLines.forEach((line, i) => {
          if (y > H - MB - LINE_H) {
            doc.addPage();
            pageNum++;
            addPageNumber();
            y = MT;
          }
          doc.text(line, i === 0 ? ML : ML + PARA_INDENT, y);
          y += LINE_H;
        });
      });
    }

    // ── APPENDIX ───────────────────────────────────────────────────────────
    if (paper.appendix && stripHtml(paper.appendix).trim()) {
      doc.addPage();
      pageNum++;
      addPageNumber();
      y = MT;

      y = writeLvl1Heading('Appendix A', y);
      y = writeParagraphs(paper.appendix, y);
    }

    // ── Assessment Summary as final appendix ───────────────────────────────
    if (assessment) {
      const appendixLabel = paper.appendix ? 'Appendix B' : 'Appendix A';
      doc.addPage();
      pageNum++;
      addPageNumber();
      y = MT;

      y = writeLvl1Heading(appendixLabel, y);
      y += LINE_H;

      doc.setFont('times', 'bold');
      doc.setFontSize(FS);
      doc.text('C.A.S. Assessment Summary', W / 2, y, { align: 'center' });
      y += LINE_H * 2;

      const assessMeta = [
        ['Organization:', assessment.organization_name || ''],
        ['System / Product:', assessment.system_product_name || ''],
        ['System Type:', assessment.system_type || ''],
        ['Primary URL:', assessment.primary_url || ''],
        ['Assessment Type:', assessment.assessment_type || ''],
        ['Status:', (assessment.status || '').toUpperCase()],
        ['Researcher:', assessment.researcher_full_name || ''],
        ['Institution:', assessment.researcher_school || ''],
      ];

      // Simple two-col table using text
      assessMeta.forEach(([label, value]) => {
        if (!value) return;
        if (y > H - MB - LINE_H) {
          doc.addPage();
          pageNum++;
          addPageNumber();
          y = MT;
        }
        doc.setFont('times', 'bold');
        doc.setFontSize(FS);
        doc.text(label, ML, y);
        doc.setFont('times', 'normal');
        const valLines = doc.splitTextToSize(String(value), TW - 160);
        doc.text(valLines[0], ML + 160, y);
        y += LINE_H;
      });
    }

    // ── Upload PDF ─────────────────────────────────────────────────────────
    const pdfBytes = doc.output('arraybuffer');
    const pdfBlob = new Blob([pdfBytes], { type: 'application/pdf' });
    const pdfFile = new File([pdfBlob], `research_paper_${researchPaperId}.pdf`, { type: 'application/pdf' });

    const uploadRes = await base44.asServiceRole.integrations.Core.UploadFile({
      file: pdfFile
    });

    await base44.asServiceRole.entities.ResearchPaper.update(researchPaperId, {
      generatedPDF: uploadRes.file_url,
    });

    return Response.json({ success: true, pdfUrl: uploadRes.file_url });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});