import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { jsPDF } from 'npm:jspdf@4.0.0';

// ─── Helpers ───────────────────────────────────────────────────────────────

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN = 18;
const CONTENT_W = PAGE_W - MARGIN * 2;
const FOOTER_H = 14;
const HEADER_RESERVE = 12;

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

// ─── PDF Builder class ─────────────────────────────────────────────────────

class PDFBuilder {
  constructor(doc, logoBase64, companyName, exportedByName, exportedByEmail, exportDate) {
    this.doc = doc;
    this.logoBase64 = logoBase64;
    this.companyName = companyName;
    this.exportedByName = exportedByName;
    this.exportedByEmail = exportedByEmail;
    this.exportDate = exportDate;
    this.pageNum = 0;
    this.tocEntries = [];
    this.y = MARGIN;
  }

  get totalPages() { return this.doc.internal.pages.length - 1; }

  _drawFooter() {
    const doc = this.doc;
    const pg = this.pageNum;
    doc.setDrawColor(180, 180, 200);
    doc.line(MARGIN, PAGE_H - FOOTER_H - 2, PAGE_W - MARGIN, PAGE_H - FOOTER_H - 2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(120, 120, 140);
    doc.text(this.companyName, MARGIN, PAGE_H - 7);
    doc.text(this.exportDate, PAGE_W / 2, PAGE_H - 7, { align: 'center' });
    doc.text(`Page ${pg}`, PAGE_W - MARGIN, PAGE_H - 7, { align: 'right' });

    // Small logo in footer if available
    if (this.logoBase64) {
      try {
        doc.addImage(this.logoBase64, 'PNG', MARGIN - 1, PAGE_H - FOOTER_H - 1.5, 18, 6, undefined, 'FAST');
      } catch (_) { /* skip */ }
    }
  }

  _drawHeader(title) {
    if (!title) return;
    const doc = this.doc;
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(160, 160, 175);
    doc.text(title, PAGE_W - MARGIN, MARGIN - 4, { align: 'right' });
  }

  addPage(sectionTitle = '') {
    if (this.pageNum > 0) {
      this._drawFooter();
    }
    this.doc.addPage();
    this.pageNum++;
    this.y = MARGIN + HEADER_RESERVE;
    if (sectionTitle) this._drawHeader(sectionTitle);
  }

  checkY(needed = 10, sectionTitle = '') {
    if (this.y + needed > PAGE_H - FOOTER_H - 8) {
      this.addPage(sectionTitle);
      return true;
    }
    return false;
  }

  // ── Typography helpers ──────────────────────────────────────────────────

  heading1(text) {
    this.checkY(14);
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(18);
    this.doc.setTextColor(30, 40, 80);
    this.doc.text(text, MARGIN, this.y);
    this.y += 10;
  }

  heading2(text, color = [50, 60, 120]) {
    this.checkY(12);
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(12);
    this.doc.setTextColor(...color);
    this.doc.text(text, MARGIN, this.y);
    this.y += 8;
  }

  heading3(text, color = [80, 90, 130]) {
    this.checkY(10);
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(10);
    this.doc.setTextColor(...color);
    this.doc.text(text, MARGIN, this.y);
    this.y += 6;
  }

  body(text, indent = 0, color = [50, 55, 70]) {
    if (!text) return;
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(9.5);
    this.doc.setTextColor(...color);
    const lines = this.doc.splitTextToSize(String(text), CONTENT_W - indent);
    lines.forEach(line => {
      this.checkY(6);
      this.doc.text(line, MARGIN + indent, this.y);
      this.y += 5.5;
    });
  }

  labelValue(label, value, indent = 0) {
    this.checkY(6);
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(9);
    this.doc.setTextColor(90, 100, 130);
    this.doc.text(label + ':', MARGIN + indent, this.y);
    this.doc.setFont('helvetica', 'normal');
    this.doc.setTextColor(40, 45, 60);
    const valLines = this.doc.splitTextToSize(String(value || '—'), CONTENT_W - indent - 45);
    this.doc.text(valLines, MARGIN + indent + 45, this.y);
    this.y += Math.max(5.5, valLines.length * 5);
  }

  divider(color = [210, 215, 230]) {
    this.y += 2;
    this.doc.setDrawColor(...color);
    this.doc.line(MARGIN, this.y, PAGE_W - MARGIN, this.y);
    this.y += 4;
  }

  spacer(n = 5) { this.y += n; }

  // Colored banner strip
  banner(text, bgRGB, textRGB = [255, 255, 255]) {
    this.checkY(10);
    this.doc.setFillColor(...bgRGB);
    this.doc.rect(MARGIN, this.y - 5, CONTENT_W, 9, 'F');
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(9.5);
    this.doc.setTextColor(...textRGB);
    this.doc.text(text, MARGIN + 3, this.y + 0.5);
    this.y += 8;
    this.doc.setTextColor(40, 45, 60);
  }

  // Attribution / signature block
  attributionBlock(scorerName, scorerEmail, role = 'CAS Scorer') {
    this.spacer(4);
    this.checkY(18);
    this.doc.setFillColor(245, 246, 252);
    this.doc.setDrawColor(200, 205, 225);
    this.doc.rect(MARGIN, this.y, CONTENT_W, 15, 'FD');
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(8.5);
    this.doc.setTextColor(60, 70, 110);
    this.doc.text(`Completed by: ${scorerName || '—'}`, MARGIN + 3, this.y + 5);
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(8);
    this.doc.setTextColor(100, 110, 140);
    this.doc.text(scorerEmail || '', MARGIN + 3, this.y + 10);
    this.doc.text(role, PAGE_W - MARGIN - 3, this.y + 5, { align: 'right' });
    this.y += 18;
  }

  bulletList(items, color = [50, 55, 70]) {
    items.forEach(item => {
      this.checkY(6);
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(9.5);
      this.doc.setTextColor(...color);
      const lines = this.doc.splitTextToSize(String(item), CONTENT_W - 8);
      this.doc.text('•', MARGIN + 2, this.y);
      this.doc.text(lines, MARGIN + 7, this.y);
      this.y += Math.max(5.5, lines.length * 5);
    });
  }

  scoreBar(label, value, max = 10) {
    this.checkY(8);
    const pct = Math.min(1, Math.max(0, value / max));
    const barW = 60;
    const filled = barW * pct;
    const barX = PAGE_W - MARGIN - barW;
    const barY = this.y - 3.5;
    // Label
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(8.5);
    this.doc.setTextColor(70, 80, 110);
    this.doc.text(label, MARGIN, this.y);
    // Bar bg
    this.doc.setFillColor(220, 222, 235);
    this.doc.rect(barX, barY, barW, 4, 'F');
    // Bar fill
    const r = pct > 0.7 ? 60 : pct > 0.4 ? 230 : 220;
    const g = pct > 0.7 ? 170 : pct > 0.4 ? 150 : 80;
    const b = pct > 0.7 ? 100 : pct > 0.4 ? 40 : 60;
    this.doc.setFillColor(r, g, b);
    if (filled > 0) this.doc.rect(barX, barY, filled, 4, 'F');
    // Value
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(8.5);
    this.doc.setTextColor(40, 50, 80);
    this.doc.text(String(typeof value === 'number' ? value.toFixed(1) : value), PAGE_W - MARGIN + 2, this.y, { align: 'left' });
    this.y += 6.5;
  }

  // Register a TOC entry
  registerSection(title, description = '') {
    this.tocEntries.push({ title, description, page: this.pageNum });
  }
}

// ─── Cover Page ─────────────────────────────────────────────────────────────

function buildCoverPage(builder) {
  const { doc, logoBase64, companyName, exportedByName, exportedByEmail, exportDate } = builder;

  // Deep navy background
  doc.setFillColor(18, 24, 52);
  doc.rect(0, 0, PAGE_W, PAGE_H, 'F');

  // Accent strip
  doc.setFillColor(79, 97, 224);
  doc.rect(0, PAGE_H * 0.48, PAGE_W, 4, 'F');

  // Logo area
  if (logoBase64) {
    try {
      doc.addImage(logoBase64, 'PNG', PAGE_W / 2 - 30, 38, 60, 22, undefined, 'FAST');
    } catch (_) { /* skip */ }
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(120, 140, 255);
    doc.text('ASM', PAGE_W / 2, 52, { align: 'center' });
  }

  // Subtitle above company
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(140, 155, 210);
  doc.text('Cognitive Attentional Standard', PAGE_W / 2, 78, { align: 'center' });
  doc.text('Attention Safeguard Model — Comprehensive Evaluation Report', PAGE_W / 2, 85, { align: 'center' });

  // Company name
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(26);
  doc.setTextColor(240, 242, 255);
  const nameLines = doc.splitTextToSize(companyName, PAGE_W - 40);
  let cy = 108;
  nameLines.forEach(line => {
    doc.text(line, PAGE_W / 2, cy, { align: 'center' });
    cy += 14;
  });

  // Thin rule
  doc.setDrawColor(79, 97, 224);
  doc.line(MARGIN + 20, cy + 4, PAGE_W - MARGIN - 20, cy + 4);

  // Export metadata
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(160, 170, 210);
  doc.text(`Export Date: ${exportDate}`, PAGE_W / 2, cy + 14, { align: 'center' });
  doc.text(`Prepared by: ${exportedByName}`, PAGE_W / 2, cy + 21, { align: 'center' });
  doc.text(exportedByEmail, PAGE_W / 2, cy + 27, { align: 'center' });

  // Confidential footer
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(90, 100, 150);
  doc.text('CONFIDENTIAL — For authorized use only', PAGE_W / 2, PAGE_H - 14, { align: 'center' });
  doc.text('Cognitive Attentional Standard (CAS) · Attention Safeguard Model (ASM)', PAGE_W / 2, PAGE_H - 9, { align: 'center' });

  builder.pageNum = 1;
}

// ─── TOC Page ───────────────────────────────────────────────────────────────

function buildTOCPage(builder) {
  builder.addPage('Table of Contents');

  builder.doc.setFillColor(245, 246, 252);
  builder.doc.rect(MARGIN, builder.y - 6, CONTENT_W, 14, 'F');
  builder.doc.setFont('helvetica', 'bold');
  builder.doc.setFontSize(16);
  builder.doc.setTextColor(30, 40, 80);
  builder.doc.text('Table of Contents', MARGIN + 4, builder.y + 4);
  builder.y += 14;
  builder.spacer(4);

  builder.tocEntries.forEach((entry, i) => {
    builder.checkY(8, 'Table of Contents');
    builder.doc.setFont('helvetica', 'bold');
    builder.doc.setFontSize(9.5);
    builder.doc.setTextColor(50, 60, 120);
    builder.doc.text(`${i + 1}.  ${entry.title}`, MARGIN + 3, builder.y);
    builder.doc.setFont('helvetica', 'normal');
    builder.doc.setFontSize(8.5);
    builder.doc.setTextColor(130, 140, 165);
    builder.doc.text(`Page ${entry.page}`, PAGE_W - MARGIN - 3, builder.y, { align: 'right' });
    if (entry.description) {
      builder.y += 5;
      builder.doc.setFontSize(8);
      builder.doc.setTextColor(150, 158, 180);
      builder.doc.text(entry.description, MARGIN + 8, builder.y);
    }
    builder.y += 7;
    builder.doc.setDrawColor(225, 228, 240);
    builder.doc.line(MARGIN + 3, builder.y - 1, PAGE_W - MARGIN - 3, builder.y - 1);
  });
}

// ─── Section: CAS Assessments ───────────────────────────────────────────────

async function buildAssessmentSections(builder, assessments, base44SDK) {
  if (!assessments.length) return;

  builder.addPage('CAS Assessments');
  builder.registerSection('CAS Assessment Records', `${assessments.length} assessment(s)`);

  // Section header
  builder.doc.setFillColor(58, 74, 190);
  builder.doc.rect(0, builder.y - 8, PAGE_W, 18, 'F');
  builder.doc.setFont('helvetica', 'bold');
  builder.doc.setFontSize(14);
  builder.doc.setTextColor(255, 255, 255);
  builder.doc.text('SECTION I — CAS Assessment Records', MARGIN, builder.y + 5);
  builder.y += 16;
  builder.spacer(4);

  for (let i = 0; i < assessments.length; i++) {
    const a = assessments[i];

    // Fetch linked data
    let scores = [];
    let evidence = [];
    try { scores = await base44SDK.asServiceRole.entities.Score.filter({ assessment_id: a.id }); } catch (_) {}
    try { evidence = await base44SDK.asServiceRole.entities.Evidence.filter({ assessment_id: a.id }); } catch (_) {}

    builder.checkY(20, 'CAS Assessments');

    // Assessment card banner
    builder.banner(`Assessment ${i + 1}: ${a.organization_name} — ${a.system_product_name}`, [58, 74, 190]);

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
    if (a.included_components) {
      builder.labelValue('Included Components', a.included_components);
    }
    if (a.excluded_components) {
      builder.labelValue('Excluded Components', a.excluded_components);
    }
    builder.spacer(3);

    if (a.authority_notes) {
      builder.heading3('CAS Authority Notes');
      builder.body(a.authority_notes, 3, [80, 60, 130]);
      builder.spacer(2);
    }

    // Scores
    if (scores.length > 0) {
      builder.heading3('Scoring Records');
      scores.forEach(sc => {
        builder.checkY(14, 'CAS Assessments');
        builder.labelValue('Form', sc.form_type);
        builder.labelValue('Total Score', sc.total != null ? sc.total.toString() : '—');
        builder.labelValue('Assessed by', sc.assessor_email);
        builder.labelValue('Date', fmtDate(sc.saved_at));
        builder.spacer(2);
      });
    }

    // Evidence summary
    if (evidence.length > 0) {
      builder.heading3(`Supporting Evidence (${evidence.length} files)`);
      evidence.forEach(ev => {
        builder.checkY(8, 'CAS Assessments');
        builder.body(`• ${ev.file_name || 'Unnamed'} — ${ev.evidence_type} / ${ev.cas_domain}`, 4);
        if (ev.assessor_notes) builder.body(`  Notes: ${ev.assessor_notes}`, 6, [100, 110, 140]);
      });
    }

    // Attribution
    builder.attributionBlock(
      a.assessor_email || builder.exportedByName,
      a.assessor_email || builder.exportedByEmail,
      'CAS Accredited Assessor'
    );

    if (i < assessments.length - 1) {
      builder.divider([180, 190, 220]);
      builder.spacer(4);
    }
  }
}

// ─── Section: ASM Observation Runs ─────────────────────────────────────────

function buildRunSections(builder, runs) {
  if (!runs.length) return;

  builder.addPage('ASM Observation Runs');
  builder.registerSection('ASM Scorer Control — Observation & Evaluation Records', `${runs.length} run(s)`);

  // Section header
  builder.doc.setFillColor(100, 50, 180);
  builder.doc.rect(0, builder.y - 8, PAGE_W, 18, 'F');
  builder.doc.setFont('helvetica', 'bold');
  builder.doc.setFontSize(14);
  builder.doc.setTextColor(255, 255, 255);
  builder.doc.text('SECTION II — ASM Scorer Control & Observation Records', MARGIN, builder.y + 5);
  builder.y += 16;
  builder.spacer(4);

  runs.forEach((run, i) => {
    builder.checkY(20, 'ASM Observation Runs');
    builder.banner(`Run ${i + 1}: ${run.target_identifier} [${run.run_identifier}]`, [100, 50, 180]);

    builder.heading3('Run Configuration');
    builder.labelValue('Run ID', run.run_identifier);
    builder.labelValue('Status', run.status);
    builder.labelValue('Target', run.target_identifier);
    builder.labelValue('Target Category', run.target_category);
    builder.labelValue('Target Type', run.target_type || '—');
    builder.labelValue('Analysis Scope', run.analysis_scope);
    builder.labelValue('Time Window', cap(run.time_window));
    builder.labelValue('Signal Resolution', cap(run.signal_resolution));
    builder.spacer(2);

    builder.heading3('Timeline');
    builder.labelValue('Started', fmtDateTime(run.started_at));
    builder.labelValue('Paused', fmtDateTime(run.paused_at));
    builder.labelValue('Terminated', fmtDateTime(run.terminated_at));
    builder.spacer(3);

    if (run.final_asm_score != null) {
      builder.heading3('ASM Evaluation Results');
      builder.checkY(20, 'ASM Observation Runs');
      // Big score box
      builder.doc.setFillColor(240, 241, 252);
      builder.doc.rect(MARGIN, builder.y, 50, 22, 'F');
      builder.doc.setFont('helvetica', 'bold');
      builder.doc.setFontSize(22);
      const scoreColor = run.final_asm_score >= 70 ? [30, 140, 80] : run.final_asm_score >= 50 ? [190, 130, 30] : [190, 50, 40];
      builder.doc.setTextColor(...scoreColor);
      builder.doc.text(run.final_asm_score.toFixed(1), MARGIN + 6, builder.y + 14);
      builder.doc.setFont('helvetica', 'normal');
      builder.doc.setFontSize(8);
      builder.doc.setTextColor(100, 110, 140);
      builder.doc.text('/ 100', MARGIN + 28, builder.y + 14);
      builder.doc.text('ASM Score', MARGIN + 6, builder.y + 20);
      builder.doc.setFont('helvetica', 'bold');
      builder.doc.setFontSize(10);
      builder.doc.setTextColor(50, 60, 100);
      builder.doc.text(run.asm_determination || '—', MARGIN + 56, builder.y + 14);
      builder.y += 28;

      // Sub-scores
      if (run.asm_scores) {
        try {
          const sub = JSON.parse(run.asm_scores);
          builder.heading3('Sub-Score Breakdown');
          Object.entries(sub).forEach(([k, v]) => {
            if (typeof v === 'number') {
              builder.scoreBar(cap(k), v, 10);
            }
          });
          builder.spacer(2);
        } catch (_) {}
      }

      builder.labelValue('Report Status', cap(run.report_status));
    }

    // Report narrative
    if (run.report_data) {
      try {
        const rpt = JSON.parse(run.report_data);
        builder.spacer(2);
        builder.heading3('Attention Environment Assessment');
        builder.body(rpt.attention_environment, 3);

        if ((rpt.dangers || []).length > 0) {
          builder.spacer(2);
          builder.heading3('Identified Risks & Dangers', [170, 50, 50]);
          builder.bulletList(rpt.dangers, [160, 50, 50]);
        }

        if ((rpt.stable_conditions || []).length > 0) {
          builder.spacer(2);
          builder.heading3('Stable & Acceptable Conditions', [40, 130, 80]);
          builder.bulletList(rpt.stable_conditions, [40, 120, 70]);
        }
      } catch (_) {}
    }

    // Scorer annotations
    if (run.scorer_annotations) {
      builder.spacer(2);
      builder.heading3('Scorer Annotations');
      builder.doc.setFillColor(248, 247, 255);
      builder.doc.rect(MARGIN, builder.y, CONTENT_W, 2, 'F');
      builder.body(run.scorer_annotations, 4, [90, 70, 150]);
    }

    builder.attributionBlock(
      run.scorer_email || builder.exportedByName,
      run.scorer_email || builder.exportedByEmail,
      'CAS Scorer'
    );

    if (i < runs.length - 1) {
      builder.divider([180, 160, 220]);
      builder.spacer(4);
    }
  });
}

// ─── Section: Attention Pressure Index ──────────────────────────────────────

function buildAPISections(builder, pressureRecords) {
  if (!pressureRecords.length) return;

  builder.addPage('Attention Pressure Index');
  builder.registerSection('Attention Pressure Index (API) Assessments', `${pressureRecords.length} record(s)`);

  builder.doc.setFillColor(20, 130, 100);
  builder.doc.rect(0, builder.y - 8, PAGE_W, 18, 'F');
  builder.doc.setFont('helvetica', 'bold');
  builder.doc.setFontSize(14);
  builder.doc.setTextColor(255, 255, 255);
  builder.doc.text('SECTION III — Attention Pressure Index (API) Assessments', MARGIN, builder.y + 5);
  builder.y += 16;
  builder.spacer(4);

  pressureRecords.forEach((pr, i) => {
    builder.checkY(20, 'Attention Pressure Index');
    const label = pr.website_label || pr.platform;
    builder.banner(`Record ${i + 1}: ${label}`, [20, 130, 100]);

    builder.labelValue('Platform', pr.platform);
    if (pr.website_label) builder.labelValue('Label', pr.website_label);
    if (pr.website_url) builder.labelValue('URL', pr.website_url);
    if (pr.snapshot_label) builder.labelValue('Snapshot', pr.snapshot_label);
    builder.spacer(2);

    builder.heading3('API Metrics');

    const metrics = [
      ['Content Frequency (posts/hr)', pr.content_frequency, 100],
      ['Algorithmic Amplification', pr.algorithmic_amplification, 10],
      ['Emotional Salience', pr.emotional_salience, 10],
      ['Engagement Velocity', pr.engagement_velocity, 10],
      ['Feedback Intensity', pr.feedback_intensity, 10],
    ];
    metrics.forEach(([label, val, max]) => {
      if (val != null) builder.scoreBar(label, val, max);
    });

    builder.spacer(2);

    if (pr.attention_pressure_index != null) {
      builder.checkY(18, 'Attention Pressure Index');
      builder.doc.setFillColor(240, 252, 248);
      builder.doc.rect(MARGIN, builder.y, CONTENT_W, 14, 'F');
      builder.doc.setFont('helvetica', 'bold');
      builder.doc.setFontSize(13);
      const apiScore = pr.attention_pressure_index;
      const apiColor = apiScore < 35 ? [30, 140, 80] : apiScore < 65 ? [190, 130, 30] : [190, 50, 40];
      builder.doc.setTextColor(...apiColor);
      builder.doc.text(`API Score: ${apiScore.toFixed(1)} / 100`, MARGIN + 4, builder.y + 9);
      builder.y += 18;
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
      builder.divider([160, 210, 195]);
      builder.spacer(4);
    }
  });
}

// ─── Final: Summary Page ─────────────────────────────────────────────────────

function buildSummaryPage(builder, assessments, runs, pressureRecords) {
  builder.addPage('Executive Summary');
  builder.registerSection('Executive Summary');

  builder.doc.setFillColor(30, 40, 90);
  builder.doc.rect(0, builder.y - 8, PAGE_W, 18, 'F');
  builder.doc.setFont('helvetica', 'bold');
  builder.doc.setFontSize(14);
  builder.doc.setTextColor(255, 255, 255);
  builder.doc.text('EXECUTIVE SUMMARY', MARGIN, builder.y + 5);
  builder.y += 16;
  builder.spacer(5);

  builder.heading2('Records Included in This Report');

  const rows = [
    ['CAS Assessments', assessments.length],
    ['ASM Observation Runs', runs.length],
    ['Attention Pressure Index Records', pressureRecords.length],
    ['Total Records', assessments.length + runs.length + pressureRecords.length],
  ];

  rows.forEach(([label, count]) => {
    builder.checkY(8, 'Executive Summary');
    builder.doc.setFont('helvetica', count === rows[rows.length - 1][1] ? 'bold' : 'normal');
    builder.doc.setFontSize(10);
    builder.doc.setTextColor(50, 55, 80);
    builder.doc.text(label, MARGIN + 3, builder.y);
    builder.doc.setFont('helvetica', 'bold');
    builder.doc.setTextColor(60, 80, 200);
    builder.doc.text(String(count), PAGE_W - MARGIN - 3, builder.y, { align: 'right' });
    builder.y += 7;
    builder.doc.setDrawColor(220, 223, 240);
    builder.doc.line(MARGIN + 3, builder.y - 0.5, PAGE_W - MARGIN - 3, builder.y - 0.5);
  });

  builder.spacer(8);

  // ASM score summary
  const scoredRuns = runs.filter(r => r.final_asm_score != null);
  if (scoredRuns.length > 0) {
    builder.heading2('ASM Score Summary');
    const avgScore = scoredRuns.reduce((s, r) => s + r.final_asm_score, 0) / scoredRuns.length;
    const best = Math.max(...scoredRuns.map(r => r.final_asm_score));
    const worst = Math.min(...scoredRuns.map(r => r.final_asm_score));

    [
      ['Average ASM Score', avgScore.toFixed(1)],
      ['Highest Score', best.toFixed(1)],
      ['Lowest Score', worst.toFixed(1)],
      ['Runs Meeting Standards', String(runs.filter(r => r.asm_determination === 'Meets ASM Standards').length)],
      ['Runs Partially Meeting Standards', String(runs.filter(r => r.asm_determination === 'Partially Meets ASM Standards').length)],
      ['Runs Not Meeting Standards', String(runs.filter(r => r.asm_determination === 'Does Not Meet ASM Standards').length)],
    ].forEach(([label, val]) => {
      builder.labelValue(label, val);
    });

    builder.spacer(6);
  }

  builder.heading2('Report Certification');
  builder.spacer(2);
  builder.attributionBlock(builder.exportedByName, builder.exportedByEmail, 'CAS Authority / Scorer');

  builder.spacer(6);
  builder.doc.setFont('helvetica', 'italic');
  builder.doc.setFontSize(8);
  builder.doc.setTextColor(140, 148, 175);
  builder.doc.text(
    'This report was generated by the Cognitive Attentional Standard (CAS) platform. All data contained herein is derived from',
    MARGIN, builder.y
  );
  builder.y += 5;
  builder.doc.text(
    'official ASM observation runs, CAS assessments, and API evaluations conducted under the Attention Safeguard Model program.',
    MARGIN, builder.y
  );
}

// ─── Main Handler ────────────────────────────────────────────────────────────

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
    } = await req.json();

    const exportDate = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

    // Fetch full records
    const assessments = assessmentIds.length
      ? await Promise.all(assessmentIds.map(id => base44SDK.asServiceRole.entities.Assessment.get(id).catch(() => null)))
        .then(arr => arr.filter(Boolean))
      : [];

    const runs = runIds.length
      ? await Promise.all(runIds.map(id => base44SDK.asServiceRole.entities.ASMRun.get(id).catch(() => null)))
        .then(arr => arr.filter(Boolean))
      : [];

    const pressureRecords = pressureIds.length
      ? await Promise.all(pressureIds.map(id => base44SDK.asServiceRole.entities.SocialPressureInput.get(id).catch(() => null)))
        .then(arr => arr.filter(Boolean))
      : [];

    // Fetch logo as base64 if provided
    let logoBase64 = null;
    if (logoUrl) {
      try {
        const imgRes = await fetch(logoUrl);
        if (imgRes.ok) {
          const buf = await imgRes.arrayBuffer();
          const bytes = new Uint8Array(buf);
          let bin = '';
          for (const b of bytes) bin += String.fromCharCode(b);
          logoBase64 = btoa(bin);
        }
      } catch (_) { /* skip */ }
    }

    // ── Build PDF ──

    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    // Remove auto-created first page
    doc.deletePage(1);

    const builder = new PDFBuilder(doc, logoBase64, query, exportedByName, exportedByEmail, exportDate);

    // 1. Cover (no page # on cover — counted as page 1 internally)
    doc.addPage();
    builder.pageNum = 0;
    buildCoverPage(builder);

    // 2. Summary (register before TOC sections)
    buildSummaryPage(builder, assessments, runs, pressureRecords);

    // 3. Content sections
    await buildAssessmentSections(builder, assessments, base44SDK);
    buildRunSections(builder, runs);
    buildAPISections(builder, pressureRecords);

    // 4. Footer on last page
    builder._drawFooter();

    // 5. Inject TOC after cover (page 2)
    // We need to add the TOC as a new page inserted at position 2
    // jsPDF doesn't support page insertion, so we rebuild: cover + TOC + content
    // Instead, render TOC in-place after cover by building a second doc

    const doc2 = new jsPDF({ unit: 'mm', format: 'a4' });
    doc2.deletePage(1);

    // Rebuild with TOC baked in
    const builder2 = new PDFBuilder(doc2, logoBase64, query, exportedByName, exportedByEmail, exportDate);

    // Cover
    doc2.addPage();
    builder2.pageNum = 0;
    buildCoverPage(builder2);

    // Fake TOC page (we'll fill after building everything — jsPDF has no insert)
    // Instead: placeholder page
    builder2.addPage('Table of Contents');
    const tocPageNum = builder2.pageNum;

    // Summary
    buildSummaryPage(builder2, assessments, runs, pressureRecords);

    // Content
    await buildAssessmentSections(builder2, assessments, base44SDK);
    buildRunSections(builder2, runs);
    buildAPISections(builder2, pressureRecords);
    builder2._drawFooter();

    // Now go back and fill TOC manually
    // We have tocEntries after building — write them on the TOC page
    // Use doc2.setPage to navigate
    doc2.setPage(tocPageNum);

    let ty = MARGIN + HEADER_RESERVE;
    doc2.setFillColor(245, 246, 252);
    doc2.rect(MARGIN, ty - 6, CONTENT_W, 14, 'F');
    doc2.setFont('helvetica', 'bold');
    doc2.setFontSize(16);
    doc2.setTextColor(30, 40, 80);
    doc2.text('Table of Contents', MARGIN + 4, ty + 4);
    ty += 14;

    builder2.tocEntries.forEach((entry, i) => {
      doc2.setFont('helvetica', 'bold');
      doc2.setFontSize(9.5);
      doc2.setTextColor(50, 60, 120);
      doc2.text(`${i + 1}.  ${entry.title}`, MARGIN + 3, ty);
      doc2.setFont('helvetica', 'normal');
      doc2.setFontSize(8.5);
      doc2.setTextColor(130, 140, 165);
      doc2.text(`Page ${entry.page}`, PAGE_W - MARGIN - 3, ty, { align: 'right' });
      if (entry.description) {
        ty += 5;
        doc2.setFontSize(8);
        doc2.setTextColor(150, 158, 180);
        doc2.text(entry.description, MARGIN + 8, ty);
      }
      ty += 7;
      doc2.setDrawColor(225, 228, 240);
      doc2.line(MARGIN + 3, ty - 1, PAGE_W - MARGIN - 3, ty - 1);
    });

    // TOC footer
    doc2.setDrawColor(180, 180, 200);
    doc2.line(MARGIN, PAGE_H - FOOTER_H - 2, PAGE_W - MARGIN, PAGE_H - FOOTER_H - 2);
    doc2.setFont('helvetica', 'normal');
    doc2.setFontSize(7.5);
    doc2.setTextColor(120, 120, 140);
    doc2.text(query, MARGIN, PAGE_H - 7);
    doc2.text(exportDate, PAGE_W / 2, PAGE_H - 7, { align: 'center' });
    doc2.text(`Page ${tocPageNum}`, PAGE_W - MARGIN, PAGE_H - 7, { align: 'right' });

    const pdfBytes = doc2.output('arraybuffer');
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