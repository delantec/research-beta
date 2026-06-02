import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { jsPDF } from 'npm:jspdf@4.0.0';

// Permanent hardcoded cover logo — always used on the cover page
const COVER_LOGO_URL = "https://media.base44.com/images/public/69e7e05147c3ed137eb5a82b/1f51b906c_SUPERLOGO.png";

// ─── Constants ────────────────────────────────────────────────────────────────
const PAGE_W = 210;       // mm (A4)
const PAGE_H = 297;
const MARGIN = 20;
const CONTENT_W = PAGE_W - MARGIN * 2;
const FOOTER_H = 12;
const SAFE_BOTTOM = PAGE_H - FOOTER_H - 6;
const HEADER_Y = MARGIN - 2;

// ─── Utilities ────────────────────────────────────────────────────────────────

function fmtDate(iso) {
  if (!iso) return '—';
  try { return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }); }
  catch { return iso; }
}

function fmtDateTime(iso) {
  if (!iso) return '—';
  try { return new Date(iso).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }); }
  catch { return iso; }
}

function cap(str) {
  if (!str) return '—';
  return str.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

// Get image dimensions from base64 PNG/JPEG to compute aspect ratio
async function getImageDimensions(base64) {
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    // PNG: width at bytes 16-19, height at 20-23
    if (bytes[0] === 0x89 && bytes[1] === 0x50) {
      const w = (bytes[16] << 24) | (bytes[17] << 16) | (bytes[18] << 8) | bytes[19];
      const h = (bytes[20] << 24) | (bytes[21] << 16) | (bytes[22] << 8) | bytes[23];
      if (w > 0 && h > 0) return { width: w, height: h };
    }
    // JPEG: scan for SOF marker
    let i = 2;
    while (i < bytes.length - 8) {
      if (bytes[i] === 0xFF && (bytes[i+1] & 0xF0) === 0xC0 && bytes[i+1] !== 0xFF) {
        const h = (bytes[i+5] << 8) | bytes[i+6];
        const w = (bytes[i+7] << 8) | bytes[i+8];
        if (w > 0 && h > 0) return { width: w, height: h };
      }
      i++;
    }
  } catch (_) {}
  return null;
}

// ─── PDF Builder ──────────────────────────────────────────────────────────────

class PDFBuilder {
  constructor(doc, logoBase64, logoDims, companyName, exportedByName, exportedByEmail, exportDate, exportDateTime) {
    this.doc = doc;
    this.logoBase64 = logoBase64;
    this.logoDims = logoDims; // { width, height } in pixels
    this.companyName = companyName;
    this.exportedByName = exportedByName;
    this.exportedByEmail = exportedByEmail;
    this.exportDate = exportDate;
    this.exportDateTime = exportDateTime;
    this.pageNum = 0;
    this.tocEntries = [];
    this.y = MARGIN;
  }

  // ── Page management ──────────────────────────────────────────────────────

  addPage(sectionTitle = '') {
    if (this.pageNum > 0) this._drawFooter();
    this.doc.addPage();
    this.pageNum++;
    this.y = MARGIN + 8;
    if (sectionTitle) this._drawRunningHeader(sectionTitle);
  }

  checkY(needed = 10, sectionTitle = '') {
    if (this.y + needed > SAFE_BOTTOM) {
      this.addPage(sectionTitle);
      return true;
    }
    return false;
  }

  // ── Footer & running header ──────────────────────────────────────────────

  _drawFooter() {
    const doc = this.doc;
    const fy = PAGE_H - FOOTER_H;

    // Subtle rule
    doc.setDrawColor(210, 215, 230);
    doc.line(MARGIN, fy, PAGE_W - MARGIN, fy);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(150, 155, 175);
    doc.text(this.companyName, MARGIN, fy + 5);
    doc.text(this.exportDateTime || this.exportDate, PAGE_W / 2, fy + 5, { align: 'center' });
    doc.text(`Page ${this.pageNum}`, PAGE_W - MARGIN, fy + 5, { align: 'right' });

    // Logo in footer — aspect-ratio-aware, max height 5mm
    if (this.logoBase64 && this.logoDims) {
      try {
        const maxH = 5;
        const aspect = this.logoDims.width / this.logoDims.height;
        const h = maxH;
        const w = Math.min(h * aspect, 30);
        const fmt = this._logoFormat();
        doc.addImage(this.logoBase64, fmt, PAGE_W - MARGIN - w, fy + 1, w, h, undefined, 'FAST');
      } catch (_) { /* skip */ }
    }
  }

  _drawRunningHeader(title) {
    this.doc.setFont('helvetica', 'italic');
    this.doc.setFontSize(7.5);
    this.doc.setTextColor(170, 175, 195);
    this.doc.text(title, PAGE_W - MARGIN, HEADER_Y, { align: 'right' });
  }

  _logoFormat() {
    // Detect format from base64 header bytes
    if (!this.logoBase64) return 'PNG';
    try {
      const sig = atob(this.logoBase64.substring(0, 8));
      if (sig.charCodeAt(0) === 0xFF && sig.charCodeAt(1) === 0xD8) return 'JPEG';
    } catch (_) {}
    return 'PNG';
  }

  // ── Typography ───────────────────────────────────────────────────────────

  heading1(text, color = [25, 35, 75]) {
    this.checkY(16);
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(17);
    this.doc.setTextColor(...color);
    this.doc.text(text, MARGIN, this.y);
    this.y += 10;
  }

  heading2(text, color = [45, 55, 115]) {
    this.checkY(12);
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(11.5);
    this.doc.setTextColor(...color);
    this.doc.text(text, MARGIN, this.y);
    this.y += 7;
  }

  heading3(text, color = [75, 85, 125]) {
    this.checkY(10);
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(9.5);
    this.doc.setTextColor(...color);
    this.doc.text(text, MARGIN, this.y);
    this.y += 6;
  }

  body(text, indent = 0, color = [55, 60, 78]) {
    if (!text) return;
    const lines = this.doc.splitTextToSize(String(text), CONTENT_W - indent);
    lines.forEach(line => {
      this.checkY(6);
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(9);
      this.doc.setTextColor(...color);
      this.doc.text(line, MARGIN + indent, this.y);
      this.y += 5.2;
    });
  }

  // Two-column label/value row
  labelValue(label, value, indent = 0) {
    const valStr = String(value ?? '—');
    const labelColW = 52;
    const valColX = MARGIN + indent + labelColW;
    const valW = CONTENT_W - indent - labelColW;
    const valLines = this.doc.splitTextToSize(valStr, valW);
    const rowH = Math.max(5.5, valLines.length * 5.2);
    this.checkY(rowH);

    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(8.5);
    this.doc.setTextColor(100, 108, 138);
    this.doc.text(label, MARGIN + indent, this.y);

    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(8.5);
    this.doc.setTextColor(40, 45, 65);
    this.doc.text(valLines, valColX, this.y);

    this.y += rowH;
  }

  divider(color = [215, 220, 235]) {
    this.y += 3;
    this.doc.setDrawColor(...color);
    this.doc.line(MARGIN, this.y, PAGE_W - MARGIN, this.y);
    this.y += 5;
  }

  spacer(n = 4) { this.y += n; }

  // Full-width colored section banner
  sectionBanner(text, bgRGB, textRGB = [255, 255, 255]) {
    this.checkY(11);
    this.doc.setFillColor(...bgRGB);
    this.doc.rect(0, this.y - 6, PAGE_W, 13, 'F');
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(13);
    this.doc.setTextColor(...textRGB);
    this.doc.text(text, MARGIN, this.y + 2.5);
    this.y += 11;
    this.doc.setTextColor(40, 45, 65);
  }

  // Inline record sub-banner (indented, rounded rect)
  recordBanner(text, bgRGB, textRGB = [255, 255, 255]) {
    this.checkY(9);
    this.doc.setFillColor(...bgRGB);
    this.doc.roundedRect(MARGIN, this.y - 4.5, CONTENT_W, 8.5, 1.5, 1.5, 'F');
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(9);
    this.doc.setTextColor(...textRGB);
    this.doc.text(text, MARGIN + 4, this.y + 0.5);
    this.y += 8.5;
    this.doc.setTextColor(40, 45, 65);
  }

  // Attribution / signature box
  attributionBlock(name, email, role = 'C.A.S. Scorer') {
    this.spacer(3);
    this.checkY(18);
    this.doc.setFillColor(247, 248, 253);
    this.doc.setDrawColor(205, 210, 230);
    this.doc.roundedRect(MARGIN, this.y, CONTENT_W, 14, 1.5, 1.5, 'FD');
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(8);
    this.doc.setTextColor(60, 70, 115);
    this.doc.text(`Completed by: ${name || '—'}`, MARGIN + 4, this.y + 5);
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(7.5);
    this.doc.setTextColor(110, 118, 148);
    this.doc.text(email || '', MARGIN + 4, this.y + 10);
    this.doc.setFont('helvetica', 'italic');
    this.doc.setFontSize(7.5);
    this.doc.text(role, PAGE_W - MARGIN - 4, this.y + 7.5, { align: 'right' });
    this.y += 17;
  }

  bulletList(items, color = [55, 60, 78]) {
    items.forEach(item => {
      this.checkY(6);
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(9);
      this.doc.setTextColor(...color);
      const lines = this.doc.splitTextToSize(String(item), CONTENT_W - 8);
      this.doc.text('•', MARGIN + 3, this.y);
      this.doc.text(lines, MARGIN + 8, this.y);
      this.y += Math.max(5.5, lines.length * 5.2);
    });
  }

  // direction:
  //   'higher_worse' (default) — higher value = red (e.g. AIS, SPI, risk scores)
  //   'higher_better' — higher value = green (e.g. AEA equity, recovery score)
  scoreBar(label, value, max = 10, direction = 'higher_worse') {
    this.checkY(7);
    const pct = Math.min(1, Math.max(0, (value || 0) / max));
    const barW = 55;
    const barX = PAGE_W - MARGIN - barW - 12;
    const barY = this.y - 3;

    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(8);
    this.doc.setTextColor(75, 82, 112);
    this.doc.text(label, MARGIN, this.y);

    // Track
    this.doc.setFillColor(225, 228, 238);
    this.doc.roundedRect(barX, barY, barW, 3.5, 1, 1, 'F');

    // Color by direction (pct-based thresholds: 0–30% / 30–55% / >55%)
    const GREEN  = [28, 140, 78];
    const ORANGE = [185, 125, 28];
    const RED    = [185, 45, 40];
    let fillRGB;
    if (direction === 'higher_better') {
      // higher = better → red low, green high
      if (pct <= 0.30)      fillRGB = RED;
      else if (pct <= 0.55) fillRGB = ORANGE;
      else                  fillRGB = GREEN;
    } else {
      // higher = worse → green low, red high
      if (pct <= 0.30)      fillRGB = GREEN;
      else if (pct <= 0.55) fillRGB = ORANGE;
      else                  fillRGB = RED;
    }

    if (pct > 0) {
      this.doc.setFillColor(...fillRGB);
      this.doc.roundedRect(barX, barY, barW * pct, 3.5, 1, 1, 'F');
    }

    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(8);
    this.doc.setTextColor(...fillRGB);
    this.doc.text(typeof value === 'number' ? value.toFixed(1) : '—', PAGE_W - MARGIN, this.y, { align: 'right' });
    this.y += 6.5;
  }

  // Tinted callout box for comments/notes
  calloutBox(heading, text, bgRGB, borderRGB, textRGB = [50, 55, 78]) {
    if (!text) return;
    const lines = this.doc.splitTextToSize(String(text), CONTENT_W - 10);
    const boxH = 8 + lines.length * 5.2 + 4;
    this.checkY(boxH);
    this.doc.setFillColor(...bgRGB);
    this.doc.setDrawColor(...borderRGB);
    this.doc.roundedRect(MARGIN, this.y, CONTENT_W, boxH, 2, 2, 'FD');
    // Left accent bar
    this.doc.setFillColor(...borderRGB);
    this.doc.rect(MARGIN, this.y, 3, boxH, 'F');
    // Heading
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(8.5);
    this.doc.setTextColor(...borderRGB);
    this.doc.text(heading, MARGIN + 7, this.y + 5.5);
    // Body
    let ty = this.y + 5.5 + 5.2;
    lines.forEach(line => {
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(8.5);
      this.doc.setTextColor(...textRGB);
      this.doc.text(line, MARGIN + 7, ty);
      ty += 5.2;
    });
    this.y += boxH + 4;
  }

  registerSection(title, description = '') {
    this.tocEntries.push({ title, description, page: this.pageNum });
  }
}

// ─── Cover Page ───────────────────────────────────────────────────────────────

async function buildCoverPage(builder, assessments) {
   const { doc, companyName, exportedByName, exportedByEmail, exportDate } = builder;

   // Fetch the hardcoded cover logo
   let coverLogoBase64 = null;
   let coverLogoDims = null;
   try {
     const imgRes = await fetch(COVER_LOGO_URL);
     if (imgRes.ok) {
       const buf = await imgRes.arrayBuffer();
       const uint8 = new Uint8Array(buf);
       let bin = '';
       const CHUNK = 8192;
       for (let i = 0; i < uint8.length; i += CHUNK) {
         bin += String.fromCharCode(...uint8.subarray(i, i + CHUNK));
       }
       coverLogoBase64 = btoa(bin);
       coverLogoDims = await getImageDimensions(coverLogoBase64);
       if (!coverLogoDims) coverLogoDims = { width: 826, height: 1024 }; // portrait fallback
     }
   } catch (_) {}

   // Dark background — full page
   doc.setFillColor(14, 20, 50);
   doc.rect(0, 0, PAGE_W, PAGE_H, 'F');

   // ── Cover logo — fills upper ~60% of page, aspect-ratio preserved ──
   if (coverLogoBase64 && coverLogoDims) {
     try {
       const maxW = PAGE_W - 20;   // nearly full width
       const maxH = PAGE_H * 0.60; // upper 60% of page
       const aspect = coverLogoDims.width / coverLogoDims.height;
       let w = maxW;
       let h = w / aspect;
       if (h > maxH) { h = maxH; w = h * aspect; }
       // Center horizontally, start near top
       const x = (PAGE_W - w) / 2;
       const y = 8;
       doc.addImage(coverLogoBase64, 'PNG', x, y, w, h, undefined, 'FAST');
     } catch (_) {}
   }

   // Accent strip below image area
   doc.setFillColor(75, 95, 220);
   doc.rect(0, PAGE_H * 0.62, PAGE_W, 1.5, 'F');

   // Company name
   doc.setFont('helvetica', 'bold');
   doc.setFontSize(22);
   doc.setTextColor(238, 242, 255);
   const nameLines = doc.splitTextToSize(companyName, PAGE_W - 40);
   let cy = PAGE_H * 0.66;
   nameLines.forEach(line => {
     doc.text(line, PAGE_W / 2, cy, { align: 'center' });
     cy += 12;
   });

   // Thin rule
   doc.setDrawColor(75, 95, 220);
   doc.setLineWidth(0.4);
   doc.line(MARGIN + 20, cy + 3, PAGE_W - MARGIN - 20, cy + 3);

   // Research metadata block if applicable
   if (assessments && assessments.some(a => a.assessment_type === 'Research')) {
     buildResearchMetadataBlockForCover(doc, assessments);
   } else {
     // Metadata — fallback when no research assessments
     doc.setFont('helvetica', 'normal');
     doc.setFontSize(9);
     doc.setTextColor(155, 165, 210);
     doc.text(`Generated: ${builder.exportDateTime || exportDate}`, PAGE_W / 2, cy + 11, { align: 'center' });
     doc.text(`Prepared by: ${exportedByName}`, PAGE_W / 2, cy + 18, { align: 'center' });
     doc.text(exportedByEmail, PAGE_W / 2, cy + 25, { align: 'center' });
   }

  // Footer note — conditional based on research mode
  const isResearchMode = assessments && assessments.some(a => a.assessment_type === 'Research');
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.5);
  doc.setTextColor(85, 95, 145);
  if (isResearchMode) {
    doc.text('For research use only', PAGE_W / 2, PAGE_H - 14, { align: 'center' });
    doc.text('Cognitive Attentional Standards Platform (C.A.S.)', PAGE_W / 2, PAGE_H - 9, { align: 'center' });
  } else {
    doc.text('CONFIDENTIAL — For authorized use only', PAGE_W / 2, PAGE_H - 14, { align: 'center' });
    doc.text('Cognitive Attentional Standard (C.A.S.) · Attention Safeguard Model (ASM)', PAGE_W / 2, PAGE_H - 9, { align: 'center' });
  }

  builder.pageNum = 1;
  }

  // Research metadata block to be injected on cover if research assessments exist
  function buildResearchMetadataBlockForCover(doc, assessments) {
  if (assessments.length === 0 || !assessments.some(a => a.assessment_type === 'Research')) return;

  const researchAssessments = assessments.filter(a => a.assessment_type === 'Research');
  if (researchAssessments.length === 0) return;

  const a = researchAssessments[0]; // Use first research assessment
  const boxY = PAGE_H * 0.68;

  // Metadata box
  doc.setFillColor(254, 243, 224);
  doc.roundedRect(MARGIN, boxY, CONTENT_W, 52, 2, 2, 'F');
  doc.setDrawColor(217, 119, 6);
  doc.setLineWidth(0.5);
  doc.roundedRect(MARGIN, boxY, CONTENT_W, 52, 2, 2, 'D');
  // Left accent
  doc.setFillColor(217, 119, 6);
  doc.rect(MARGIN, boxY, 3, 52, 'F');

  const resFields = [
   ['C.A.S. Assessment Report', null],
   ['Author', a.researcher_full_name || a.organization_name],
   ['School', a.researcher_school || '—'],
   ['System', 'Cognitive Attentional Standards Platform'],
   ['System Designer', 'Delante Clark'],
   ['System Components', 'Attention Safeguard Models, Sociological Impact Assessment'],
   ['Year', '2026'],
   ['Subject', a.system_product_name],
   ['Mode', 'Research Mode (Non-Certifying)'],
  ];

  let rfy = boxY + 5;
  resFields.forEach(([label, value]) => {
   doc.setFont('helvetica', 'bold');
   doc.setFontSize(8);
   doc.setTextColor(100, 60, 0);
   doc.text(label, MARGIN + 7, rfy);
   if (value !== null) {
     doc.setFont('helvetica', 'normal');
     doc.setTextColor(50, 30, 0);
     const vLines = doc.splitTextToSize(String(value), CONTENT_W - 60);
     doc.text(vLines, MARGIN + 52, rfy);
   }
   rfy += 5;
  });
  }

// ─── Executive Summary Page ──────────────────────────────────────────────────

function buildSummaryPage(builder, assessments, runs, pressureRecords, dsaRisks, exportComments) {
  builder.addPage('Executive Summary');
  builder.registerSection('Executive Summary', 'Record counts and aggregate scoring');

  builder.sectionBanner('EXECUTIVE SUMMARY', [28, 38, 90]);
  builder.spacer(4);

  builder.heading2('Records Included in This Report');

   const rows = [
     ['C.A.S. Assessments', assessments.length],
     ['ASM Observation Runs', runs.length],
     ['Attention Pressure Index Records', pressureRecords.length],
     ['DSA Risk Snapshots', dsaRisks.length],
     ['Total Records', assessments.length + runs.length + pressureRecords.length + dsaRisks.length],
   ];

  rows.forEach(([label, count], idx) => {
    builder.checkY(8, 'Executive Summary');
    const isTotal = idx === rows.length - 1;
    if (isTotal) {
      builder.doc.setFillColor(240, 242, 255);
      builder.doc.rect(MARGIN, builder.y - 4, CONTENT_W, 8, 'F');
    }
    builder.doc.setFont('helvetica', isTotal ? 'bold' : 'normal');
    builder.doc.setFontSize(9.5);
    builder.doc.setTextColor(50, 58, 88);
    builder.doc.text(label, MARGIN + 3, builder.y);
    builder.doc.setFont('helvetica', 'bold');
    builder.doc.setTextColor(60, 80, 200);
    builder.doc.text(String(count), PAGE_W - MARGIN - 3, builder.y, { align: 'right' });
    builder.y += 7;
    if (!isTotal) {
      builder.doc.setDrawColor(220, 224, 240);
      builder.doc.line(MARGIN + 3, builder.y - 0.5, PAGE_W - MARGIN - 3, builder.y - 0.5);
    }
  });

  builder.spacer(8);

  const scoredRuns = runs.filter(r => r.final_asm_score != null);
  if (scoredRuns.length > 0) {
    builder.heading2('ASM Score Summary');
    const avg = scoredRuns.reduce((s, r) => s + r.final_asm_score, 0) / scoredRuns.length;
    const best = Math.max(...scoredRuns.map(r => r.final_asm_score));
    const worst = Math.min(...scoredRuns.map(r => r.final_asm_score));
    [
      ['Average ASM Score', avg.toFixed(1)],
      ['Highest Score', best.toFixed(1)],
      ['Lowest Score', worst.toFixed(1)],
      ['Meets ASM Standards', String(runs.filter(r => r.asm_determination === 'Meets ASM Standards').length)],
      ['Partially Meets Standards', String(runs.filter(r => r.asm_determination === 'Partially Meets ASM Standards').length)],
      ['Does Not Meet Standards', String(runs.filter(r => r.asm_determination === 'Does Not Meet ASM Standards').length)],
    ].forEach(([l, v]) => builder.labelValue(l, v));
    builder.spacer(6);
  }

  // Scorer comments on summary page
  if (exportComments) {
    builder.calloutBox(
      'Scorer Comments',
      exportComments,
      [240, 243, 255],
      [70, 90, 210]
    );
    builder.spacer(4);
  }

  builder.heading2('Report Certification');
  builder.spacer(2);
  builder.attributionBlock(builder.exportedByName, builder.exportedByEmail, 'C.A.S. Authority / Scorer');

  builder.spacer(5);
  builder.doc.setFont('helvetica', 'italic');
  builder.doc.setFontSize(7.5);
  builder.doc.setTextColor(145, 152, 178);
  builder.doc.text(
    'This report was generated by the Cognitive Attentional Standard (C.A.S.) platform. All data is derived from official ASM',
    MARGIN, builder.y
  );
  builder.y += 4.5;
  builder.doc.text(
    'observation runs, C.A.S. assessments, and API evaluations conducted under the Attention Safeguard Model program.',
    MARGIN, builder.y
  );
}

// ─── C.A.S. Assessments ─────────────────────────────────────────────────────────

function buildAssessmentSections(builder, assessments, enrichments) {
  if (!assessments.length) return;

  builder.addPage('C.A.S. Assessments');
  builder.registerSection('C.A.S. Assessment Records', `${assessments.length} assessment(s)`);
  builder.sectionBanner('SECTION I — C.A.S. Assessment Records', [50, 68, 185]);
  builder.spacer(4);

  for (let i = 0; i < assessments.length; i++) {
    const a = assessments[i];
    const { scores, evidence, siaRecords, outputDocs, prelim, signals, asmScores, dsaSnapshotsLinked } = enrichments[i];

    builder.checkY(20, 'C.A.S. Assessments');
    builder.recordBanner(`Assessment ${i + 1}: ${a.organization_name} — ${a.system_product_name}`, [58, 74, 185]);
    builder.spacer(3);

    // ── Basic Info ──
    builder.heading3('Organization & System Information');
    builder.labelValue('Organization', a.organization_name);
    builder.labelValue('System / Product', a.system_product_name);
    builder.labelValue('System Type', cap(a.system_type));
    builder.labelValue('Primary URL', a.primary_url);
    builder.labelValue('Assessment Type', a.assessment_type);
    builder.labelValue('Status', cap(a.status));
    builder.labelValue('License Status', cap(a.license_status));
    builder.labelValue('Authority Decision', cap(a.authority_decision));
    builder.spacer(3);

    if (a.assessment_type === 'Research') {
      builder.heading3('Researcher Information');
      builder.labelValue('Researcher Name', a.researcher_full_name);
      builder.labelValue('Institution', a.researcher_school);
      builder.labelValue('School Email', a.researcher_school_email);
    } else {
      builder.heading3('Institutional Liaison');
      builder.labelValue('Name', a.liaison_name);
      builder.labelValue('Email', a.liaison_email);
    }
    builder.spacer(3);

    builder.heading3('Assessment Scope');
    builder.body(a.scope_description, 3);
    if (a.included_components) builder.labelValue('Included Components', a.included_components);
    if (a.excluded_components) builder.labelValue('Excluded Components', a.excluded_components);
    builder.spacer(3);

    if (a.authority_notes) builder.calloutBox('C.A.S. Authority Notes', a.authority_notes, [248, 245, 255], [110, 70, 190]);

    // ── Preliminary Report ──
    if (prelim) {
      builder.addPage('Preliminary Report');
      builder.registerSection('Preliminary Assessment Report', a.organization_name);
      builder.sectionBanner('Preliminary Assessment Report', [38, 90, 145]);
      builder.spacer(3);
      builder.labelValue('Generated', fmtDateTime(prelim.generated_at));
      builder.labelValue('Pages Scanned', String(prelim.pages_scanned || '—'));
      if (prelim.executive_summary) {
        builder.heading3('Executive Summary');
        builder.body(prelim.executive_summary, 3);
        builder.spacer(2);
      }
      if (signals) {
        const allSignals = [...(signals.aea || []), ...(signals.ais || []), ...(signals.spi || [])];
        if (allSignals.length > 0) {
          builder.heading3(`Detected Signals (${allSignals.length})`);
          allSignals.forEach(s => {
            builder.checkY(12, 'Preliminary Report');
            builder.body(`[${s.cas_domain}] ${s.signal}`, 3, [50, 80, 160]);
            if (s.description) builder.body(s.description, 8, [80, 88, 108]);
            builder.spacer(1);
          });
        }
      }
      if (prelim.next_steps) { builder.heading3('Next Steps'); builder.body(prelim.next_steps, 3); }
      builder.spacer(3);
    }

    // ── Scoring ──
    if (scores.length > 0) {
      builder.addPage('C.A.S. Scoring');
      builder.registerSection('C.A.S. Scoring — AEA / AIS / SPI', a.organization_name);
      builder.sectionBanner('C.A.S. Scoring — AEA / AIS / SPI', [70, 55, 180]);
      builder.spacer(3);
      scores.forEach(sc => {
        builder.checkY(14, 'C.A.S. Scoring');
        builder.heading3(`${sc.form_type} — Total Score: ${sc.total ?? '—'}`);
        builder.labelValue('Assessor', sc.assessor_email);
        builder.labelValue('Date', fmtDate(sc.saved_at));
        if (sc.highest_burden_group) builder.labelValue('Highest Burden Group', sc.highest_burden_group);
        // AEA is "higher = better" (equity present). AIS/SPI are "higher = worse".
        const subDir = sc.form_type === 'AEA' ? 'higher_better' : 'higher_worse';
        // Show the total as a 0–100 bar with correct direction
        if (typeof sc.total === 'number') {
          builder.scoreBar(`${sc.form_type} Total`, sc.total, 100, subDir);
        }
        if (sc.dimension_averages) {
          try {
            const dims = JSON.parse(sc.dimension_averages);
            Object.entries(dims).forEach(([k, v]) => builder.scoreBar(cap(k), v, 5, subDir));
          } catch (_) {}
        }
        builder.spacer(3);
      });

      // Deterministic narrative — built from actual scores using correct
      // framework directions. Replaces the previously LLM-generated
      // "scores_summary" which sometimes inverted polarity.
      const aeaT = scores.find(s => s.form_type === 'AEA')?.total;
      const aisT = scores.find(s => s.form_type === 'AIS')?.total;
      const spiT = scores.find(s => s.form_type === 'SPI')?.total;
      const aeaLabel = aeaT == null ? null : aeaT <= 40 ? 'High Inequity' : aeaT <= 70 ? 'Moderate Equity' : 'Acceptable Equity';
      const aisLabel = aisT == null ? null : aisT <= 40 ? 'Low Inequity' : aisT <= 70 ? 'Moderate Inequity' : 'Significant Inequity';
      const spiLabel = spiT == null ? null : spiT <= 40 ? 'Low Coercive Pressure' : spiT <= 70 ? 'Moderate Pressure' : 'High Coercive Pressure';
      const narrativeParts = [];
      if (aeaT != null) narrativeParts.push(`AEA ${aeaT.toFixed(1)} (${aeaLabel}) — higher AEA indicates more attention equity present in the design.`);
      if (aisT != null) narrativeParts.push(`AIS ${aisT.toFixed(1)} (${aisLabel}) — higher AIS indicates more attention inequity across user groups.`);
      if (spiT != null) narrativeParts.push(`SPI ${spiT.toFixed(1)} (${spiLabel}) — higher SPI indicates more coercive engagement pressure; a low SPI reflects protective design and the absence of coercive patterns.`);
      if (narrativeParts.length > 0) {
        builder.heading3('Scores Narrative');
        builder.body(narrativeParts.join(' '), 3);
      }
    }

    // ── Certification ──
    builder.addPage('Certification');
    builder.registerSection('C.A.S. Certification', a.organization_name);
    builder.sectionBanner('C.A.S. Certification', [30, 120, 80]);
    builder.spacer(3);
    builder.labelValue('Status', cap(a.status));
    builder.labelValue('Authority Decision', cap(a.authority_decision));
    builder.labelValue('License Status', cap(a.license_status));
    
    // Calculate certification tier
    const aeaTotal = scores.find(s => s.form_type === 'AEA')?.total ?? null;
    const aisTotal = scores.find(s => s.form_type === 'AIS')?.total ?? null;
    const spiTotal = scores.find(s => s.form_type === 'SPI')?.total ?? null;
    const TIERS = ["Bronze", "Silver", "Gold", "Platinum"];
    const TIER_THRESHOLDS = {
      Bronze:   { aea: 0,   ais: 0,  spi: 0  },
      Silver:   { aea: 1.5, ais: 10, spi: 7  },
      Gold:     { aea: 2.5, ais: 18, spi: 10 },
      Platinum: { aea: 3.5, ais: 22, spi: 13 },
    };
    const blockedTiers = new Set();
    if (aeaTotal !== null && aeaTotal > 3.5) { blockedTiers.add("Gold"); blockedTiers.add("Platinum"); }
    if (aisTotal !== null && aisTotal > 25) { blockedTiers.add("Platinum"); }
    if (spiTotal !== null && spiTotal < 7) { blockedTiers.add("Silver"); blockedTiers.add("Gold"); blockedTiers.add("Platinum"); }
    let eligibleTier = null;
    if (aeaTotal !== null && aisTotal !== null && spiTotal !== null) {
      for (const tier of TIERS) {
        if (blockedTiers.has(tier)) continue;
        const t = TIER_THRESHOLDS[tier];
        if (aeaTotal >= t.aea && aisTotal >= t.ais && spiTotal >= t.spi) eligibleTier = tier;
      }
    }
    
    if (eligibleTier) {
      builder.checkY(10, 'Certification');
      builder.heading3(`CERTIFICATION TIER: ${eligibleTier.toUpperCase()}`);
      const tierColors = { Bronze: [184, 134, 11], Silver: [192, 192, 192], Gold: [255, 215, 0], Platinum: [229, 228, 226] };
      const tierColor = tierColors[eligibleTier] || [100, 100, 100];
      builder.scoreBar('C.A.S. Certification Class', eligibleTier, 5, tierColor);
      builder.labelValue('AEA Score', aeaTotal != null ? aeaTotal.toString() : '—');
      builder.labelValue('AIS Score', aisTotal != null ? aisTotal.toString() : '—');
      builder.labelValue('SPI Score', spiTotal != null ? spiTotal.toString() : '—');
      builder.spacer(3);
    }
    
    if (a.certification_issued_at) {
      builder.labelValue('Issued At', fmtDate(a.certification_issued_at));
      const validUntil = new Date(new Date(a.certification_issued_at).setFullYear(new Date(a.certification_issued_at).getFullYear() + 2));
      builder.labelValue('Valid Until', validUntil.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }));
    }
    if (a.authority_notes) { builder.heading3('Authority Notes'); builder.body(a.authority_notes, 3); }
    if (outputDocs?.certification_statement?.body) {
      builder.heading3('Formal Certification Statement');
      builder.body(outputDocs.certification_statement.body, 3);
    }
    builder.spacer(3);

    // ── SIA ──
    if (siaRecords.length > 0) {
      builder.addPage('SIA Report');
      builder.registerSection('Sociological Impact Assessment (SIA)', a.organization_name);
      builder.sectionBanner('Sociological Impact Assessment (SIA)', [140, 50, 120]);
      builder.spacer(3);



      siaRecords.forEach(sia => {
        builder.labelValue('Mode', sia.mode === 'A_include' ? 'Mode A — Include SIA' : 'Mode B — Exempt SIA');
        builder.labelValue('Status', cap(sia.status));
        builder.labelValue('Assessor', sia.assessor_email);
        if (sia.completed_at) builder.labelValue('Finalized', fmtDate(sia.completed_at));
        builder.spacer(3);

        try {
          if (sia.aer_entries) {
            const aer = JSON.parse(sia.aer_entries);
            if (aer.length > 0) {
              builder.heading3(`AER Exemption Records (${aer.length})`);
              aer.forEach(e => {
                builder.checkY(10, 'SIA Report');
                builder.body(`${e.scope} — Category ${e.category}`, 3, [120, 60, 160]);
                if (e.justification) builder.body(e.justification, 8);
                builder.spacer(1);
              });
            }
          }

          if (sia.aio_findings) {
            const aio = JSON.parse(sia.aio_findings);
            const triggers = aio?.triggers || [];
            if (triggers.length > 0) {
              builder.heading3(`AIO — Age-Indexed Impact Triggers (${triggers.length})`);
              if (aio.primary_cohort) builder.labelValue('Primary Cohort', aio.primary_cohort);
              triggers.forEach(t => {
                builder.checkY(18, 'SIA Report');
                builder.body(`[${t.id || t.trigger_id}] ${t.label || ''}`, 3, [60, 80, 180]);
                if (t.rationale) builder.body(`Rationale: ${t.rationale}`, 8, [80, 88, 108]);
                const hpa = t.hpa_override || t.hpa;
                if (hpa) {
                  if (hpa.design_feature) builder.body(`Design Feature: ${hpa.design_feature}`, 8);
                  if (hpa.structural_vulnerability) builder.body(`Structural Vulnerability: ${hpa.structural_vulnerability}`, 8);
                  if (hpa.likely_harm_outcome) builder.body(`Likely Harm: ${hpa.likely_harm_outcome}`, 8, [160, 60, 60]);
                }
                builder.spacer(2);
              });
            }
          }

          if (sia.ddio_flags) {
            const ddio = JSON.parse(sia.ddio_flags);
            if (ddio.length > 0) {
              builder.heading3(`DDIO — Digital Divide Flags (${ddio.length})`);
              ddio.forEach(f => {
                builder.checkY(18, 'SIA Report');
                builder.body(`[${f.id || f.flag_id}] ${f.label || ''}`, 3, [60, 120, 80]);
                if (f.rationale) builder.body(`Rationale: ${f.rationale}`, 8, [80, 88, 108]);
                const hpa = f.hpa_override || f.hpa;
                if (hpa) {
                  if (hpa.design_feature) builder.body(`Design Feature: ${hpa.design_feature}`, 8);
                  if (hpa.structural_vulnerability) builder.body(`Structural Vulnerability: ${hpa.structural_vulnerability}`, 8);
                  if (hpa.likely_harm_outcome) builder.body(`Likely Harm: ${hpa.likely_harm_outcome}`, 8, [160, 60, 60]);
                }
                builder.spacer(2);
              });
            }
          }

          if (sia.rsio_flags) {
            const rsio = JSON.parse(sia.rsio_flags);
            if (rsio.length > 0) {
              builder.heading3(`RSIO — Racialized Structural Risk (${rsio.length})`);
              rsio.forEach(f => {
                builder.checkY(18, 'SIA Report');
                builder.body(`[${f.id || f.flag_id}] ${f.label || ''}`, 3, [160, 80, 40]);
                if (f.rationale) builder.body(`Rationale: ${f.rationale}`, 8, [80, 88, 108]);
                const hpa = f.hpa_override || f.hpa;
                if (hpa) {
                  if (hpa.design_feature) builder.body(`Design Feature: ${hpa.design_feature}`, 8);
                  if (hpa.structural_vulnerability) builder.body(`Structural Vulnerability: ${hpa.structural_vulnerability}`, 8);
                  if (hpa.likely_harm_outcome) builder.body(`Likely Harm: ${hpa.likely_harm_outcome}`, 8, [160, 60, 60]);
                }
                builder.spacer(2);
              });
            }
          }

          if (sia.hpa_entries) {
            const hpa = JSON.parse(sia.hpa_entries);
            if (hpa.length > 0) {
              builder.heading3(`HPA Harm Ledger (${hpa.length} entries)`);
              hpa.forEach(h => {
                builder.checkY(18, 'SIA Report');
                builder.body(`[${h.id}] ${h.label || ''}`, 3, [100, 50, 140]);
                if (h.design_feature) builder.body(`Design: ${h.design_feature}`, 8);
                if (h.structural_vulnerability) builder.body(`Vulnerability: ${h.structural_vulnerability}`, 8);
                if (h.likely_harm_outcome) builder.body(`Harm: ${h.likely_harm_outcome}`, 8, [160, 60, 60]);
                builder.spacer(2);
              });
            }
          }

          if (sia.tre_fixes) {
            const tre = JSON.parse(sia.tre_fixes);
            if (tre.length > 0) {
              builder.heading3(`TRE — Required Institutional Fixes (${tre.length})`);
              tre.forEach(f => {
                builder.checkY(22, 'SIA Report');
                builder.body(f.finding_id || f.hpa_ref || '—', 3, [50, 80, 160]);
                if (f.l1 || f.l1_design_fix) builder.body(`L1 — Immediate Design Fix: ${f.l1 || f.l1_design_fix}`, 8);
                if (f.l2 || f.l2_structural_fix) builder.body(`L2 — Structural Redesign: ${f.l2 || f.l2_structural_fix}`, 8);
                if (f.l3 || f.l3_governance_fix) builder.body(`L3 — Governance & Policy: ${f.l3 || f.l3_governance_fix}`, 8);
                builder.spacer(2);
              });
            }
          }

          if (outputDocs?.compliance_report?.sia_section) {
            builder.heading3('SIA Narrative');
            builder.body(outputDocs.compliance_report.sia_section, 3);
          }
        } catch (_) {}
      });
    }

    // ── Compliance Report ──
    if (outputDocs?.compliance_report) {
      builder.addPage('Compliance Report');
      builder.registerSection('C.A.S. Compliance Report', a.organization_name);
      builder.sectionBanner('C.A.S. Compliance Report', [28, 90, 90]);
      builder.spacer(3);
      if (outputDocs.compliance_report.summary) builder.body(outputDocs.compliance_report.summary, 3);
      if (outputDocs.compliance_report.scope_limits) { builder.heading3('Scope Limits'); builder.body(outputDocs.compliance_report.scope_limits, 3); }
      if (outputDocs.compliance_report.findings) { builder.heading3('Findings'); builder.body(outputDocs.compliance_report.findings, 3); }
      if (outputDocs.compliance_report.validity) builder.labelValue('Validity', outputDocs.compliance_report.validity);
      if (outputDocs.compliance_report.ethics_disclaimer) { builder.heading3('Ethics Disclaimer'); builder.body(outputDocs.compliance_report.ethics_disclaimer, 3, [100, 108, 128]); }
      builder.spacer(3);
    }

    // ── Improvement Roadmap ──
    if (outputDocs?.improvement_roadmap) {
      builder.addPage('Improvement Roadmap');
      builder.registerSection('C.A.S. Improvement Roadmap', a.organization_name);
      builder.sectionBanner('C.A.S. Improvement Roadmap', [185, 90, 28]);
      builder.spacer(3);
      if (outputDocs.improvement_roadmap.overview) builder.body(outputDocs.improvement_roadmap.overview, 3);
      builder.spacer(2);
      const domains = [
        { label: 'AEA Recommendations', items: outputDocs.improvement_roadmap.aea_recommendations },
        { label: 'AIS Recommendations', items: outputDocs.improvement_roadmap.ais_recommendations },
        { label: 'SPI Recommendations', items: outputDocs.improvement_roadmap.spi_recommendations },
        { label: 'SIA Recommendations', items: outputDocs.improvement_roadmap.sia_recommendations },
        { label: 'ASM Recommendations', items: outputDocs.improvement_roadmap.asm_recommendations },
      ];
      domains.forEach(({ label, items }) => {
        if (!items || items.length === 0) return;
        builder.heading3(label);
        items.forEach((item, idx) => { builder.checkY(8, 'Improvement Roadmap'); builder.body(`${idx + 1}. ${item}`, 5); });
        builder.spacer(2);
      });
    }

    // ── Algorithm Detection Report ──
    let algReport = null;
    try { if (a.algorithm_detection_report) algReport = typeof a.algorithm_detection_report === 'object' ? a.algorithm_detection_report : JSON.parse(a.algorithm_detection_report); } catch (_) {}
    if (algReport) {
      builder.addPage('Algorithm Detection Report');
      builder.registerSection('Algorithm Detection Report', a.organization_name);
      builder.sectionBanner('Algorithm Detection Report', [30, 60, 140]);
      builder.spacer(3);

      // Overall risk score box
      if (algReport.overall_risk_score != null) {
        builder.checkY(18, 'Algorithm Detection Report');
        const riskColor = algReport.overall_risk_score >= 75 ? [185, 45, 40] : algReport.overall_risk_score >= 50 ? [185, 125, 28] : algReport.overall_risk_score >= 25 ? [185, 175, 28] : [28, 140, 78];
        builder.doc.setFillColor(240, 244, 255);
        builder.doc.roundedRect(MARGIN, builder.y, CONTENT_W, 14, 2, 2, 'F');
        builder.doc.setFont('helvetica', 'bold');
        builder.doc.setFontSize(20);
        builder.doc.setTextColor(...riskColor);
        builder.doc.text(String(algReport.overall_risk_score), MARGIN + 5, builder.y + 10);
        builder.doc.setFont('helvetica', 'normal');
        builder.doc.setFontSize(8);
        builder.doc.setTextColor(115, 122, 150);
        builder.doc.text(`/ 100  Overall Risk Score — ${(algReport.risk_tier || '').toUpperCase()}`, MARGIN + 18, builder.y + 10);
        builder.y += 18;
        builder.spacer(3);
      }

      if (algReport.executive_summary) {
        builder.heading3('Executive Summary');
        builder.body(algReport.executive_summary, 3);
        builder.spacer(3);
      }

      // Algorithmic Detection SIA Score
      const siaScore = algReport?.sia_scoring?.synthetic_api_score ?? null;
      if (siaScore !== null) {
        builder.checkY(14, 'Algorithm Detection Report');
        const siaSc = algReport.sia_scoring.synthetic_api_score;
        const siaColor = siaSc >= 75 ? [185, 45, 40] : siaSc >= 50 ? [185, 125, 28] : siaSc >= 25 ? [185, 175, 28] : [28, 140, 78];
        builder.doc.setFillColor(248, 245, 255);
        builder.doc.roundedRect(MARGIN, builder.y, CONTENT_W, 12, 2, 2, 'F');
        builder.doc.setFont('helvetica', 'bold');
        builder.doc.setFontSize(16);
        builder.doc.setTextColor(...siaColor);
        builder.doc.text(String(siaSc), MARGIN + 5, builder.y + 9);
        builder.doc.setFont('helvetica', 'normal');
        builder.doc.setFontSize(8);
        builder.doc.setTextColor(115, 122, 150);
        builder.doc.text('/ 100  Algorithmic Detection SIA Score', MARGIN + 18, builder.y + 9);
        builder.y += 16;
        builder.spacer(3);
      }

      if (algReport.attention_burden_assessment) {
        builder.heading3(`Attention Burden Score: ${algReport.attention_burden_assessment.score ?? '—'}/100`);
        if (algReport.attention_burden_assessment.narrative) builder.body(algReport.attention_burden_assessment.narrative, 3);
        builder.spacer(2);
      }

      if ((algReport.detected_patterns || []).length > 0) {
        builder.heading3(`Detected Patterns (${algReport.detected_patterns.length})`);
        algReport.detected_patterns.forEach(p => {
          builder.checkY(12, 'Algorithm Detection Report');
          builder.body(`[${(p.severity || '').toUpperCase()}] ${p.pattern_name}`, 3, [60, 80, 160]);
          if (p.description) builder.body(p.description, 8, [80, 88, 108]);
          builder.spacer(1);
        });
        builder.spacer(2);
      }

      if ((algReport.recommendations || []).length > 0) {
        builder.heading3('Recommendations');
        algReport.recommendations.forEach(r => {
          builder.checkY(8, 'Algorithm Detection Report');
          builder.body(`[${(r.priority || '').replace('_', ' ').toUpperCase()}] ${r.recommendation}`, 5);
        });
        builder.spacer(2);
      }

      if (algReport.analyzed_at) builder.labelValue('Analyzed At', fmtDateTime(algReport.analyzed_at));
      builder.spacer(3);
    }

    // ── Evidence ──
    if (evidence.length > 0) {
      builder.addPage('Evidence');
      builder.registerSection(`Supporting Evidence`, `${evidence.length} file(s)`);
      builder.sectionBanner('Supporting Evidence', [100, 115, 140]);
      builder.spacer(3);
      evidence.forEach(ev => {
        builder.checkY(10, 'Evidence');
        builder.body(`${ev.file_name || 'Unnamed'} — ${ev.evidence_type} / ${ev.cas_domain}`, 3, [50, 60, 100]);
        if (ev.assessor_notes) builder.body(`Notes: ${ev.assessor_notes}`, 8, [100, 108, 128]);
        builder.labelValue('Uploaded', fmtDate(ev.uploaded_at));
        builder.spacer(2);
      });
    }

    // ── ASM Scoring (linked to this assessment) ──
    if (asmScores && asmScores.length > 0) {
      builder.addPage('ASM Scoring');
      builder.registerSection('ASM Scoring Dashboard Data', a.organization_name);
      builder.sectionBanner('ASM Scoring — Assessment-Linked Results', [92, 45, 175]);
      builder.spacer(3);

      asmScores.forEach((score, si) => {
        builder.checkY(22, 'ASM Scoring');
        builder.recordBanner(`Score ${si + 1}: ${score.platform}${score.snapshot_label ? ' — ' + score.snapshot_label : ''}`, [92, 45, 175]);
        builder.spacer(3);

        const asmDetermination = score.asm_score >= 70 ? 'Meets ASM Standards' : score.asm_score >= 40 ? 'Partially Meets ASM Standards' : 'Does Not Meet ASM Standards';
        const asmColor = score.asm_score >= 70 ? [28, 140, 78] : score.asm_score >= 40 ? [185, 125, 28] : [185, 45, 40];

        builder.checkY(18, 'ASM Scoring');
        builder.doc.setFillColor(242, 243, 253);
        builder.doc.roundedRect(MARGIN, builder.y, 52, 18, 2, 2, 'F');
        builder.doc.setFont('helvetica', 'bold');
        builder.doc.setFontSize(20);
        builder.doc.setTextColor(...asmColor);
        builder.doc.text(String((score.asm_score || 0).toFixed(1)), MARGIN + 5, builder.y + 12);
        builder.doc.setFont('helvetica', 'normal');
        builder.doc.setFontSize(7.5);
        builder.doc.setTextColor(115, 122, 150);
        builder.doc.text('/ 100  ASM Score', MARGIN + 5, builder.y + 17);
        builder.doc.setFont('helvetica', 'bold');
        builder.doc.setFontSize(9.5);
        builder.doc.setTextColor(50, 58, 100);
        builder.doc.text(asmDetermination, MARGIN + 58, builder.y + 11);
        builder.y += 22;

        builder.labelValue('Platform', score.platform);
        if (score.snapshot_label) builder.labelValue('Snapshot', score.snapshot_label);
        builder.labelValue('API Pressure Score', `${(score.attention_pressure_index || 0).toFixed(1)} / 100`);
        builder.labelValue('Safeguard Activation Freq.', `${(score.safeguard_activation_frequency || 0).toFixed(1)} / 10`);
        builder.labelValue('Attention Load Volatility', `${(score.attention_load_volatility || 0).toFixed(1)} / 10`);
        builder.labelValue('Recovery Score', `${(score.recovery_score || 0).toFixed(1)} / 10`);
        if (score.cas_cycle) builder.labelValue('C.A.S. Cycle', String(score.cas_cycle));
        if (score.created_date) builder.labelValue('Scored At', fmtDateTime(score.created_date));

        try {
          const behaviors = score.asm_behaviors ? JSON.parse(score.asm_behaviors) : [];
          if (behaviors.length > 0) {
            builder.heading3('Activated ASM Behaviors');
            builder.bulletList(behaviors.map(b => b.replace(/_/g, ' ')));
          }
        } catch (_) {}

        if (outputDocs?.compliance_report?.asm_section) {
          builder.heading3('ASM Narrative');
          builder.body(outputDocs.compliance_report.asm_section, 3);
        }
        builder.spacer(4);
      });
    }

    // ── DSA Risk (linked to this assessment by platform/label) ──
    if (dsaSnapshotsLinked && dsaSnapshotsLinked.length > 0) {
      builder.addPage('DSA Risk Assessment');
      builder.registerSection('DSA Systemic Risk Assessment', a.organization_name);
      builder.sectionBanner('DSA Systemic Risk Assessment — Article 34 Evaluation', [18, 85, 150]);
      builder.spacer(3);

      dsaSnapshotsLinked.forEach((snap, si) => {
        builder.checkY(22, 'DSA Risk Assessment');
        const snapLabel = snap.snapshot_label || `${snap.platform} — ${fmtDateTime(snap.timestamp)}`;
        builder.recordBanner(`DSA Snapshot ${si + 1}: ${snapLabel}`, [18, 85, 150]);
        builder.spacer(3);

        const riskColor = snap.total_risk_score >= 81 ? [185, 45, 40] : snap.total_risk_score >= 61 ? [185, 125, 28] : snap.total_risk_score >= 31 ? [185, 175, 28] : [28, 140, 78];

        // DSA pass/fail verdict
        const flags = (() => { try { return JSON.parse(snap.compliance_flags || '[]'); } catch { return []; } })();
        const cats = [snap.information_risk || 0, snap.manipulation_risk || 0, snap.autonomy_risk || 0, snap.societal_impact || 0, snap.addictiveness_score || 0];
        const catSevere = cats.filter(s => s >= 75).length;
        let dsaVerdict, dsaVColor;
        if (snap.total_risk_score >= 61 || catSevere >= 1 || flags.length >= 3) { dsaVerdict = 'DOES NOT MEET DSA STANDARDS'; dsaVColor = [185, 45, 40]; }
        else if (snap.total_risk_score >= 31 || cats.filter(s => s >= 61).length >= 1 || flags.length >= 1) { dsaVerdict = 'CONDITIONALLY MEETS DSA STANDARDS'; dsaVColor = [185, 125, 28]; }
        else { dsaVerdict = 'MEETS DSA STANDARDS'; dsaVColor = [28, 140, 78]; }

        builder.checkY(14, 'DSA Risk Assessment');
        builder.doc.setFillColor(...dsaVColor.map(c => Math.min(255, c + 170)));
        builder.doc.setDrawColor(...dsaVColor);
        builder.doc.setLineWidth(0.4);
        builder.doc.roundedRect(MARGIN, builder.y, CONTENT_W, 10, 2, 2, 'FD');
        builder.doc.setFont('helvetica', 'bold');
        builder.doc.setFontSize(9);
        builder.doc.setTextColor(...dsaVColor);
        builder.doc.text(`DSA Verdict: ${dsaVerdict}`, MARGIN + 4, builder.y + 6.5);
        builder.y += 14;

        // Total score box
        builder.checkY(18, 'DSA Risk Assessment');
        builder.doc.setFillColor(242, 243, 253);
        builder.doc.roundedRect(MARGIN, builder.y, 52, 18, 2, 2, 'F');
        builder.doc.setFont('helvetica', 'bold');
        builder.doc.setFontSize(20);
        builder.doc.setTextColor(...riskColor);
        builder.doc.text(String(snap.total_risk_score), MARGIN + 5, builder.y + 12);
        builder.doc.setFont('helvetica', 'normal');
        builder.doc.setFontSize(7.5);
        builder.doc.setTextColor(115, 122, 150);
        builder.doc.text('/ 100  Total Systemic Risk', MARGIN + 5, builder.y + 17);
        builder.doc.setFont('helvetica', 'bold');
        builder.doc.setFontSize(9.5);
        builder.doc.setTextColor(50, 58, 100);
        builder.doc.text(snap.risk_classification || '—', MARGIN + 58, builder.y + 11);
        builder.y += 22;

        builder.labelValue('Platform', snap.platform);
        builder.labelValue('Timestamp', fmtDateTime(snap.timestamp));
        builder.labelValue('Audit Ready', snap.audit_ready ? 'Yes' : 'No');
        builder.spacer(2);

        // Category bar chart (drawn)
        builder.heading3('Risk Category Scores');
        const dsaCats = [
          ['Information Risk (IRS)', snap.information_risk || 0],
          ['Manipulation Risk (MRS)', snap.manipulation_risk || 0],
          ['Autonomy Risk (UARS)', snap.autonomy_risk || 0],
          ['Societal Impact (SIRS)', snap.societal_impact || 0],
          ['Addictiveness Score (AS)', snap.addictiveness_score || 0],
        ];
        const barMaxW = CONTENT_W - 55;
        dsaCats.forEach(([label, val]) => {
          builder.checkY(8, 'DSA Risk Assessment');
          const rgb = val >= 81 ? [185, 45, 40] : val >= 61 ? [185, 125, 28] : val >= 31 ? [185, 175, 28] : [28, 140, 78];
          builder.doc.setFont('helvetica', 'normal');
          builder.doc.setFontSize(8);
          builder.doc.setTextColor(71, 85, 105);
          builder.doc.text(label, MARGIN + 3, builder.y + 5);
          builder.doc.setFillColor(226, 232, 240);
          builder.doc.roundedRect(MARGIN + 55, builder.y, barMaxW, 6, 1, 1, 'F');
          const fill = (val / 100) * barMaxW;
          if (fill > 0) { builder.doc.setFillColor(...rgb); builder.doc.roundedRect(MARGIN + 55, builder.y, fill, 6, 1, 1, 'F'); }
          builder.doc.setFont('helvetica', 'bold');
          builder.doc.setFontSize(8);
          builder.doc.setTextColor(...rgb);
          builder.doc.text(`${val}`, MARGIN + 55 + barMaxW + 3, builder.y + 5);
          builder.y += 9;
        });
        builder.spacer(2);

        if (flags.length > 0) {
          builder.heading3(`Compliance Flags (${flags.length})`);
          flags.forEach(f => { builder.checkY(7, 'DSA Risk Assessment'); builder.body(`⚠ ${f}`, 4, [185, 45, 40]); });
          builder.spacer(2);
        }

        // Raw variables heatmap if available
        if (snap.raw_variables) {
          try {
            const rv = typeof snap.raw_variables === 'string' ? JSON.parse(snap.raw_variables) : snap.raw_variables;
            if (Object.keys(rv).length > 0) {
              builder.heading3('Input Variables');
              Object.entries(rv).forEach(([k, v]) => { builder.labelValue(cap(k), String(v)); });
            }
          } catch (_) {}
        }
        builder.spacer(4);
      });
    }

    // ── Output Documents: full compliance report & roadmap ──
    if (outputDocs) {
      // Full compliance report additional sections not already covered
      if (outputDocs.compliance_report?.preliminary_findings) {
        builder.addPage('Preliminary Findings');
        builder.registerSection('Preliminary Findings', a.organization_name);
        builder.sectionBanner('Preliminary Assessment Findings (Full)', [38, 90, 145]);
        builder.spacer(3);
        builder.body(outputDocs.compliance_report.preliminary_findings, 3);
        builder.spacer(3);
      }
    }

    builder.attributionBlock(a.assessor_email || builder.exportedByName, a.assessor_email || builder.exportedByEmail, 'C.A.S. Accredited Assessor');

    if (i < assessments.length - 1) { builder.divider([185, 192, 222]); builder.spacer(3); }
  }
}

// ─── ASM Observation Runs ─────────────────────────────────────────────────────

function buildRunSections(builder, runs) {
  if (!runs.length) return;

  builder.addPage('ASM Observation Runs');
  builder.registerSection('ASM Scorer Control — Observation Records', `${runs.length} run(s)`);

  builder.sectionBanner('SECTION II — ASM Scorer Control & Observation Records', [92, 45, 175]);
  builder.spacer(4);

  runs.forEach((run, i) => {
    builder.checkY(20, 'ASM Observation Runs');

    builder.recordBanner(
      `Run ${i + 1}: ${run.target_identifier} [${run.run_identifier}]`,
      [92, 45, 175]
    );
    builder.spacer(3);

    builder.heading3('Run Configuration');
    builder.labelValue('Run ID', run.run_identifier);
    builder.labelValue('Status', run.status);
    builder.labelValue('Target', run.target_identifier);
    builder.labelValue('Target Category', run.target_category);
    builder.labelValue('Target Type', run.target_type || '—');
    builder.labelValue('Analysis Scope', run.analysis_scope);
    builder.labelValue('Time Window', cap(run.time_window));
    builder.labelValue('Signal Resolution', cap(run.signal_resolution));
    builder.spacer(3);

    builder.heading3('Timeline');
    builder.labelValue('Started', fmtDateTime(run.started_at));
    builder.labelValue('Paused', fmtDateTime(run.paused_at));
    builder.labelValue('Terminated', fmtDateTime(run.terminated_at));
    builder.spacer(3);

    if (run.final_asm_score != null) {
      builder.heading3('ASM Evaluation Results');
      builder.checkY(22, 'ASM Observation Runs');

      // Score box
      const scoreColor = run.final_asm_score >= 70 ? [28, 140, 78] : run.final_asm_score >= 50 ? [185, 125, 28] : [185, 45, 40];
      builder.doc.setFillColor(242, 243, 253);
      builder.doc.roundedRect(MARGIN, builder.y, 52, 20, 2, 2, 'F');
      builder.doc.setFont('helvetica', 'bold');
      builder.doc.setFontSize(20);
      builder.doc.setTextColor(...scoreColor);
      builder.doc.text(run.final_asm_score.toFixed(1), MARGIN + 5, builder.y + 13);
      builder.doc.setFont('helvetica', 'normal');
      builder.doc.setFontSize(7.5);
      builder.doc.setTextColor(115, 122, 150);
      builder.doc.text('/ 100  ASM Score', MARGIN + 5, builder.y + 18.5);

      // Determination label to the right
      builder.doc.setFont('helvetica', 'bold');
      builder.doc.setFontSize(9.5);
      builder.doc.setTextColor(50, 58, 100);
      builder.doc.text(run.asm_determination || '—', MARGIN + 58, builder.y + 11);
      builder.y += 25;

      if (run.asm_scores) {
        try {
          const sub = JSON.parse(run.asm_scores);
          builder.heading3('Sub-Score Breakdown');
          Object.entries(sub).forEach(([k, v]) => {
            if (typeof v === 'number') builder.scoreBar(cap(k), v, 10);
          });
          builder.spacer(2);
        } catch (_) {}
      }

      builder.labelValue('Report Status', cap(run.report_status));
      builder.spacer(2);
    }

    if (run.report_data) {
      try {
        const rpt = JSON.parse(run.report_data);
        if (rpt.attention_environment) {
          builder.heading3('Attention Environment Assessment');
          builder.body(rpt.attention_environment, 3);
          builder.spacer(2);
        }
        if (rpt.overall_assessment) {
          builder.heading3('Overall Assessment');
          builder.body(rpt.overall_assessment, 3);
          builder.spacer(2);
        }
        if ((rpt.dangers || []).length > 0) {
          builder.heading3('Identified Risks & Dangers', [165, 48, 48]);
          builder.bulletList(rpt.dangers, [155, 48, 48]);
          builder.spacer(2);
        }
        if ((rpt.stable_conditions || []).length > 0) {
          builder.heading3('Stable & Acceptable Conditions', [35, 128, 75]);
          builder.bulletList(rpt.stable_conditions, [35, 118, 68]);
          builder.spacer(2);
        }
        if ((rpt.recommendations || []).length > 0) {
          builder.heading3('Recommendations');
          builder.bulletList(rpt.recommendations);
          builder.spacer(2);
        }
        if ((rpt.collected_signals || []).length > 0) {
          builder.heading3(`Collected Signals (${rpt.collected_signals.length})`);
          rpt.collected_signals.slice(0, 20).forEach(s => {
            builder.checkY(8, 'ASM Observation Runs');
            builder.body(`• [${s.type || s.category || '—'}] ${s.description || s.value || JSON.stringify(s)}`, 4, [80, 88, 120]);
          });
          builder.spacer(2);
        }
      } catch (_) {}
    }

    if (run.scorer_annotations) {
      builder.calloutBox('Scorer Annotations', run.scorer_annotations, [248, 246, 255], [105, 72, 182]);
    }

    builder.attributionBlock(
      builder.exportedByName,
      run.scorer_email || builder.exportedByEmail,
      'C.A.S. Scorer'
    );

    if (i < runs.length - 1) {
      builder.divider([182, 162, 222]);
      builder.spacer(3);
    }
  });
}

// ─── Attention Pressure Index ─────────────────────────────────────────────────

function buildAPISections(builder, pressureRecords) {
  if (!pressureRecords.length) return;

  builder.addPage('Attention Pressure Index');
  builder.registerSection('Attention Pressure Index (API) Records', `${pressureRecords.length} record(s)`);

  builder.sectionBanner('SECTION III — Attention Pressure Index (API) Records', [18, 125, 95]);
  builder.spacer(4);

  pressureRecords.forEach((pr, i) => {
    builder.checkY(20, 'Attention Pressure Index');
    const label = pr.website_label || pr.platform;
    builder.recordBanner(`Record ${i + 1}: ${label}`, [18, 125, 95]);
    builder.spacer(3);

    builder.labelValue('Platform', pr.platform);
    if (pr.website_label) builder.labelValue('Label', pr.website_label);
    if (pr.website_url) builder.labelValue('URL', pr.website_url);
    if (pr.snapshot_label) builder.labelValue('Snapshot', pr.snapshot_label);
    builder.spacer(3);

    builder.heading3('API Metrics');
    const metrics = [
      ['Content Frequency (posts/hr)', pr.content_frequency, 100],
      ['Algorithmic Amplification', pr.algorithmic_amplification, 10],
      ['Emotional Salience', pr.emotional_salience, 10],
      ['Engagement Velocity', pr.engagement_velocity, 10],
      ['Feedback Intensity', pr.feedback_intensity, 10],
    ];
    metrics.forEach(([lbl, val, max]) => {
      if (val != null) builder.scoreBar(lbl, val, max);
    });
    builder.spacer(3);

    if (pr.attention_pressure_index != null) {
      builder.checkY(16, 'Attention Pressure Index');
      const apiScore = pr.attention_pressure_index;
      const apiColor = apiScore < 25 ? [28, 140, 78] : apiScore < 50 ? [185, 175, 28] : apiScore < 75 ? [185, 125, 28] : [185, 45, 40];
      builder.doc.setFillColor(240, 252, 248);
      builder.doc.roundedRect(MARGIN, builder.y, CONTENT_W, 12, 2, 2, 'F');
      builder.doc.setFont('helvetica', 'bold');
      builder.doc.setFontSize(12);
      builder.doc.setTextColor(...apiColor);
      builder.doc.text(`API Score: ${apiScore.toFixed(1)} / 100`, MARGIN + 4, builder.y + 8);
      builder.y += 16;
    }

    if (pr.crawler_metrics) {
      try {
        const cm = JSON.parse(pr.crawler_metrics);
        builder.spacer(2);
        builder.heading3('Crawler-Derived Metrics');
        Object.entries(cm).slice(0, 8).forEach(([k, v]) => {
          builder.labelValue(cap(k), String(v));
        });
      } catch (_) {}
    }

    builder.attributionBlock(builder.exportedByName, builder.exportedByEmail, 'C.A.S. Scorer');

    if (i < pressureRecords.length - 1) {
      builder.divider([158, 208, 192]);
      builder.spacer(3);
    }
  });
}

// ─── DSA Risk Snapshots ───────────────────────────────────────────────────────

function buildDSARiskSections(builder, dsaRisks) {
  if (!dsaRisks.length) return;

  builder.addPage('DSA Risk Snapshots');
  builder.registerSection('DSA Risk Module — Systemic Risk Assessment', `${dsaRisks.length} snapshot(s)`);

  builder.sectionBanner('SECTION IV — DSA Systemic Risk Assessment', [18, 125, 95]);
  builder.spacer(4);

  dsaRisks.forEach((snapshot, i) => {
    builder.checkY(20, 'DSA Risk Snapshots');
    const label = snapshot.snapshot_label || `${snapshot.platform} — ${fmtDateTime(snapshot.timestamp)}`;
    builder.recordBanner(`Snapshot ${i + 1}: ${label}`, [18, 125, 95]);
    builder.spacer(3);

    builder.heading3('Platform & Assessment Info');
    builder.labelValue('Platform', snapshot.platform);
    builder.labelValue('Timestamp', fmtDateTime(snapshot.timestamp));
    if (snapshot.snapshot_label) builder.labelValue('Label', snapshot.snapshot_label);
    builder.spacer(3);

    builder.heading3('Risk Assessment Results');
    builder.checkY(18, 'DSA Risk Snapshots');
    const riskColor = snapshot.total_risk_score >= 81 ? [185, 45, 40] : snapshot.total_risk_score >= 61 ? [185, 125, 28] : snapshot.total_risk_score >= 31 ? [185, 175, 28] : [28, 140, 78];
    builder.doc.setFillColor(242, 243, 253);
    builder.doc.roundedRect(MARGIN, builder.y, 52, 20, 2, 2, 'F');
    builder.doc.setFont('helvetica', 'bold');
    builder.doc.setFontSize(20);
    builder.doc.setTextColor(...riskColor);
    builder.doc.text(String(snapshot.total_risk_score), MARGIN + 5, builder.y + 13);
    builder.doc.setFont('helvetica', 'normal');
    builder.doc.setFontSize(7.5);
    builder.doc.setTextColor(115, 122, 150);
    builder.doc.text('/ 100  Total Risk', MARGIN + 5, builder.y + 18.5);

    builder.doc.setFont('helvetica', 'bold');
    builder.doc.setFontSize(9.5);
    builder.doc.setTextColor(50, 58, 100);
    builder.doc.text(snapshot.risk_classification || '—', MARGIN + 58, builder.y + 11);
    builder.y += 25;

    // Category breakdown
    if (snapshot.information_risk != null || snapshot.manipulation_risk != null || snapshot.autonomy_risk != null || snapshot.societal_impact != null) {
      builder.heading3('Category Scores');
      const categories = [
        ['Information Risk', snapshot.information_risk],
        ['Manipulation Risk', snapshot.manipulation_risk],
        ['Autonomy Risk', snapshot.autonomy_risk],
        ['Societal Impact', snapshot.societal_impact],
      ];
      categories.forEach(([label, val]) => {
        if (val != null) builder.scoreBar(label, val, 100);
      });
      builder.spacer(3);
    }

    if (snapshot.addictiveness_score != null) {
      builder.scoreBar('Addictiveness Score', snapshot.addictiveness_score, 100);
      builder.spacer(3);
    }

    // Compliance flags
    if (snapshot.compliance_flags) {
      try {
        const flags = JSON.parse(snapshot.compliance_flags);
        if (flags.length > 0) {
          builder.heading3(`Compliance Flags (${flags.length})`);
          flags.forEach(f => {
            builder.checkY(8, 'DSA Risk Snapshots');
            builder.body(`• ${f}`, 4);
          });
          builder.spacer(2);
        }
      } catch (_) {}
    }

    builder.labelValue('Audit Ready', snapshot.audit_ready ? 'Yes' : 'No');
    builder.spacer(3);

    builder.attributionBlock(builder.exportedByName, builder.exportedByEmail, 'C.A.S. Scorer');

    if (i < dsaRisks.length - 1) {
      builder.divider([158, 208, 192]);
      builder.spacer(3);
    }
  });
}

// ─── Main Handler ─────────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  try {
    const base44SDK = createClientFromRequest(req);
    const user = await base44SDK.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const {
      query,
      assessmentIds = [],
      runIds = [],
      pressureIds = [],
      dsaRiskIds = [],
      logoUrl,
      exportedByName,
      exportedByEmail,
      exportComments = null,
    } = await req.json();

    const now = new Date();
    const exportDate = now.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    const exportDateTime = now.toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });

    // Fetch records in parallel
    const [assessments, runs, pressureRecords, dsaRisks] = await Promise.all([
      assessmentIds.length
        ? Promise.all(assessmentIds.map(id => base44SDK.asServiceRole.entities.Assessment.get(id).catch(() => null)))
            .then(arr => arr.filter(Boolean))
        : Promise.resolve([]),
      runIds.length
        ? Promise.all(runIds.map(id => base44SDK.asServiceRole.entities.ASMRun.get(id).catch(() => null)))
            .then(arr => arr.filter(Boolean))
        : Promise.resolve([]),
      pressureIds.length
        ? Promise.all(pressureIds.map(id => base44SDK.asServiceRole.entities.SocialPressureInput.get(id).catch(() => null)))
            .then(arr => arr.filter(Boolean))
        : Promise.resolve([]),
      dsaRiskIds.length
        ? Promise.all(dsaRiskIds.map(id => base44SDK.asServiceRole.entities.DSARiskSnapshot.get(id).catch(() => null)))
            .then(arr => arr.filter(Boolean))
        : Promise.resolve([]),
    ]);

    // Fetch all enrichment data for each assessment in parallel
    const assessmentEnrichments = await Promise.all(assessments.map(async (a) => {
      const [scores, evidence, siaRecords, asmScores] = await Promise.all([
        base44SDK.asServiceRole.entities.Score.filter({ assessment_id: a.id }).catch(() => []),
        base44SDK.asServiceRole.entities.Evidence.filter({ assessment_id: a.id }).catch(() => []),
        base44SDK.asServiceRole.entities.SIARecord.filter({ assessment_id: a.id }).catch(() => []),
        base44SDK.asServiceRole.entities.ASMScore.filter({ assessment_id: a.id }, '-created_date', 50).catch(() => []),
      ]);
      // Pass the global DSA snapshots so they appear in the per-assessment DSA section
      const dsaSnapshotsLinked = dsaRisks;

      // Resolve output_documents — support remote _docs_url format
      let outputDocs = null;
      try {
        if (a.output_documents) {
          const meta = JSON.parse(a.output_documents);
          if (meta._docs_url) {
            const docsRes = await fetch(meta._docs_url);
            if (docsRes.ok) {
              const full = await docsRes.json();
              outputDocs = full ? { ...full, generated_at: meta.generated_at } : meta;
            } else {
              outputDocs = meta;
            }
          } else {
            outputDocs = meta;
          }
        }
      } catch (_) {}

      let prelim = null;
      try { if (a.preliminary_report) prelim = JSON.parse(a.preliminary_report); } catch (_) {}
      let signals = null;
      try { if (a.detected_signals) signals = JSON.parse(a.detected_signals); } catch (_) {}
      return { scores, evidence, siaRecords, outputDocs, prelim, signals, asmScores, dsaSnapshotsLinked };
    }));

    // Fetch & decode logo, detect real dimensions
    let logoBase64 = null;
    let logoDims = null;
    if (logoUrl) {
      try {
        const imgRes = await fetch(logoUrl);
        if (imgRes.ok) {
          const buf = await imgRes.arrayBuffer();
          const uint8 = new Uint8Array(buf);
          let bin = '';
          const CHUNK = 8192;
          for (let i = 0; i < uint8.length; i += CHUNK) {
            bin += String.fromCharCode(...uint8.subarray(i, i + CHUNK));
          }
          logoBase64 = btoa(bin);
          logoDims = await getImageDimensions(logoBase64);
          // Fallback: assume wide landscape if detection fails
          if (!logoDims) logoDims = { width: 300, height: 80 };
        }
      } catch (_) { /* skip */ }
    }

    // ── Build PDF ──

    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    doc.deletePage(1);

    const builder = new PDFBuilder(doc, logoBase64, logoDims, query, exportedByName, exportedByEmail, exportDate, exportDateTime);

    // Pass 1: build full content to collect TOC entries and page numbers
    doc.addPage();
    builder.pageNum = 0;
    await buildCoverPage(builder, assessments);

    // Reserve TOC page slot
    builder.addPage('Table of Contents');
    const tocPageIndex = builder.pageNum;

    buildSummaryPage(builder, assessments, runs, pressureRecords, dsaRisks, exportComments);
    buildAssessmentSections(builder, assessments, assessmentEnrichments);
    buildRunSections(builder, runs);
    buildAPISections(builder, pressureRecords);

    // ── Research Reference Page (appended last for research-mode exports) ──
    const hasResearch = assessments.some(a => a.assessment_type === 'Research');
    if (hasResearch) {
      builder.addPage('References');
      builder.registerSection('References', 'Research citations');
      builder.sectionBanner('REFERENCES', [30, 40, 90]);
      builder.spacer(6);

      builder.doc.setFont('helvetica', 'bold');
      builder.doc.setFontSize(11);
      builder.doc.setTextColor(28, 38, 90);
      builder.doc.text('Primary Citation', MARGIN, builder.y);
      builder.y += 8;

      const primaryRef = 'Clark, D. (2026). Cognitive Attentional Standards Platform (C.A.S.): Standards and Evaluation Infrastructure. Institute for Digital Equity and Attention Science (I.D.E.A.S.).';
      builder.doc.setFillColor(245, 247, 255);
      builder.doc.setDrawColor(79, 70, 229);
      builder.doc.setLineWidth(0.5);
      const refLines = builder.doc.splitTextToSize(primaryRef, CONTENT_W - 10);
      const boxH = refLines.length * 5.5 + 10;
      builder.checkY(boxH + 4, 'References');
      builder.doc.roundedRect(MARGIN, builder.y, CONTENT_W, boxH, 2, 2, 'FD');
      builder.doc.setFillColor(79, 70, 229);
      builder.doc.rect(MARGIN, builder.y, 3, boxH, 'F');
      builder.doc.setFont('helvetica', 'normal');
      builder.doc.setFontSize(9.5);
      builder.doc.setTextColor(30, 40, 90);
      refLines.forEach((line, idx) => {
        builder.doc.text(line, MARGIN + 7, builder.y + 7 + idx * 5.5);
      });
      builder.y += boxH + 8;

      builder.spacer(4);
      builder.doc.setFont('helvetica', 'italic');
      builder.doc.setFontSize(8.5);
      builder.doc.setTextColor(100, 108, 138);
      builder.body('Additional references related to Cognitive Attentional Standards theory and application:', 0, [79, 70, 229]);
      builder.spacer(3);

      const additionalRefs = [
        'Clark, D. (2026). Attention Safeguard Models (ASM): A simulation framework for platform-level behavioral risk. Institute for Digital Equity and Attention Science.',
        'Clark, D. (2026). Sociological Impact Assessment (SIA) Protocol: Measuring structural harm in digital attention systems. Institute for Digital Equity and Attention Science.',
        'Clark, D. (2026). C.A.S. Scoring Framework: AEA, AIS, and SPI domains of attention risk certification. Institute for Digital Equity and Attention Science.',
      ];
      additionalRefs.forEach(ref => {
        builder.checkY(14, 'References');
        builder.doc.setFont('helvetica', 'normal');
        builder.doc.setFontSize(8.5);
        builder.doc.setTextColor(55, 65, 95);
        const rLines = builder.doc.splitTextToSize(`• ${ref}`, CONTENT_W - 8);
        rLines.forEach(l => { builder.doc.text(l, MARGIN + 5, builder.y); builder.y += 5.2; });
        builder.spacer(3);
      });
    }

    builder._drawFooter(); // final page footer

    // ── Fill in the TOC page (go back and write it) ──
    doc.setPage(tocPageIndex);

    let ty = MARGIN + 8;

    // TOC header band
    doc.setFillColor(245, 246, 252);
    doc.rect(MARGIN, ty - 5, CONTENT_W, 13, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(28, 38, 88);
    doc.text('Table of Contents', MARGIN + 4, ty + 4);
    ty += 14;

    builder.tocEntries.forEach((entry, idx) => {
      if (ty > SAFE_BOTTOM - 10) return; // don't overflow
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(48, 58, 118);
      doc.text(`${idx + 1}.  ${entry.title}`, MARGIN + 3, ty);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(128, 138, 165);
      doc.text(`Page ${entry.page}`, PAGE_W - MARGIN - 3, ty, { align: 'right' });
      if (entry.description) {
        ty += 4.5;
        doc.setFontSize(8);
        doc.setTextColor(148, 155, 178);
        doc.text(entry.description, MARGIN + 8, ty);
      }
      ty += 6.5;
      doc.setDrawColor(222, 226, 240);
      doc.line(MARGIN + 3, ty - 0.5, PAGE_W - MARGIN - 3, ty - 0.5);
    });

    // TOC footer
    const fy = PAGE_H - FOOTER_H;
    doc.setDrawColor(210, 215, 230);
    doc.line(MARGIN, fy, PAGE_W - MARGIN, fy);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(150, 155, 175);
    doc.text(query, MARGIN, fy + 5);
    doc.text(exportDateTime, PAGE_W / 2, fy + 5, { align: 'center' });
    doc.text(`Page ${tocPageIndex}`, PAGE_W - MARGIN, fy + 5, { align: 'right' });

    // ── Encode PDF ──
    const pdfBytes = doc.output('arraybuffer');
    const uint8 = new Uint8Array(pdfBytes);
    let bin = '';
    const CHUNK = 8192;
    for (let i = 0; i < uint8.length; i += CHUNK) {
      bin += String.fromCharCode(...uint8.subarray(i, i + CHUNK));
    }
    const base64PDF = btoa(bin);

    return Response.json({ pdf: base64PDF });

  } catch (error) {
    console.error('Export error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});