import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { jsPDF } from 'npm:jspdf@4.0.0';

const CANONICAL_CITATION = 'Clark, D. (2026). Cognitive Attentional Standards Platform (C.A.S.): Research Platform (C.A.S.edu). Institute for Digital Equity and Attention Science (I.D.E.A.S.).';

const safeParse = (v) => { try { return v ? JSON.parse(v) : null; } catch { return null; } };
const prettyKey = (k) => String(k).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
const toCell = (v) => {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
};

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

    const prelim = safeParse(assessment.preliminary_report);
    const signals = safeParse(assessment.detected_signals);
    const algReport = safeParse(assessment.algorithm_detection_report);

    // ── PDF setup ──
    const doc = new jsPDF({ unit: 'pt', format: 'letter' });
    const pageWidth = doc.internal.pageSize.width;   // 612
    const pageHeight = doc.internal.pageSize.height; // 792
    const margin = 54; // 0.75"
    const contentWidth = pageWidth - 2 * margin;
    let y = margin;

    const BODY = 'helvetica';
    const checkPage = (need = 14) => { if (y + need > pageHeight - margin) { doc.addPage(); y = margin; } };

    const heading = (text, level = 1) => {
      const sz = level === 1 ? 14 : 11.5;
      checkPage(sz * 2.6);
      y += level === 1 ? 14 : 9;
      doc.setFont(BODY, 'bold');
      doc.setFontSize(sz);
      doc.setTextColor(30, 41, 80);
      doc.splitTextToSize(String(text), contentWidth).forEach((l) => { doc.text(l, margin, y); y += sz * 1.05; });
      y += 2;
      if (level === 1) {
        doc.setDrawColor(99, 102, 241);
        doc.setLineWidth(1.2);
        doc.line(margin, y, margin + contentWidth, y);
      }
      y += sz * 0.7;
      doc.setTextColor(20, 20, 20);
    };

    const paragraph = (text, opts = {}) => {
      if (text === null || text === undefined || text === '') return;
      const { size = 10, style = 'normal', indent = 0, color = [40, 40, 40] } = opts;
      doc.setFont(BODY, style);
      doc.setFontSize(size);
      doc.setTextColor(...color);
      const lines = doc.splitTextToSize(String(text), contentWidth - indent);
      const lh = size * 1.5;
      lines.forEach((line) => { checkPage(lh); doc.text(line, margin + indent, y); y += lh; });
      y += 4;
    };

    // Label/value pairs — value wraps under its own column, never truncated.
    const keyValueBlock = (pairs) => {
      const valid = pairs.filter(([, v]) => v !== undefined);
      if (!valid.length) return;
      doc.setFont(BODY, 'bold'); doc.setFontSize(9.5);
      const labelW = Math.min(210, Math.max(...valid.map(([k]) => doc.getTextWidth(String(k) + ':')), 90) + 14);
      valid.forEach(([k, v]) => {
        doc.setFont(BODY, 'bold'); doc.setFontSize(9.5); doc.setTextColor(60, 60, 80);
        const valW = contentWidth - labelW;
        const valLines = doc.splitTextToSize(toCell(v), valW);
        const rowH = Math.max(14, valLines.length * 13);
        checkPage(rowH);
        doc.text(String(k) + ':', margin, y + 10);
        doc.setFont(BODY, 'normal'); doc.setTextColor(25, 25, 25);
        let vy = y + 10;
        valLines.forEach((l) => { doc.text(l, margin + labelW, vy); vy += 13; });
        y += rowH;
      });
      y += 8;
    };

    // APA-style table with DYNAMIC column widths so labels are never cut off.
    const table = (caption, columns, rows) => {
      if (!columns?.length || !rows?.length) return;
      doc.setFontSize(9);
      const natural = columns.map((col, i) => {
        doc.setFont(BODY, 'bold');
        let w = doc.getTextWidth(String(col));
        doc.setFont(BODY, 'normal');
        rows.forEach((r) => { w = Math.max(w, doc.getTextWidth(String(r[i] ?? ''))); });
        return w + 14;
      });
      const totalNatural = natural.reduce((a, b) => a + b, 0);
      let colW;
      if (totalNatural <= contentWidth) {
        const extra = (contentWidth - totalNatural) / columns.length;
        colW = natural.map((w) => w + extra);
      } else {
        const scale = contentWidth / totalNatural;
        colW = natural.map((w) => Math.max(w * scale, 38));
        const sum = colW.reduce((a, b) => a + b, 0);
        if (sum > contentWidth) { const s = contentWidth / sum; colW = colW.map((w) => w * s); }
      }
      const cellPad = 5;

      if (caption) {
        checkPage(16);
        doc.setFont(BODY, 'italic'); doc.setFontSize(9.5); doc.setTextColor(60, 60, 60);
        doc.splitTextToSize(caption, contentWidth).forEach((l) => { checkPage(13); doc.text(l, margin, y); y += 13; });
        y += 3;
      }

      const renderHeader = () => {
        doc.setDrawColor(40, 40, 40); doc.setLineWidth(0.9);
        doc.line(margin, y, margin + contentWidth, y); y += 3;
        doc.setFont(BODY, 'bold'); doc.setFontSize(9); doc.setTextColor(20, 20, 20);
        const headLines = columns.map((c, i) => doc.splitTextToSize(String(c), colW[i] - 2 * cellPad));
        const hH = Math.max(18, ...headLines.map((ls) => ls.length * 11 + 8));
        let cx = margin;
        headLines.forEach((lines, i) => {
          let cy = y + 11;
          lines.forEach((ln) => { doc.text(ln, cx + cellPad, cy); cy += 11; });
          cx += colW[i];
        });
        y += hH;
        doc.setLineWidth(0.5); doc.line(margin, y, margin + contentWidth, y); y += 3;
      };

      checkPage(50);
      renderHeader();
      doc.setFont(BODY, 'normal'); doc.setFontSize(9); doc.setTextColor(30, 30, 30);
      rows.forEach((row) => {
        const cellLines = row.map((cell, i) => doc.splitTextToSize(String(cell ?? ''), colW[i] - 2 * cellPad));
        const rowH = Math.max(16, ...cellLines.map((ls) => ls.length * 11 + 7));
        if (y + rowH > pageHeight - margin) { doc.addPage(); y = margin; renderHeader(); doc.setFont(BODY, 'normal'); doc.setFontSize(9); doc.setTextColor(30, 30, 30); }
        let cx = margin;
        cellLines.forEach((lines, i) => {
          let cy = y + 11;
          lines.forEach((ln) => { doc.text(ln, cx + cellPad, cy); cy += 11; });
          cx += colW[i];
        });
        y += rowH;
      });
      doc.setDrawColor(40, 40, 40); doc.setLineWidth(0.9);
      doc.line(margin, y, margin + contentWidth, y); y += 14;
    };

    // Render ANY array of objects as a complete table (every key becomes a column).
    const objectArrayTable = (caption, arr) => {
      if (!Array.isArray(arr) || !arr.length) return;
      const keys = [];
      arr.forEach((o) => { if (o && typeof o === 'object') Object.keys(o).forEach((k) => { if (!keys.includes(k)) keys.push(k); }); });
      if (!keys.length) {
        table(caption, ['Value'], arr.map((v) => [toCell(v)]));
        return;
      }
      const rows = arr.map((o) => keys.map((k) => toCell(o?.[k])));
      table(caption, keys.map(prettyKey), rows);
    };

    let tableNum = 1;
    const nextCap = (label) => `Table ${tableNum++}. ${label}.`;

    // ── COVER ──
    y = margin + 60;
    doc.setFont(BODY, 'bold'); doc.setFontSize(20); doc.setTextColor(30, 41, 80);
    doc.splitTextToSize('Cognitive Attentional Standards Research and Technical Report', contentWidth)
      .forEach((l) => { doc.text(l, margin, y); y += 26; });
    y += 6;
    doc.setFont(BODY, 'italic'); doc.setFontSize(12); doc.setTextColor(90, 90, 110);
    doc.text('Cognitive Attentional Standards Research Platform', margin, y); y += 30;
    doc.setDrawColor(180, 180, 200); doc.setLineWidth(0.7);
    doc.line(margin, y, margin + contentWidth, y); y += 16;

    // ── "CAS Assessment Report" metadata block — mirrors the on-screen header exactly ──
    doc.setFont(BODY, 'bold'); doc.setFontSize(11); doc.setTextColor(120, 80, 20);
    doc.text('CAS Assessment Report', margin, y + 10); y += 22;
    keyValueBlock([
      ['Author', assessment.researcher_full_name || assessment.organization_name],
      ['School', assessment.researcher_school || '—'],
      ['System', 'Cognitive Attentional Standards Platform'],
      ['Framework Originator', 'Delante Clarke'],
      ['Framework Components', 'Attention Safeguard Models, Sociological Impact Assessment'],
      ['Year', '2026'],
      ['Subject', assessment.system_product_name],
      ['Mode', 'Research Mode (Non-Certifying)'],
    ]);
    doc.setDrawColor(180, 180, 200); doc.setLineWidth(0.7);
    doc.line(margin, y, margin + contentWidth, y); y += 16;

    keyValueBlock([
      ['Subject Organization', assessment.organization_name],
      ['System / Product', `${assessment.system_product_name} (${assessment.system_type})`],
      ['Primary URL', assessment.primary_url],
      ['Assessment Type', assessment.assessment_type || 'Research'],
      ['Sequential ID', assessment.sequential_id],
      ['Researcher', assessment.researcher_full_name || 'C.A.S. Research Team'],
      ['School Email', assessment.researcher_school_email],
      ['Institution', assessment.researcher_school || 'Institute for Digital Equity and Attention Science'],
      ['Report Date', new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })],
      ['Document ID', assessmentId],
      ['Status', String(assessment.status || '').replace(/_/g, ' ')],
      ['License Status', assessment.license_status],
    ]);

    // ── 1. SCOPE & PARAMETERS ──
    doc.addPage(); y = margin;
    heading('Assessment Scope and Parameters', 1);
    keyValueBlock([
      ['Authority Decision', assessment.authority_decision],
      ['Assessor', assessment.assessor_email],
      ['Liaison', assessment.liaison_name ? `${assessment.liaison_name} (${assessment.liaison_email || 'N/A'})` : assessment.liaison_email],
      ['Citation', assessment.citation],
      ['Intake Completed', assessment.intake_completed_at],
      ['Research Approved At', assessment.research_approved_at],
    ]);
    heading('Scope Description', 2);
    paragraph(assessment.scope_description);
    heading('Included Components', 2);
    paragraph(assessment.included_components);
    heading('Excluded Components', 2);
    paragraph(assessment.excluded_components);
    if (assessment.authority_notes) { heading('Authority Notes', 2); paragraph(assessment.authority_notes); }
    if (assessment.violation_notes) { heading('Violation Notes', 2); paragraph(assessment.violation_notes); }

    // ── 2. QUANTITATIVE SCORING (full indicator breakdown) ──
    heading('Quantitative Scoring Results', 1);
    const domainMeta = {
      AEA: 'Attention Equity Assessment. Higher indicates more attention equity present in the design.',
      AIS: 'Attention Inequity Score. Higher indicates more inequity.',
      SPI: 'Safeguard Pressure Index. Higher indicates more coercive pressure or engagement extraction.',
    };
    if (scores.length) {
      const summaryRows = scores.map((s) => [
        s.form_type,
        s.total != null ? String(s.total) : 'Not scored',
        s.highest_burden_group || '—',
        s.assessor_email || 'N/A',
        s.saved_at ? new Date(s.saved_at).toLocaleString() : 'N/A',
      ]);
      table(nextCap('Domain Score Summary'), ['Domain', 'Total Score', 'Highest Burden Group', 'Assessor', 'Date Scored'], summaryRows);
    } else {
      paragraph('No domain scores have been recorded for this assessment.', { style: 'italic' });
    }

    scores.forEach((s) => {
      heading(`${s.form_type} Domain — Full Indicator Mapping`, 2);
      if (domainMeta[s.form_type]) paragraph(domainMeta[s.form_type], { style: 'italic', size: 9.5 });
      // Dimension averages (AEA)
      const dimAvg = safeParse(s.dimension_averages);
      if (dimAvg && typeof dimAvg === 'object' && Object.keys(dimAvg).length) {
        table(nextCap(`${s.form_type} dimension averages`), ['Dimension', 'Average'],
          Object.entries(dimAvg).map(([k, v]) => [prettyKey(k), toCell(v)]));
      }
      const indicators = safeParse(s.scores);
      if (indicators && typeof indicators === 'object' && Object.keys(indicators).length) {
        const rows = Object.entries(indicators).map(([k, v]) => [prettyKey(k), toCell(v)]);
        table(nextCap(`${s.form_type} indicator values`), ['Indicator', 'Recorded Value'], rows);
      } else {
        paragraph('No granular indicator data recorded for this domain.', { style: 'italic', size: 9.5 });
      }
    });

    // ── 3. SOCIOLOGICAL IMPACT ASSESSMENT (every record, every flag) ──
    if (siaRecords.length) {
      heading('Sociological Impact Assessment (SIA)', 1);
      siaRecords.forEach((sia, idx) => {
        if (siaRecords.length > 1) heading(`SIA Record ${idx + 1}`, 2);
        keyValueBlock([
          ['Mode', sia.mode === 'A_include' ? 'Mode A — Included' : 'Mode B — Exempt'],
          ['Status', sia.status],
          ['Assessor', sia.assessor_email],
          ['Completed At', sia.completed_at || 'In Progress'],
        ]);
        objectArrayTable(nextCap('AER Exemption Records'), safeParse(sia.aer_entries));
        const aio = safeParse(sia.aio_findings);
        objectArrayTable(nextCap('AIO Age Impact Findings'), Array.isArray(aio) ? aio : (aio?.triggers || []));
        objectArrayTable(nextCap('DDIO Digital Divide Flags'), safeParse(sia.ddio_flags));
        objectArrayTable(nextCap('RSIO Racialized Structural Risk Flags'), safeParse(sia.rsio_flags));
        objectArrayTable(nextCap('HPA Harm Ledger'), safeParse(sia.hpa_entries));
        objectArrayTable(nextCap('TRE Remediation Tiers'), safeParse(sia.tre_fixes));
      });
    }

    // ── 4. ATTENTION SAFEGUARD MODEL ──
    if (asmScores.length) {
      heading('Attention Safeguard Model (ASM) Diagnostics', 1);
      paragraph('ASM score: higher indicates better attention regulation.', { style: 'italic', size: 9.5 });
      objectArrayTable(nextCap('ASM diagnostic scores'), asmScores.map((a) => ({
        platform: a.platform, snapshot_label: a.snapshot_label, asm_score: a.asm_score,
        attention_pressure_index: a.attention_pressure_index, safeguard_activation_frequency: a.safeguard_activation_frequency,
        attention_load_volatility: a.attention_load_volatility, recovery_score: a.recovery_score, cas_cycle: a.cas_cycle,
      })));
    }
    if (asmPressureInputs.length) {
      heading('Platform Pressure Inputs (ASM Source Data)', 2);
      objectArrayTable(nextCap('Social pressure inputs'), asmPressureInputs.map((p) => ({
        platform: p.platform, snapshot_label: p.snapshot_label, website_label: p.website_label,
        content_frequency: p.content_frequency, algorithmic_amplification: p.algorithmic_amplification,
        emotional_salience: p.emotional_salience, engagement_velocity: p.engagement_velocity,
        feedback_intensity: p.feedback_intensity, attention_pressure_index: p.attention_pressure_index,
      })));
    }

    // ── 5. ALGORITHMIC DETECTION (complete — structural signals + SIA scoring + all flags) ──
    if (algReport) {
      heading('Algorithmic Detection Findings', 1);
      keyValueBlock([
        ['Website URL', algReport.website_url],
        ['Pages Crawled', algReport.pages_crawled],
        ['Analyzed At', algReport.analyzed_at],
      ]);
      // Structural signals — every boolean signal with pages affected
      if (algReport.structural_signals && typeof algReport.structural_signals === 'object') {
        const rows = Object.entries(algReport.structural_signals).map(([k, v]) => [
          prettyKey(k.replace(/^has_/, '')),
          v?.detected ? 'Detected' : 'Not Detected',
          v?.pages_affected != null ? String(v.pages_affected) : '—',
        ]);
        table(nextCap('Structural design signals'), ['Signal', 'Result', 'Pages Affected'], rows);
      }
      // SIA scoring block
      if (algReport.sia_scoring) {
        const ss = algReport.sia_scoring;
        keyValueBlock([
          ['Synthetic API Score', ss.synthetic_api_score],
          ['Confirmed Flag Count', ss.confirmed_flag_count],
          ['Algorithm Flags Created', ss.algorithm_flags_created],
        ]);
        objectArrayTable(nextCap('Algorithmic SIA flags'), ss.flags);
      }
      // Detected patterns & recommendations
      objectArrayTable(nextCap('Detected manipulation patterns'), algReport.detected_patterns);
      if (Array.isArray(algReport.recommendations) && algReport.recommendations.length) {
        heading('Algorithmic Detection Recommendations', 2);
        algReport.recommendations.forEach((r, i) => paragraph(`${i + 1}.  ${toCell(r.recommendation || r)}`, { indent: 14 }));
      }
    }

    // ── 6. DETECTED SIGNALS (raw scan log, per domain) ──
    if (signals) {
      heading('Detected Signals (Raw Scan Log)', 1);
      keyValueBlock([
        ['Total Signals', signals.total],
        ['Scanned At', signals.scanned_at],
      ]);
      [['AEA', signals.aea], ['AIS', signals.ais], ['SPI', signals.spi]].forEach(([label, arr]) => {
        if (Array.isArray(arr) && arr.length) {
          objectArrayTable(nextCap(`${label} domain signals`), arr);
        }
      });
    }

    // ── 7. PRELIMINARY SCAN FINDINGS (full) ──
    if (prelim) {
      heading('Preliminary Scan Findings', 1);
      keyValueBlock([
        ['Title', prelim.title],
        ['Generated', prelim.generated_at],
        ['Website URL', prelim.website_url],
        ['Organization', prelim.organization],
        ['Pages Scanned', prelim.pages_scanned],
        ['Source', prelim.source],
      ]);
      if (prelim.executive_summary) { heading('Executive Summary', 2); paragraph(prelim.executive_summary); }
      [['Attention Exposure Signals', prelim.attention_exposure_signals],
       ['Attention Equity Signals', prelim.attention_equity_signals],
       ['Safeguard Signals', prelim.safeguard_signals]].forEach(([label, arr]) => {
        if (Array.isArray(arr) && arr.length) objectArrayTable(nextCap(label), arr);
      });
      if (prelim.next_steps) { heading('Next Steps', 2); paragraph(prelim.next_steps); }
      if (prelim.disclaimer) { heading('Disclaimer', 2); paragraph(prelim.disclaimer, { style: 'italic', size: 9.5 }); }
    }

    // ── 8. EVIDENCE ARTIFACTS ──
    if (evidence.length) {
      heading('Evidence Artifacts', 1);
      objectArrayTable(nextCap('Uploaded evidence'), evidence.map((e) => ({
        file_name: e.file_name, evidence_type: e.evidence_type, cas_domain: e.cas_domain,
        uploaded_by: e.uploaded_by, uploaded_at: e.uploaded_at, assessor_notes: e.assessor_notes,
      })));
    } else {
      heading('Evidence Artifacts', 1);
      paragraph('No evidence artifacts were uploaded for this assessment.', { style: 'italic' });
    }

    // ── REFERENCES ──
    heading('References', 1);
    doc.setFont(BODY, 'normal'); doc.setFontSize(10); doc.setTextColor(20, 20, 20);
    doc.splitTextToSize(CANONICAL_CITATION, contentWidth - 24).forEach((line, idx) => {
      checkPage(14); doc.text(line, margin + (idx === 0 ? 0 : 24), y); y += 14;
    });

    // ── HEADERS & PAGE NUMBERS ──
    const totalPages = doc.internal.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      if (p > 1) {
        doc.setFont(BODY, 'italic'); doc.setFontSize(8); doc.setTextColor(130, 130, 140);
        doc.text(`C.A.S. Research and Technical Report — ${assessment.organization_name}`, margin, margin - 24);
        doc.setDrawColor(210, 210, 220); doc.setLineWidth(0.4);
        doc.line(margin, margin - 18, margin + contentWidth, margin - 18);
      }
      doc.setFont(BODY, 'normal'); doc.setFontSize(8); doc.setTextColor(130, 130, 140);
      doc.text(`Page ${p} of ${totalPages}`, pageWidth / 2, pageHeight - margin / 2, { align: 'center' });
    }

    const pdfBytes = doc.output('arraybuffer');
    const pdfFile = new File([pdfBytes], `C.A.S.-Tech-Report-${assessmentId}.pdf`, { type: 'application/pdf' });
    const uploadResult = await base44.integrations.Core.UploadFile({ file: pdfFile });
    const fileUrl = uploadResult?.file_url || uploadResult?.url;
    if (!fileUrl) return Response.json({ error: 'Failed to upload PDF' }, { status: 500 });
    return Response.json({ fileUrl });
  } catch (error) {
    console.error('Error exporting tech report:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});