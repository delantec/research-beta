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
  try { return new Date(iso).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); }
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
  constructor(doc, logoBase64, logoDims, companyName, exportedByName, exportedByEmail, exportDate) {
    this.doc = doc;
    this.logoBase64 = logoBase64;
    this.logoDims = logoDims; // { width, height } in pixels
    this.companyName = companyName;
    this.exportedByName = exportedByName;
    this.exportedByEmail = exportedByEmail;
    this.exportDate = exportDate;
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
    doc.text(this.exportDate, PAGE_W / 2, fy + 5, { align: 'center' });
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
  attributionBlock(name, email, role = 'CAS Scorer') {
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

  scoreBar(label, value, max = 10) {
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
    // Fill
    if (pct > 0) {
      const r = pct > 0.7 ? 40 : pct > 0.4 ? 210 : 200;
      const g = pct > 0.7 ? 160 : pct > 0.4 ? 140 : 65;
      const b = pct > 0.7 ? 90 : pct > 0.4 ? 30 : 50;
      this.doc.setFillColor(r, g, b);
      this.doc.roundedRect(barX, barY, barW * pct, 3.5, 1, 1, 'F');
    }
    // Value
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(8);
    this.doc.setTextColor(40, 50, 85);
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

async function buildCoverPage(builder) {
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

  // Metadata
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(155, 165, 210);
  doc.text(`Export Date: ${exportDate}`, PAGE_W / 2, cy + 11, { align: 'center' });
  doc.text(`Prepared by: ${exportedByName}`, PAGE_W / 2, cy + 18, { align: 'center' });
  doc.text(exportedByEmail, PAGE_W / 2, cy + 25, { align: 'center' });

  // Footer note
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.5);
  doc.setTextColor(85, 95, 145);
  doc.text('CONFIDENTIAL — For authorized use only', PAGE_W / 2, PAGE_H - 14, { align: 'center' });
  doc.text('Cognitive Attentional Standard (CAS) · Attention Safeguard Model (ASM)', PAGE_W / 2, PAGE_H - 9, { align: 'center' });

  builder.pageNum = 1;
}

// ─── Executive Summary Page ──────────────────────────────────────────────────

function buildSummaryPage(builder, assessments, runs, pressureRecords, exportComments) {
  builder.addPage('Executive Summary');
  builder.registerSection('Executive Summary', 'Record counts and aggregate scoring');

  builder.sectionBanner('EXECUTIVE SUMMARY', [28, 38, 90]);
  builder.spacer(4);

  builder.heading2('Records Included in This Report');

  const rows = [
    ['CAS Assessments', assessments.length],
    ['ASM Observation Runs', runs.length],
    ['Attention Pressure Index Records', pressureRecords.length],
    ['Total Records', assessments.length + runs.length + pressureRecords.length],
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
  builder.attributionBlock(builder.exportedByName, builder.exportedByEmail, 'CAS Authority / Scorer');

  builder.spacer(5);
  builder.doc.setFont('helvetica', 'italic');
  builder.doc.setFontSize(7.5);
  builder.doc.setTextColor(145, 152, 178);
  builder.doc.text(
    'This report was generated by the Cognitive Attentional Standard (CAS) platform. All data is derived from official ASM',
    MARGIN, builder.y
  );
  builder.y += 4.5;
  builder.doc.text(
    'observation runs, CAS assessments, and API evaluations conducted under the Attention Safeguard Model program.',
    MARGIN, builder.y
  );
}

// ─── CAS Assessments ─────────────────────────────────────────────────────────

async function buildAssessmentSections(builder, assessments, base44SDK) {
  if (!assessments.length) return;

  builder.addPage('CAS Assessments');
  builder.registerSection('CAS Assessment Records', `${assessments.length} assessment(s)`);

  builder.sectionBanner('SECTION I — CAS Assessment Records', [50, 68, 185]);
  builder.spacer(4);

  for (let i = 0; i < assessments.length; i++) {
    const a = assessments[i];

    let scores = [];
    let evidence = [];
    try { scores = await base44SDK.asServiceRole.entities.Score.filter({ assessment_id: a.id }); } catch (_) {}
    try { evidence = await base44SDK.asServiceRole.entities.Evidence.filter({ assessment_id: a.id }); } catch (_) {}

    builder.checkY(20, 'CAS Assessments');

    builder.recordBanner(
      `Assessment ${i + 1}: ${a.organization_name} — ${a.system_product_name}`,
      [58, 74, 185]
    );
    builder.spacer(3);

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

    builder.heading3('Institutional Liaison');
    builder.labelValue('Name', a.liaison_name);
    builder.labelValue('Email', a.liaison_email);
    builder.spacer(3);

    builder.heading3('Assessment Scope');
    builder.body(a.scope_description, 3);
    if (a.included_components) builder.labelValue('Included Components', a.included_components);
    if (a.excluded_components) builder.labelValue('Excluded Components', a.excluded_components);
    builder.spacer(3);

    if (a.authority_notes) {
      builder.calloutBox('CAS Authority Notes', a.authority_notes, [248, 245, 255], [110, 70, 190]);
    }

    if (scores.length > 0) {
      builder.heading3('Scoring Records');
      scores.forEach(sc => {
        builder.checkY(14, 'CAS Assessments');
        builder.labelValue('Form', sc.form_type);
        builder.labelValue('Total Score', sc.total != null ? String(sc.total) : '—');
        builder.labelValue('Assessed by', sc.assessor_email);
        builder.labelValue('Date', fmtDate(sc.saved_at));
        builder.spacer(2);
      });
    }

    if (evidence.length > 0) {
      builder.heading3(`Supporting Evidence (${evidence.length} files)`);
      evidence.forEach(ev => {
        builder.checkY(8, 'CAS Assessments');
        builder.body(`• ${ev.file_name || 'Unnamed'} — ${ev.evidence_type} / ${ev.cas_domain}`, 4);
        if (ev.assessor_notes) builder.body(`Notes: ${ev.assessor_notes}`, 8, [105, 112, 145]);
      });
      builder.spacer(2);
    }

    builder.attributionBlock(
      builder.exportedByName,
      a.assessor_email || builder.exportedByEmail,
      'CAS Accredited Assessor'
    );

    if (i < assessments.length - 1) {
      builder.divider([185, 192, 222]);
      builder.spacer(3);
    }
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
      } catch (_) {}
    }

    if (run.scorer_annotations) {
      builder.calloutBox('Scorer Annotations', run.scorer_annotations, [248, 246, 255], [105, 72, 182]);
    }

    builder.attributionBlock(
      builder.exportedByName,
      run.scorer_email || builder.exportedByEmail,
      'CAS Scorer'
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
      const apiColor = apiScore < 35 ? [28, 140, 78] : apiScore < 65 ? [185, 125, 28] : [185, 45, 40];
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

    builder.attributionBlock(builder.exportedByName, builder.exportedByEmail, 'CAS Scorer');

    if (i < pressureRecords.length - 1) {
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
      logoUrl,
      exportedByName,
      exportedByEmail,
      exportComments = null,
    } = await req.json();

    const exportDate = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

    // Fetch records in parallel
    const [assessments, runs, pressureRecords] = await Promise.all([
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
    ]);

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

    const builder = new PDFBuilder(doc, logoBase64, logoDims, query, exportedByName, exportedByEmail, exportDate);

    // Pass 1: build full content to collect TOC entries and page numbers
    doc.addPage();
    builder.pageNum = 0;
    await buildCoverPage(builder);

    // Reserve TOC page slot
    builder.addPage('Table of Contents');
    const tocPageIndex = builder.pageNum;

    buildSummaryPage(builder, assessments, runs, pressureRecords, exportComments);
    await buildAssessmentSections(builder, assessments, base44SDK);
    buildRunSections(builder, runs);
    buildAPISections(builder, pressureRecords);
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
    doc.text(exportDate, PAGE_W / 2, fy + 5, { align: 'center' });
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