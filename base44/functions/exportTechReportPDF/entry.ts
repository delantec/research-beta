import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { jsPDF } from 'npm:jspdf@4.0.0';

// Renders the EXISTING "Full Assessment Report" (the Documents tab output) to a PDF, unaltered.
// No LLM is called here — it reads the already-generated output_documents (_raw + compliance_report
// + improvement_roadmap) and prints it exactly as the on-screen report shows it.

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { assessmentId } = await req.json();
    const assessment = await base44.entities.Assessment.get(assessmentId);

    // Load the already-generated Full Assessment Report
    let docs = null;
    let raw = null;
    if (assessment.output_documents) {
      let meta;
      try { meta = JSON.parse(assessment.output_documents); } catch (_) { meta = null; }
      if (meta?._docs_url) {
        try {
          const r = await fetch(meta._docs_url);
          const full = await r.json();
          docs = full || null;
          raw = full?._raw || null;
        } catch (_) { docs = meta; }
      } else if (meta) {
        docs = meta;
        raw = meta?._raw || null;
      }
    }

    if (!docs) {
      return Response.json({ error: 'No Full Assessment Report has been generated yet. Open the assessment, go to the Documents tab, and click Generate Report first.' }, { status: 400 });
    }

    const compliance = docs.compliance_report || {};
    const roadmap = docs.improvement_roadmap || {};

    // ── PDF setup ──
    const doc = new jsPDF({ unit: 'pt', format: 'letter' });
    const pageWidth = doc.internal.pageSize.width;
    const pageHeight = doc.internal.pageSize.height;
    const margin = 54;
    const contentWidth = pageWidth - 2 * margin;
    let y = margin;
    const BODY = 'helvetica';

    const checkPage = (need = 14) => { if (y + need > pageHeight - margin) { doc.addPage(); y = margin; } };

    const heading = (text, level = 1) => {
      const sz = level === 1 ? 14 : level === 2 ? 11.5 : 10.5;
      checkPage(sz * 2.6);
      y += level === 1 ? 16 : level === 2 ? 10 : 6;
      doc.setFont(BODY, 'bold');
      doc.setFontSize(sz);
      doc.setTextColor(level === 1 ? 30 : 60, level === 1 ? 41 : 60, level === 1 ? 80 : 90);
      doc.splitTextToSize(String(text), contentWidth).forEach((l) => { doc.text(l, margin, y); y += sz * 1.1; });
      if (level === 1) { doc.setDrawColor(99, 102, 241); doc.setLineWidth(1.2); doc.line(margin, y, margin + contentWidth, y); }
      y += level === 1 ? 10 : 4;
      doc.setTextColor(20, 20, 20);
    };

    const para = (text, opts = {}) => {
      if (text === null || text === undefined || text === '') return;
      const { size = 10, style = 'normal', indent = 0, color = [40, 40, 40], gap = 5 } = opts;
      doc.setFont(BODY, style); doc.setFontSize(size); doc.setTextColor(...color);
      const lines = doc.splitTextToSize(String(text), contentWidth - indent);
      const lh = size * 1.5;
      lines.forEach((line) => { checkPage(lh); doc.text(line, margin + indent, y); y += lh; });
      y += gap;
    };

    const labeledBlock = (label, value) => {
      if (value === null || value === undefined || value === '') return;
      doc.setFont(BODY, 'bold'); doc.setFontSize(9); doc.setTextColor(90, 90, 110);
      checkPage(13); doc.text(String(label).toUpperCase(), margin, y); y += 13;
      para(value, { size: 10, gap: 8 });
    };

    const numberedList = (label, items) => {
      if (!Array.isArray(items) || !items.length) return;
      if (label) { doc.setFont(BODY, 'bold'); doc.setFontSize(9.5); doc.setTextColor(60, 60, 90); checkPage(13); doc.text(label, margin, y); y += 14; }
      items.forEach((it, i) => para(`${i + 1}.  ${typeof it === 'string' ? it : JSON.stringify(it)}`, { indent: 16, gap: 3 }));
      y += 4;
    };

    const harmCard = (id, lbl, hpa) => {
      const title = `[${id || ''}] ${lbl || ''}`.trim();
      doc.setFont(BODY, 'bold'); doc.setFontSize(9.5); doc.setTextColor(50, 50, 80);
      checkPage(13); doc.text(title, margin + 8, y); y += 13;
      if (hpa) {
        if (hpa.design_feature) para(`Design Feature: ${hpa.design_feature}`, { indent: 16, size: 9.5, gap: 2 });
        if (hpa.structural_vulnerability) para(`Structural Vulnerability: ${hpa.structural_vulnerability}`, { indent: 16, size: 9.5, gap: 2 });
        if (hpa.likely_harm_outcome) para(`Likely Harm: ${hpa.likely_harm_outcome}`, { indent: 16, size: 9.5, gap: 2 });
      }
      y += 4;
    };

    // ── COVER / metadata header (mirrors on-screen CAS Assessment Report block) ──
    y = margin + 50;
    doc.setFont(BODY, 'bold'); doc.setFontSize(20); doc.setTextColor(30, 41, 80);
    doc.splitTextToSize('Full Assessment Report', contentWidth).forEach((l) => { doc.text(l, margin, y); y += 26; });
    y += 4;
    doc.setFont(BODY, 'italic'); doc.setFontSize(11); doc.setTextColor(90, 90, 110);
    doc.text('Cognitive Attentional Standards Research Platform', margin, y); y += 24;
    doc.setDrawColor(180, 180, 200); doc.setLineWidth(0.7); doc.line(margin, y, margin + contentWidth, y); y += 16;

    doc.setFont(BODY, 'bold'); doc.setFontSize(11); doc.setTextColor(120, 80, 20);
    doc.text('CAS Assessment Report', margin, y); y += 18;
    const metaPairs = [
      ['Author', assessment.researcher_full_name || assessment.organization_name],
      ['School', assessment.researcher_school || '—'],
      ['System', 'Cognitive Attentional Standards Platform'],
      ['Framework Originator', 'Delante Clarke'],
      ['Framework Components', 'Attention Safeguard Models, Sociological Impact Assessment'],
      ['Year', '2026'],
      ['Subject', assessment.system_product_name],
      ['Mode', 'Research Mode (Non-Certifying)'],
      ['Generated', docs.generated_at ? new Date(docs.generated_at).toLocaleString() : new Date().toLocaleString()],
    ];
    metaPairs.forEach(([k, v]) => {
      doc.setFont(BODY, 'bold'); doc.setFontSize(9.5); doc.setTextColor(60, 60, 80);
      doc.text(`${k}:`, margin, y);
      doc.setFont(BODY, 'normal'); doc.setTextColor(25, 25, 25);
      const vLines = doc.splitTextToSize(String(v ?? '—'), contentWidth - 160);
      vLines.forEach((l, i) => doc.text(l, margin + 160, y + i * 13));
      y += Math.max(15, vLines.length * 13);
    });

    // ── 1. PRELIMINARY ASSESSMENT REPORT ──
    doc.addPage(); y = margin;
    heading('Preliminary Assessment Report', 1);
    const prelim = raw?.preliminary_report;
    if (prelim) {
      labeledBlock('Generated', `${prelim.generated_at ? new Date(prelim.generated_at).toLocaleString() : 'N/A'} · ${prelim.pages_scanned ?? 'N/A'} pages scanned`);
      if (prelim.title) labeledBlock('Title', prelim.title);
      labeledBlock('Executive Summary', prelim.executive_summary);
      labeledBlock('Generated Findings', compliance.preliminary_findings);
      const sigGroup = (lbl, arr) => {
        if (!Array.isArray(arr) || !arr.length) return;
        heading(lbl, 3);
        arr.forEach((s) => para(`${s.signal}${s.description ? ` — ${s.description}` : ''}`, { indent: 12, size: 9.5, gap: 3 }));
      };
      sigGroup('AEA Signals', prelim.attention_exposure_signals);
      sigGroup('AIS Signals', prelim.attention_equity_signals);
      sigGroup('SPI Signals', prelim.safeguard_signals);
      labeledBlock('Next Steps', prelim.next_steps);
    } else {
      para('No preliminary report recorded for this assessment.', { style: 'italic' });
    }

    // ── 2. ASSESSMENT SCORING (AEA / AIS / SPI) with indicators ──
    heading('Assessment Scoring (AEA / AIS / SPI)', 1);
    const sc = raw?.scores;
    if (sc && (sc.aea || sc.ais || sc.spi)) {
      const scoreLine = (lbl, o) => {
        if (!o) return;
        doc.setFont(BODY, 'bold'); doc.setFontSize(11); doc.setTextColor(50, 50, 90);
        checkPage(15);
        doc.text(`${lbl}: ${o.total ?? '—'}`, margin, y); y += 15;
        doc.setFont(BODY, 'normal'); doc.setFontSize(9); doc.setTextColor(110, 110, 120);
        const sub = `Assessor: ${o.assessor_email || 'N/A'} · ${o.saved_at ? new Date(o.saved_at).toLocaleDateString() : 'N/A'}${o.highest_burden_group ? ` · Highest Burden Group: ${o.highest_burden_group}` : ''}`;
        doc.text(doc.splitTextToSize(sub, contentWidth), margin, y); y += 14;
        if (o.indicators && typeof o.indicators === 'object') {
          Object.entries(o.indicators).forEach(([k, v]) => {
            checkPage(12);
            doc.setFont(BODY, 'normal'); doc.setFontSize(9.5); doc.setTextColor(40, 40, 40);
            doc.text(`• ${String(k).replace(/_/g, ' ')}: ${v}`, margin + 12, y); y += 12;
          });
        }
        y += 8;
      };
      scoreLine('AEA (Attention Equity Assessment)', sc.aea);
      scoreLine('AIS (Attention Inequity Score)', sc.ais);
      scoreLine('SPI (Safeguard Pressure Index)', sc.spi);
      labeledBlock('Scores Summary', compliance.scores_summary);
    } else {
      para('No scores recorded for this assessment.', { style: 'italic' });
    }

    // ── 3. SOCIOLOGICAL IMPACT ASSESSMENT (SIA) ──
    heading('Sociological Impact Assessment (SIA) Report', 1);
    const sia = raw?.sia;
    if (sia) {
      labeledBlock('Mode', sia.mode === 'A_include' ? 'Mode A — Included' : 'Mode B — Exempted');
      labeledBlock('Status', sia.status === 'complete' ? 'Complete' : 'In Progress');
      if (sia.completed_at) labeledBlock('Finalized', new Date(sia.completed_at).toLocaleString());
      if (sia.assessor_email) labeledBlock('Assessor', sia.assessor_email);

      if (Array.isArray(sia.aio_triggers) && sia.aio_triggers.length) {
        heading(`AIO — Age Impact Triggers${sia.aio_primary_cohort ? ` (Primary Cohort: ${sia.aio_primary_cohort})` : ''}`, 2);
        sia.aio_triggers.forEach((t) => harmCard(t.id, t.label, t.hpa_override || t.hpa));
      }
      if (Array.isArray(sia.ddio_flags) && sia.ddio_flags.length) {
        heading('DDIO — Digital Divide Flags', 2);
        sia.ddio_flags.forEach((f) => harmCard(f.id, f.label, f.hpa_override || f.hpa));
      }
      if (Array.isArray(sia.rsio_flags) && sia.rsio_flags.length) {
        heading('RSIO — Racialized Structural Risk', 2);
        sia.rsio_flags.forEach((f) => harmCard(f.id, f.label, f.hpa_override || f.hpa));
      }
      if (Array.isArray(sia.hpa_entries) && sia.hpa_entries.length) {
        heading('HPA — Harm Ledger', 2);
        sia.hpa_entries.forEach((h) => harmCard(h.id, h.label, h));
      }
      if (Array.isArray(sia.tre_fixes) && sia.tre_fixes.length) {
        heading('TRE — Required Institutional Fixes', 2);
        sia.tre_fixes.forEach((fix) => {
          doc.setFont(BODY, 'bold'); doc.setFontSize(9.5); doc.setTextColor(50, 50, 80);
          checkPage(13); doc.text(String(fix.finding_id || ''), margin + 8, y); y += 13;
          if (fix.l1) para(`L1 (Design): ${fix.l1}`, { indent: 16, size: 9.5, gap: 2 });
          if (fix.l2) para(`L2 (Structural): ${fix.l2}`, { indent: 16, size: 9.5, gap: 2 });
          if (fix.l3) para(`L3 (Governance): ${fix.l3}`, { indent: 16, size: 9.5, gap: 2 });
          y += 4;
        });
      }
      labeledBlock('SIA Narrative', compliance.sia_section);
    } else {
      para('No SIA conducted for this assessment.', { style: 'italic' });
    }

    // ── 4. ASM SCORER RESULTS ──
    heading('ASM Scorer Results', 1);
    if (Array.isArray(raw?.asm_runs) && raw.asm_runs.length) {
      raw.asm_runs.forEach((run) => {
        labeledBlock('Run Identifier', run.run_identifier);
        labeledBlock('Target', `${run.target_identifier} · ${run.target_type} · Category ${run.target_category}`);
        if (run.final_asm_score != null) labeledBlock('Final ASM Score', `${run.final_asm_score} / 100`);
        if (run.asm_determination) labeledBlock('Determination', run.asm_determination);
        labeledBlock('Status', `${run.status} · Report: ${run.report_status}`);
        if (run.scorer_annotations) labeledBlock('Scorer Annotations', run.scorer_annotations);
        if (run.started_at) labeledBlock('Started', `${new Date(run.started_at).toLocaleString()}${run.terminated_at ? ` · Terminated: ${new Date(run.terminated_at).toLocaleString()}` : ''}`);
      });
      labeledBlock('ASM Narrative', compliance.asm_section);
    } else if (Array.isArray(raw?.asm_scores) && raw.asm_scores.length) {
      raw.asm_scores.forEach((a) => {
        heading(a.snapshot_label || a.platform, 2);
        labeledBlock('Platform', a.platform);
        labeledBlock('ASM Score', `${a.asm_score != null ? Number(a.asm_score).toFixed(2) : '—'} / 100 (higher = better)`);
        labeledBlock('Attention Pressure Index', a.attention_pressure_index);
        labeledBlock('Safeguard Activation Frequency', a.safeguard_activation_frequency);
        labeledBlock('Attention Load Volatility', a.attention_load_volatility);
        labeledBlock('Recovery Score', a.recovery_score);
      });
      labeledBlock('ASM Narrative', compliance.asm_section);
    } else {
      para('No ASM Scorer runs linked to this assessment target.', { style: 'italic' });
    }

    // ── 5. C.A.S. COMPLIANCE REPORT ──
    heading('C.A.S. Compliance Report', 1);
    labeledBlock('Summary', compliance.summary);
    labeledBlock('Scope Limits', compliance.scope_limits);
    labeledBlock('Findings', compliance.findings);
    labeledBlock('SIA Narrative', compliance.sia_section);
    labeledBlock('ASM Narrative', compliance.asm_section);
    labeledBlock('Validity', compliance.validity);
    labeledBlock('Ethics Disclaimer', compliance.ethics_disclaimer);

    // ── 6. C.A.S. IMPROVEMENT ROADMAP ──
    heading('C.A.S. Improvement Roadmap', 1);
    labeledBlock('Overview', roadmap.overview);
    numberedList('AEA — Attention Exposure', roadmap.aea_recommendations);
    numberedList('AIS — Attention Inequity', roadmap.ais_recommendations);
    numberedList('SPI — Safeguard & Protection', roadmap.spi_recommendations);
    numberedList('SIA — Sociological Impact', roadmap.sia_recommendations);
    numberedList('ASM — Attention Safeguard Model', roadmap.asm_recommendations);
    labeledBlock('Validity', roadmap.validity);
    labeledBlock('Ethics Disclaimer', roadmap.ethics_disclaimer);

    // ── HEADERS & PAGE NUMBERS ──
    const totalPages = doc.internal.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      if (p > 1) {
        doc.setFont(BODY, 'italic'); doc.setFontSize(8); doc.setTextColor(130, 130, 140);
        doc.text(`Full Assessment Report — ${assessment.organization_name}`, margin, margin - 24);
        doc.setDrawColor(210, 210, 220); doc.setLineWidth(0.4);
        doc.line(margin, margin - 18, margin + contentWidth, margin - 18);
      }
      doc.setFont(BODY, 'normal'); doc.setFontSize(8); doc.setTextColor(130, 130, 140);
      doc.text(`Page ${p} of ${totalPages}`, pageWidth / 2, pageHeight - margin / 2, { align: 'center' });
    }

    const pdfBytes = doc.output('arraybuffer');
    const pdfFile = new File([pdfBytes], `Full-Assessment-Report-${assessmentId}.pdf`, { type: 'application/pdf' });
    const uploadResult = await base44.integrations.Core.UploadFile({ file: pdfFile });
    const fileUrl = uploadResult?.file_url || uploadResult?.url;
    if (!fileUrl) return Response.json({ error: 'Failed to upload PDF' }, { status: 500 });
    return Response.json({ fileUrl });
  } catch (error) {
    console.error('Error exporting tech report:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});