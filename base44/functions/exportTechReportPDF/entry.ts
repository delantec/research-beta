import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { jsPDF } from 'npm:jspdf@4.0.0';

const CANONICAL_CITATION = 'Clark, D. (2026). Cognitive Attentional Standards Platform (C.A.S.): Research Platform (C.A.S.edu). Institute for Digital Equity and Attention Science (I.D.E.A.S.).';

const safeParse = (v) => { try { return v ? JSON.parse(v) : null; } catch { return null; } };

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
    try { asmScores = await base44.entities.ASMScore.filter({ assessment_id: assessmentId }, '-created_date', 50); } catch (_) {}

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
      checkPage(sz * 2.2);
      y += level === 1 ? 12 : 8;
      doc.setFont(BODY, 'bold');
      doc.setFontSize(sz);
      doc.setTextColor(30, 41, 80);
      doc.text(String(text), margin, y);
      y += 6;
      if (level === 1) {
        doc.setDrawColor(99, 102, 241);
        doc.setLineWidth(1.2);
        doc.line(margin, y, margin + contentWidth, y);
      }
      y += sz * 0.9;
      doc.setTextColor(20, 20, 20);
    };

    const paragraph = (text, opts = {}) => {
      if (text === null || text === undefined || text === '') return;
      const { size = 10, style = 'normal', indent = 0, color = [40, 40, 40] } = opts;
      doc.setFont(BODY, style);
      doc.setFontSize(size);
      doc.setTextColor(...color);
      const lines = doc.splitTextToSize(String(text), contentWidth - indent);
      const lh = size * 1.45;
      lines.forEach((line) => { checkPage(lh); doc.text(line, margin + indent, y); y += lh; });
      y += 3;
    };

    // Label/value pairs rendered as a clean two-column block (no truncation: value wraps under).
    const keyValueBlock = (pairs) => {
      const labelW = Math.min(
        200,
        Math.max(...pairs.map(([k]) => {
          doc.setFont(BODY, 'bold'); doc.setFontSize(9.5);
          return doc.getTextWidth(String(k) + ':');
        }), 80) + 12
      );
      pairs.forEach(([k, v]) => {
        doc.setFont(BODY, 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(60, 60, 80);
        const valW = contentWidth - labelW;
        const valLines = doc.splitTextToSize(String(v ?? 'N/A'), valW);
        const rowH = Math.max(14, valLines.length * 13);
        checkPage(rowH);
        doc.text(String(k) + ':', margin, y + 10);
        doc.setFont(BODY, 'normal');
        doc.setTextColor(25, 25, 25);
        let vy = y + 10;
        valLines.forEach((l) => { doc.text(l, margin + labelW, vy); vy += 13; });
        y += rowH;
      });
      y += 6;
    };

    // APA-style table with DYNAMIC column widths so labels are never cut off.
    // Each column gets width proportional to its widest content, capped to fit the page;
    // any cell longer than its column wraps onto multiple lines (row grows taller).
    const table = (caption, columns, rows) => {
      if (!columns?.length) return;
      doc.setFontSize(9);
      // 1. Measure natural width of each column (header + every cell)
      const natural = columns.map((col, i) => {
        doc.setFont(BODY, 'bold');
        let w = doc.getTextWidth(String(col));
        doc.setFont(BODY, 'normal');
        rows.forEach((r) => { w = Math.max(w, doc.getTextWidth(String(r[i] ?? ''))); });
        return w + 14; // padding
      });
      const totalNatural = natural.reduce((a, b) => a + b, 0);
      // 2. Scale to fit content width (only shrink if too wide; never force tiny columns blindly)
      let colW;
      if (totalNatural <= contentWidth) {
        // distribute leftover space proportionally so the table fills the width neatly
        const extra = (contentWidth - totalNatural) / columns.length;
        colW = natural.map((w) => w + extra);
      } else {
        const scale = contentWidth / totalNatural;
        colW = natural.map((w) => Math.max(w * scale, 38));
        // re-normalize in case the floor pushed us over
        const sum = colW.reduce((a, b) => a + b, 0);
        if (sum > contentWidth) { const s = contentWidth / sum; colW = colW.map((w) => w * s); }
      }
      const cellPad = 5;

      if (caption) {
        checkPage(16);
        doc.setFont(BODY, 'italic');
        doc.setFontSize(9.5);
        doc.setTextColor(60, 60, 60);
        doc.splitTextToSize(caption, contentWidth).forEach((l) => { checkPage(13); doc.text(l, margin, y); y += 13; });
        y += 3;
      }

      const renderHeader = () => {
        // top rule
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
    keyValueBlock([
      ['Subject Organization', assessment.organization_name],
      ['System / Product', `${assessment.system_product_name} (${assessment.system_type})`],
      ['Primary URL', assessment.primary_url],
      ['Assessment Type', assessment.assessment_type || 'Research'],
      ['Researcher', assessment.researcher_full_name || 'C.A.S. Research Team'],
      ['Institution', assessment.researcher_school || 'Institute for Digital Equity and Attention Science'],
      ['Report Date', new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })],
      ['Document ID', assessmentId],
      ['Status', String(assessment.status || '').replace(/_/g, ' ')],
    ]);

    // ── 1. SCOPE ──
    doc.addPage(); y = margin;
    heading('Assessment Scope and Parameters', 1);
    keyValueBlock([
      ['Scope Description', assessment.scope_description],
      ['Included Components', assessment.included_components],
      ['Excluded Components', assessment.excluded_components],
      ['Institutional Liaison', assessment.liaison_name ? `${assessment.liaison_name} (${assessment.liaison_email || 'N/A'})` : 'N/A'],
      ['Assessor', assessment.assessor_email || 'N/A'],
      ['Evidence Artifacts on File', String(evidence.length)],
    ]);

    // ── 2. QUANTITATIVE SCORING (per-domain full indicator tables) ──
    heading('Quantitative Scoring Results', 1);
    const domainMeta = {
      AEA: 'Attention Equity Assessment (higher indicates more attention equity present).',
      AIS: 'Attention Inequity Score (higher indicates more inequity).',
      SPI: 'Safeguard Pressure Index (higher indicates more coercive pressure).',
    };
    const summaryRows = scores.map((s) => [
      s.form_type,
      s.total !== undefined && s.total !== null ? String(s.total) : 'Not scored',
      s.highest_burden_group || '—',
      s.assessor_email || 'N/A',
      s.saved_at ? new Date(s.saved_at).toLocaleDateString() : 'N/A',
    ]);
    if (summaryRows.length) {
      table('Table 1. Domain Score Summary.', ['Domain', 'Total Score', 'Highest Burden Group', 'Assessor', 'Date Scored'], summaryRows);
    } else {
      paragraph('No domain scores have been recorded for this assessment.', { style: 'italic' });
    }

    // Per-domain full indicator breakdown — every raw input field, no truncation.
    let tableNum = 2;
    scores.forEach((s) => {
      const indicators = safeParse(s.scores);
      heading(`${s.form_type} Domain — Full Indicator Mapping`, 2);
      if (domainMeta[s.form_type]) paragraph(domainMeta[s.form_type], { style: 'italic', size: 9.5 });
      if (indicators && typeof indicators === 'object' && Object.keys(indicators).length) {
        const rows = Object.entries(indicators).map(([k, v]) => [
          String(k),
          typeof v === 'object' ? JSON.stringify(v) : String(v),
        ]);
        table(`Table ${tableNum}. ${s.form_type} indicator values.`, ['Indicator', 'Recorded Value'], rows);
        tableNum += 1;
      } else {
        paragraph('No granular indicator data recorded for this domain.', { style: 'italic', size: 9.5 });
      }
    });

    // ── 3. SOCIOLOGICAL IMPACT ASSESSMENT ──
    if (siaRecords.length) {
      heading('Sociological Impact Assessment (SIA)', 1);
      siaRecords.forEach((sia) => {
        keyValueBlock([
          ['Mode', sia.mode === 'A_include' ? 'Mode A — Included' : 'Mode B — Exempt'],
          ['Status', sia.status],
          ['Completed At', sia.completed_at || 'In Progress'],
        ]);
        const renderFindings = (label, arr, num) => {
          const parsed = Array.isArray(arr) ? arr : (arr?.triggers || []);
          if (!parsed?.length) return num;
          const rows = parsed.map((f) => [
            f.id || f.finding_id || '—',
            f.label || '—',
            f.hpa?.design_feature || f.design_feature || '—',
            f.hpa?.structural_vulnerability || f.structural_vulnerability || '—',
            f.hpa?.likely_harm_outcome || f.likely_harm_outcome || '—',
          ]);
          table(`Table ${num}. ${label}.`, ['ID', 'Label', 'Design Feature', 'Structural Vulnerability', 'Likely Harm Outcome'], rows);
          return num + 1;
        };
        tableNum = renderFindings('AIO Age Impact Findings', safeParse(sia.aio_findings), tableNum);
        tableNum = renderFindings('DDIO Digital Divide Flags', safeParse(sia.ddio_flags), tableNum);
        tableNum = renderFindings('RSIO Racialized Structural Risk Flags', safeParse(sia.rsio_flags), tableNum);
        tableNum = renderFindings('HPA Harm Ledger', safeParse(sia.hpa_entries), tableNum);

        const tre = safeParse(sia.tre_fixes);
        if (Array.isArray(tre) && tre.length) {
          const rows = tre.map((f) => [f.finding_id || '—', f.l1 || '—', f.l2 || '—', f.l3 || '—']);
          table(`Table ${tableNum}. TRE Remediation Tiers.`, ['Finding ID', 'L1 Remediation', 'L2 Remediation', 'L3 Remediation'], rows);
          tableNum += 1;
        }
      });
    }

    // ── 4. ATTENTION SAFEGUARD MODEL ──
    if (asmScores.length) {
      heading('Attention Safeguard Model (ASM) Diagnostics', 1);
      const rows = asmScores.map((a) => [
        a.platform || a.snapshot_label || '—',
        a.asm_score != null ? String(a.asm_score) : '—',
        a.attention_pressure_index != null ? String(a.attention_pressure_index) : '—',
        a.safeguard_activation_frequency != null ? String(a.safeguard_activation_frequency) : '—',
        a.attention_load_volatility != null ? String(a.attention_load_volatility) : '—',
        a.recovery_score != null ? String(a.recovery_score) : '—',
      ]);
      table(`Table ${tableNum}. ASM diagnostic measures (ASM score: higher indicates better attention regulation).`,
        ['Platform', 'ASM Score', 'Attention Pressure Index', 'Safeguard Activation', 'Load Volatility', 'Recovery Score'], rows);
      tableNum += 1;
    }

    // ── 5. DETECTED SIGNALS ──
    if (signals) {
      heading('Detected Signals (Raw Scan Log)', 1);
      const sigArr = Array.isArray(signals) ? signals : (signals.signals || Object.entries(signals).map(([k, v]) => ({ signal: k, detail: typeof v === 'object' ? JSON.stringify(v) : String(v) })));
      if (Array.isArray(sigArr) && sigArr.length) {
        const rows = sigArr.map((s) => [
          s.signal || s.name || s.label || '—',
          s.severity || s.domain || s.category || '—',
          s.detail || s.description || (typeof s === 'string' ? s : JSON.stringify(s)),
        ]);
        table(`Table ${tableNum}. Detected raw signals.`, ['Signal', 'Domain / Severity', 'Detail'], rows);
        tableNum += 1;
      }
    }

    // ── 6. ALGORITHMIC DETECTION ──
    if (algReport) {
      heading('Algorithmic Detection Findings', 1);
      const flags = algReport.flags || algReport.findings || [];
      if (Array.isArray(flags) && flags.length) {
        const rows = flags.map((f) => [
          f.flag_type || f.type || '—',
          f.risk_tier || f.tier || '—',
          f.risk_score != null ? String(f.risk_score) : '—',
          f.confidence != null ? String(f.confidence) : '—',
          (Array.isArray(f.reason_codes) ? f.reason_codes.join(', ') : (f.reason || f.detail || '—')),
        ]);
        table(`Table ${tableNum}. Algorithmic detection flags.`, ['Flag Type', 'Risk Tier', 'Risk Score', 'Confidence', 'Reason Codes'], rows);
        tableNum += 1;
      } else if (algReport.summary) {
        paragraph(algReport.summary);
      }
    }

    // ── 7. PRELIMINARY FINDINGS ──
    if (prelim) {
      heading('Preliminary Scan Findings', 1);
      keyValueBlock([
        ['Generated', prelim.generated_at || 'N/A'],
        ['Pages Scanned', prelim.pages_scanned != null ? String(prelim.pages_scanned) : 'N/A'],
      ]);
      if (prelim.executive_summary) paragraph(prelim.executive_summary);
      const sigGroups = [
        ['Attention Exposure Signals', prelim.attention_exposure_signals],
        ['Attention Equity Signals', prelim.attention_equity_signals],
        ['Safeguard Signals', prelim.safeguard_signals],
      ];
      sigGroups.forEach(([label, arr]) => {
        if (Array.isArray(arr) && arr.length) {
          const rows = arr.map((s) => [s.signal || '—', s.detail || s.description || '—']);
          table(`${label}.`, ['Signal', 'Detail'], rows);
        }
      });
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