import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { jsPDF } from 'npm:jspdf@4.0.0';

// Renders the Full Assessment Report (Documents tab) to PDF.
// No LLM — reads output_documents and renders it exactly as the on-screen panel.

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { assessmentId } = await req.json();
    const assessment = await base44.entities.Assessment.get(assessmentId);

    let docs = null;
    let raw = null;
    if (assessment.output_documents) {
      let meta;
      try { meta = JSON.parse(assessment.output_documents); } catch (_) { meta = null; }
      if (meta?._docs_url) {
        try {
          const r = await fetch(meta._docs_url);
          const full = await r.json();
          docs = full ? { ...full, generated_at: meta.generated_at } : null;
          raw = full?._raw || null;
        } catch (_) { docs = meta; raw = meta?._raw || null; }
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

    // Fallback: if raw scores are missing indicators, fetch live Score records from DB
    if (raw?.scores) {
      const needsFetch = !raw.scores.aea?.indicators && !raw.scores.ais?.indicators && !raw.scores.spi?.indicators;
      if (needsFetch) {
        try {
          const liveScores = await base44.asServiceRole.entities.Score.filter({ assessment_id: assessmentId });
          liveScores.forEach((rec) => {
            const key = rec.form_type?.toLowerCase();
            if (!key || !raw.scores[key]) return;
            if (!raw.scores[key].indicators) {
              try { raw.scores[key].indicators = rec.scores ? JSON.parse(rec.scores) : null; } catch (_) {}
            }
            if (raw.scores[key].total == null && rec.total != null) raw.scores[key].total = rec.total;
          });
        } catch (_) {}
      }
    }

    // ── PDF setup ──
    const doc = new jsPDF({ unit: 'pt', format: 'letter' });
    const pageWidth = doc.internal.pageSize.width;
    const pageHeight = doc.internal.pageSize.height;
    const margin = 54;
    const contentWidth = pageWidth - 2 * margin;
    let y = margin;
    const F = 'helvetica';

    const checkPage = (need = 14) => {
      if (y + need > pageHeight - margin) { doc.addPage(); y = margin; }
    };

    const heading = (text, level = 1) => {
      const sz = level === 1 ? 14 : level === 2 ? 11.5 : 10.5;
      checkPage(sz * 2.6);
      y += level === 1 ? 16 : level === 2 ? 10 : 6;
      doc.setFont(F, 'bold');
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
      doc.setFont(F, style); doc.setFontSize(size); doc.setTextColor(...color);
      const lines = doc.splitTextToSize(String(text), contentWidth - indent);
      const lh = size * 1.5;
      lines.forEach((line) => { checkPage(lh); doc.text(line, margin + indent, y); y += lh; });
      y += gap;
    };

    const labeledBlock = (label, value) => {
      if (value === null || value === undefined || value === '') return;
      doc.setFont(F, 'bold'); doc.setFontSize(9); doc.setTextColor(90, 90, 110);
      checkPage(13); doc.text(String(label).toUpperCase(), margin, y); y += 13;
      para(value, { size: 10, gap: 8 });
    };

    const numberedList = (label, items) => {
      if (!Array.isArray(items) || !items.length) return;
      if (label) { doc.setFont(F, 'bold'); doc.setFontSize(9.5); doc.setTextColor(60, 60, 90); checkPage(13); doc.text(label, margin, y); y += 14; }
      items.forEach((it, i) => para(`${i + 1}.  ${typeof it === 'string' ? it : JSON.stringify(it)}`, { indent: 16, gap: 3 }));
      y += 4;
    };

    // Score pill row — renders 2 or 3 colored boxes side by side with big number + label
    const scoreRow = (pills) => {
      // pills = [{label, value, r, g, b}]
      checkPage(56);
      const boxW = contentWidth / pills.length;
      const boxH = 48;
      pills.forEach((p, i) => {
        const x = margin + i * boxW + 4;
        const w = boxW - 8;
        doc.setFillColor(p.r, p.g, p.b);
        doc.roundedRect(x, y, w, boxH, 4, 4, 'F');
        doc.setFont(F, 'bold'); doc.setFontSize(22); doc.setTextColor(255, 255, 255);
        const val = String(p.value ?? '—');
        const vw = doc.getTextWidth(val);
        doc.text(val, x + w / 2 - vw / 2, y + 28);
        doc.setFont(F, 'bold'); doc.setFontSize(9); doc.setTextColor(230, 230, 255);
        const lw = doc.getTextWidth(p.label);
        doc.text(p.label, x + w / 2 - lw / 2, y + 42);
      });
      y += boxH + 10;
    };

    // Grid of metric boxes (used for SIA counts, ASM metrics)
    const metricGrid = (items, cols = 4) => {
      // items = [{label, value, r, g, b}]
      const rows = Math.ceil(items.length / cols);
      const boxW = contentWidth / cols;
      const boxH = 42;
      for (let row = 0; row < rows; row++) {
        checkPage(boxH + 6);
        for (let col = 0; col < cols; col++) {
          const idx = row * cols + col;
          if (idx >= items.length) break;
          const p = items[idx];
          const x = margin + col * boxW + 3;
          const w = boxW - 6;
          doc.setFillColor(p.r, p.g, p.b);
          doc.roundedRect(x, y, w, boxH, 3, 3, 'F');
          doc.setFont(F, 'bold'); doc.setFontSize(18); doc.setTextColor(255, 255, 255);
          const val = String(p.value ?? '—');
          const vw = doc.getTextWidth(val);
          doc.text(val, x + w / 2 - vw / 2, y + 22);
          doc.setFont(F, 'normal'); doc.setFontSize(8); doc.setTextColor(220, 220, 255);
          const lw = doc.getTextWidth(p.label);
          doc.text(p.label, x + w / 2 - lw / 2, y + 36);
        }
        y += boxH + 6;
      }
      y += 4;
    };

    // Colored info box (like the signal/harm cards on screen)
    const colorBox = (text, r, g, b) => {
      if (!text) return;
      doc.setFontSize(9.5);
      const lines = doc.splitTextToSize(String(text), contentWidth - 20);
      const bh = lines.length * 13 + 14;
      checkPage(bh + 4);
      doc.setFillColor(r, g, b);
      doc.roundedRect(margin, y, contentWidth, bh, 3, 3, 'F');
      doc.setFont(F, 'normal'); doc.setTextColor(30, 30, 30);
      lines.forEach((l, i) => doc.text(l, margin + 10, y + 12 + i * 13));
      y += bh + 5;
    };

    const harmCard = (id, lbl, hpa, r, g, b) => {
      const parts = [];
      if (id || lbl) parts.push(`[${id || ''}] ${lbl || ''}`);
      if (hpa?.design_feature) parts.push(`Design Feature: ${hpa.design_feature}`);
      if (hpa?.structural_vulnerability) parts.push(`Structural Vulnerability: ${hpa.structural_vulnerability}`);
      if (hpa?.likely_harm_outcome) parts.push(`Likely Harm: ${hpa.likely_harm_outcome}`);
      const allText = parts.join('\n');
      colorBox(allText, r, g, b);
    };

    // ── COVER ──
    y = margin + 50;
    doc.setFont(F, 'bold'); doc.setFontSize(22); doc.setTextColor(30, 41, 80);
    doc.text('Full Assessment Report', margin, y); y += 30;
    doc.setFont(F, 'italic'); doc.setFontSize(12); doc.setTextColor(90, 90, 110);
    doc.text('Cognitive Attentional Standards Research Platform', margin, y); y += 28;
    doc.setDrawColor(180, 180, 200); doc.setLineWidth(0.7); doc.line(margin, y, margin + contentWidth, y); y += 18;

    doc.setFont(F, 'bold'); doc.setFontSize(11); doc.setTextColor(120, 80, 20);
    doc.text('CAS Assessment Report', margin, y); y += 20;
    const metaPairs = [
      ['Author', assessment.researcher_full_name || assessment.organization_name],
      ...(assessment.researcher_orcid ? [['ORCID iD', assessment.researcher_orcid]] : []),
      ['School', assessment.researcher_school || '—'],
      ['System', 'Cognitive Attentional Standards Platform'],
      ['Framework Originator', 'Delante Clark'],
      ['Subject', assessment.system_product_name],
      ['Mode', 'Research Mode (Non-Certifying)'],
      ['Generated', docs.generated_at ? new Date(docs.generated_at).toLocaleString() : new Date().toLocaleString()],
    ];
    metaPairs.forEach(([k, v]) => {
      doc.setFont(F, 'bold'); doc.setFontSize(9.5); doc.setTextColor(60, 60, 80);
      doc.text(`${k}:`, margin, y);
      doc.setFont(F, 'normal'); doc.setTextColor(25, 25, 25);
      const vLines = doc.splitTextToSize(String(v ?? '—'), contentWidth - 160);
      vLines.forEach((l, i) => doc.text(l, margin + 160, y + i * 13));
      y += Math.max(15, vLines.length * 13);
    });

    // ── 1. PRELIMINARY ──
    doc.addPage(); y = margin;
    heading('Preliminary Assessment Report', 1);
    const prelim = raw?.preliminary_report;
    if (prelim) {
      // header info box
      colorBox(`Generated: ${prelim.generated_at ? new Date(prelim.generated_at).toLocaleString() : 'N/A'} · ${prelim.pages_scanned ?? 'N/A'} pages scanned${prelim.title ? '\n' + prelim.title : ''}`, 235, 240, 255);
      labeledBlock('Executive Summary', prelim.executive_summary);
      labeledBlock('Generated Findings', compliance.preliminary_findings);

      const signalGroup = (lbl, arr, r, g, b, prefix) => {
        if (!Array.isArray(arr) || !arr.length) return;
        heading(lbl, 3);
        arr.forEach((s) => colorBox(`${prefix}: ${s.signal}${s.description ? ' — ' + s.description : ''}`, r, g, b));
      };
      signalGroup('AEA Signals', prelim.attention_exposure_signals, 255, 251, 235, 'AEA'); // amber-50
      signalGroup('AIS Signals', prelim.attention_equity_signals, 245, 243, 255, 'AIS');   // violet-50
      signalGroup('SPI Signals', prelim.safeguard_signals, 236, 253, 245, 'SPI');          // emerald-50
      labeledBlock('Next Steps', prelim.next_steps);
    } else {
      para('No preliminary report recorded for this assessment.', { style: 'italic' });
    }

    // ── 2. SCORING ──
    heading('Assessment Scoring (AEA / AIS / SPI)', 1);
    const sc = raw?.scores;
    if (sc && (sc.aea || sc.ais || sc.spi)) {
      // Big score pills exactly like the screen
      // Colors match on-screen: AEA=amber, AIS=violet, SPI=emerald
      scoreRow([
        { label: 'AEA', value: sc.aea?.total, r: 180, g: 83, b: 9 },    // amber-700
        { label: 'AIS', value: sc.ais?.total, r: 109, g: 40, b: 217 },  // violet-700
        { label: 'SPI', value: sc.spi?.total, r: 4, g: 120, b: 87 },    // emerald-700
      ]);

      // Assessor meta lines
      doc.setFont(F, 'normal'); doc.setFontSize(9); doc.setTextColor(110, 110, 120);
      if (sc.aea) { checkPage(13); doc.text(`AEA Assessor: ${sc.aea.assessor_email || 'N/A'} · ${sc.aea.saved_at ? new Date(sc.aea.saved_at).toLocaleDateString() : 'N/A'}`, margin, y); y += 13; }
      if (sc.ais) { checkPage(13); const hbg = sc.ais.highest_burden_group ? ` · Highest Burden Group: ${sc.ais.highest_burden_group}` : ''; doc.text(`AIS Assessor: ${sc.ais.assessor_email || 'N/A'} · ${sc.ais.saved_at ? new Date(sc.ais.saved_at).toLocaleDateString() : 'N/A'}${hbg}`, margin, y); y += 13; }
      if (sc.spi) { checkPage(13); doc.text(`SPI Assessor: ${sc.spi.assessor_email || 'N/A'} · ${sc.spi.saved_at ? new Date(sc.spi.saved_at).toLocaleDateString() : 'N/A'}`, margin, y); y += 13; }
      y += 8;

      // Per-domain indicator details with progress bars — mirrors ScoringBreakdown component
      const DOMAIN_META = {
        AEA: {
          title: 'Attention Extraction Assessment',
          indicators: {
            NotificationPressure: { label: 'Notification Pressure', desc: 'Volume and urgency of push notifications designed to pull users back.' },
            InfiniteScroll: { label: 'Infinite Scroll', desc: 'Bottomless feed mechanics that remove natural stopping cues.' },
            VariableRewards: { label: 'Variable Rewards', desc: 'Unpredictable reward intervals that create compulsive checking.' },
            EngagementLoops: { label: 'Engagement Loops', desc: 'Designed feedback loops that cycle users back into interactions.' },
          },
        },
        AIS: {
          title: 'Algorithmic Influence Scoring',
          indicators: {
            PersonalizationDepth: { label: 'Personalization Depth', desc: 'How deeply content is tailored to the individual.' },
            AlgorithmOpacity: { label: 'Algorithm Opacity', desc: 'How hidden the ranking logic is from the user.' },
            RecommendationStrength: { label: 'Recommendation Strength', desc: 'Force with which content is pushed at the user.' },
            BehavioralPrediction: { label: 'Behavioral Prediction', desc: 'Extent the system predicts and pre-empts user behavior.' },
          },
        },
        SPI: {
          title: 'Social Pressure Indicators',
          indicators: {
            SocialValidation: { label: 'Social Validation', desc: 'Reliance on likes, follows, and approval signals.' },
            ScarcityMechanics: { label: 'Scarcity Mechanics', desc: 'Artificial limits and expiring content driving urgency.' },
            FOMO: { label: 'FOMO', desc: 'Fear-of-missing-out cues that compel constant return.' },
            PeerInfluence: { label: 'Peer Influence', desc: 'Pressure created by visible peer activity and comparison.' },
          },
        },
      };

      const levelLabel = (v) => {
        if (v >= 100) return 'Severe';
        if (v >= 80) return 'High';
        if (v >= 60) return 'Moderate';
        if (v >= 40) return 'Low';
        if (v >= 20) return 'Minimal';
        return 'None';
      };

      const domainClass = (s) => {
        if (s < 20) return { label: 'Minimal', band: '0–19' };
        if (s < 40) return { label: 'Low', band: '20–39' };
        if (s < 60) return { label: 'Moderate', band: '40–59' };
        if (s < 80) return { label: 'Elevated', band: '60–79' };
        if (s < 90) return { label: 'Severe', band: '80–89' };
        return { label: 'Critical', band: '90–100' };
      };

      const whyText = (total, cls) => {
        const base = `A domain score of ${Number(total).toFixed(2)} falls in the ${cls.band} band, classified as "${cls.label}". `;
        if (total >= 80) return base + 'This indicates severe-to-critical attention risk driven by the high-intensity indicators above.';
        if (total >= 60) return base + 'This indicates elevated attention risk; one or more indicators are rated High or above.';
        if (total >= 40) return base + 'This indicates moderate attention risk from a mix of mid-range indicators.';
        if (total >= 20) return base + 'This indicates low attention risk; indicators are mostly minimal with limited extraction pressure.';
        return base + 'This indicates minimal attention risk; indicators show little to no extraction pressure.';
      };

      // Draw a progress bar inline in the PDF
      const drawBar = (value, barR, barG, barB) => {
        checkPage(12);
        const barY = y - 2;
        const barH = 7;
        const barW = contentWidth - 24;
        // background
        doc.setFillColor(220, 220, 230);
        doc.roundedRect(margin + 12, barY, barW, barH, 2, 2, 'F');
        // filled portion
        const filled = Math.max(0, Math.min(100, value)) / 100 * barW;
        if (filled > 0) {
          doc.setFillColor(barR, barG, barB);
          doc.roundedRect(margin + 12, barY, filled, barH, 2, 2, 'F');
        }
        y += barH + 4;
      };

      const domainBlock = (formType, o, barR, barG, barB) => {
        if (!o) return;
        const meta = DOMAIN_META[formType];
        const total = o.total ?? 0;
        const cls = domainClass(total);

        heading(`${formType} — ${meta.title}`, 2);

        // Header row: score + classification
        checkPage(18);
        doc.setFont(F, 'bold'); doc.setFontSize(12); doc.setTextColor(barR, barG, barB);
        doc.text(`${Number(total).toFixed(2)} / 100`, margin, y);
        doc.setFont(F, 'normal'); doc.setFontSize(10); doc.setTextColor(80, 80, 100);
        doc.text(`· ${cls.label} (${cls.band})`, margin + 70, y);
        y += 16;

        if (o.indicators && typeof o.indicators === 'object') {
          doc.setFont(F, 'bold'); doc.setFontSize(8.5); doc.setTextColor(100, 100, 120);
          checkPage(12); doc.text('INDICATOR CONTRIBUTIONS', margin, y); y += 12;

          const keys = Object.keys(meta.indicators);
          keys.forEach((k) => {
            const v = Number.isFinite(Number(o.indicators[k])) ? Number(o.indicators[k]) : 0;
            const indMeta = meta.indicators[k];
            checkPage(44);
            // Label + value
            doc.setFont(F, 'bold'); doc.setFontSize(9.5); doc.setTextColor(40, 40, 40);
            doc.text(indMeta.label, margin + 12, y);
            doc.setFont(F, 'normal'); doc.setFontSize(9); doc.setTextColor(100, 100, 100);
            doc.text(`${v}  (${levelLabel(v)})`, margin + contentWidth - doc.getTextWidth(`${v}  (${levelLabel(v)})`), y);
            y += 13;
            // Progress bar
            drawBar(v, barR, barG, barB);
            // Description
            doc.setFont(F, 'normal'); doc.setFontSize(8.5); doc.setTextColor(120, 120, 130);
            const dLines = doc.splitTextToSize(indMeta.desc, contentWidth - 24);
            dLines.forEach((l) => { checkPage(11); doc.text(l, margin + 12, y); y += 11; });
            y += 4;
          });
        } else {
          para('Indicator-level detail not stored for this score. Re-save the form to capture the breakdown.', { style: 'italic', size: 9 });
        }

        // "Why this score" explanation box
        checkPage(40);
        const why = whyText(total, cls);
        const whyLines = doc.splitTextToSize(why, contentWidth - 20);
        const whyH = whyLines.length * 12 + 14;
        doc.setFillColor(235, 240, 255);
        doc.roundedRect(margin, y, contentWidth, whyH, 3, 3, 'F');
        doc.setFont(F, 'bold'); doc.setFontSize(8.5); doc.setTextColor(60, 80, 180);
        doc.text('WHY THIS SCORE', margin + 10, y + 11);
        doc.setFont(F, 'normal'); doc.setFontSize(9); doc.setTextColor(30, 40, 100);
        whyLines.forEach((l, i) => doc.text(l, margin + 10, y + 11 + (i + 1) * 12));
        y += whyH + 8;
      };

      domainBlock('AEA', sc.aea, 180, 83, 9);    // amber-700
      domainBlock('AIS', sc.ais, 109, 40, 217);  // violet-700
      domainBlock('SPI', sc.spi, 4, 120, 87);    // emerald-700

      labeledBlock('Scores Summary', compliance.scores_summary);
    } else {
      para('No scores recorded for this assessment.', { style: 'italic' });
    }

    // ── 3. SIA ──
    heading('Sociological Impact Assessment (SIA) Report', 1);
    const sia = raw?.sia;
    if (sia) {
      // Mode + status badges
      colorBox(`${sia.mode === 'A_include' ? 'Mode A — Included' : 'Mode B — Exempted'}   |   ${sia.status === 'complete' ? 'Complete' : 'In Progress'}${sia.completed_at ? '   |   Finalized: ' + new Date(sia.completed_at).toLocaleDateString() : ''}`, 230, 235, 255);

      // SIA counts grid (mirrors the 4-box grid on screen)
      metricGrid([
        { label: 'AIO Triggers', value: sia.aio_triggers?.length ?? 0, r: 109, g: 40, b: 217 },  // violet-700
        { label: 'DDIO Flags', value: sia.ddio_flags?.length ?? 0, r: 194, g: 65, b: 12 },       // orange-700
        { label: 'RSIO Flags', value: sia.rsio_flags?.length ?? 0, r: 190, g: 18, b: 60 },       // rose-700
        { label: 'TRE Fixes', value: sia.tre_fixes?.length ?? 0, r: 15, g: 118, b: 110 },        // teal-700
      ], 4);

      if (Array.isArray(sia.aio_triggers) && sia.aio_triggers.length) {
        heading(`AIO — Age Impact Triggers${sia.aio_primary_cohort ? ' (Primary Cohort: ' + sia.aio_primary_cohort + ')' : ''}`, 2);
        sia.aio_triggers.forEach((t) => harmCard(t.id, t.label, t.hpa_override || t.hpa, 245, 243, 255)); // violet-50
      }
      if (Array.isArray(sia.ddio_flags) && sia.ddio_flags.length) {
        heading('DDIO — Digital Divide Flags', 2);
        sia.ddio_flags.forEach((f) => harmCard(f.id, f.label, f.hpa_override || f.hpa, 255, 247, 237)); // orange-50
      }
      if (Array.isArray(sia.rsio_flags) && sia.rsio_flags.length) {
        heading('RSIO — Racialized Structural Risk', 2);
        sia.rsio_flags.forEach((f) => harmCard(f.id, f.label, f.hpa_override || f.hpa, 255, 241, 242)); // rose-50
      }
      if (Array.isArray(sia.hpa_entries) && sia.hpa_entries.length) {
        heading('HPA — Harm Ledger', 2);
        sia.hpa_entries.forEach((h) => harmCard(h.id, h.label, h, 238, 242, 255)); // indigo-50
      }
      if (Array.isArray(sia.tre_fixes) && sia.tre_fixes.length) {
        heading('TRE — Required Institutional Fixes', 2);
        sia.tre_fixes.forEach((fix) => {
          const parts = [fix.finding_id];
          if (fix.l1) parts.push(`L1 (Design): ${fix.l1}`);
          if (fix.l2) parts.push(`L2 (Structural): ${fix.l2}`);
          if (fix.l3) parts.push(`L3 (Governance): ${fix.l3}`);
          colorBox(parts.join('\n'), 240, 253, 250); // teal-50
        });
      }
      labeledBlock('SIA Narrative', compliance.sia_section);
    } else {
      para('No SIA conducted for this assessment.', { style: 'italic' });
    }

    // ── 4. ASM ──
    heading('ASM Scorer Results', 1);
    // ASM color helpers for runs
    const asmRunColor = (score) => {
      if (score <= 30) return [22, 163, 74];   // green
      if (score <= 70) return [234, 88, 12];   // orange
      return [220, 38, 38];                     // red
    };
    const asmRunLabel = (score) => score <= 30 ? 'Safe' : score <= 70 ? 'Moderate' : 'Warning';

    if (Array.isArray(raw?.asm_runs) && raw.asm_runs.length) {
      raw.asm_runs.forEach((run) => {
        const s = run.final_asm_score != null ? Number(run.final_asm_score) : null;
        const [cr, cg, cb] = s != null ? asmRunColor(s) : [109, 40, 217];
        // Tint background (lighten) by mixing with white
        const bg = [Math.min(255, cr + 200), Math.min(255, cg + 200), Math.min(255, cb + 200)];
        colorBox([
          run.run_identifier,
          `${run.target_identifier} · ${run.target_type} · Category ${run.target_category}`,
          s != null ? `Final ASM Score: ${s}/100 — ${asmRunLabel(s)}` : '',
          run.asm_determination || '',
          `Status: ${run.status} · Report: ${run.report_status}`,
          run.scorer_annotations ? `Scorer Annotations: ${run.scorer_annotations}` : '',
          run.started_at ? `Started: ${new Date(run.started_at).toLocaleString()}${run.terminated_at ? ' · Terminated: ' + new Date(run.terminated_at).toLocaleString() : ''}` : '',
        ].filter(Boolean).join('\n'), bg[0], bg[1], bg[2]);
      });
      labeledBlock('ASM Narrative', compliance.asm_section);
    } else if (Array.isArray(raw?.asm_scores) && raw.asm_scores.length) {
      // ASM score color: ≤30 = green (safe), ≤70 = orange (moderate), >70 = red (failing)
      const asmColor = (score) => {
        if (score <= 30) return [22, 163, 74];   // emerald-600 / green
        if (score <= 70) return [234, 88, 12];   // orange-600
        return [220, 38, 38];                     // red-600
      };
      const asmLabel = (score) => score <= 30 ? 'Safe' : score <= 70 ? 'Moderate' : 'Warning';

      raw.asm_scores.forEach((a) => {
        heading(a.snapshot_label || a.platform, 2);
        const s = a.asm_score != null ? Number(a.asm_score) : null;
        const [cr, cg, cb] = s != null ? asmColor(s) : [100, 60, 160];
        // ASM score pill — color reflects harm level
        scoreRow([{ label: `ASM Score — ${s != null ? asmLabel(s) : '—'} (higher = more harmful)`, value: s != null ? s.toFixed(2) : '—', r: cr, g: cg, b: cb }]);
        // 4 metric boxes
        metricGrid([
          { label: 'Attention Pressure', value: a.attention_pressure_index != null ? Number(a.attention_pressure_index).toFixed(2) : '—', r: cr, g: cg, b: cb },
          { label: 'Safeguard Activation', value: a.safeguard_activation_frequency != null ? Number(a.safeguard_activation_frequency).toFixed(2) : '—', r: cr, g: cg, b: cb },
          { label: 'Load Volatility', value: a.attention_load_volatility != null ? Number(a.attention_load_volatility).toFixed(2) : '—', r: cr, g: cg, b: cb },
          { label: 'Recovery', value: a.recovery_score != null ? Number(a.recovery_score).toFixed(2) : '—', r: cr, g: cg, b: cb },
        ], 4);
      });
      labeledBlock('ASM Narrative', compliance.asm_section);
    } else {
      para('No ASM Scorer runs linked to this assessment target.', { style: 'italic' });
    }

    // ── 5. COMPLIANCE REPORT ──
    heading('C.A.S. Compliance Report', 1);
    labeledBlock('Summary', compliance.summary);
    labeledBlock('Scope Limits', compliance.scope_limits);
    labeledBlock('Findings', compliance.findings);
    if (compliance.sia_section) {
      heading('SIA Narrative', 2);
      colorBox(compliance.sia_section, 235, 240, 255);
    }
    if (compliance.asm_section) {
      heading('ASM Narrative', 2);
      colorBox(compliance.asm_section, 245, 235, 255);
    }
    labeledBlock('Validity', compliance.validity);
    if (compliance.ethics_disclaimer) colorBox(compliance.ethics_disclaimer, 255, 248, 220);

    // ── 6. IMPROVEMENT ROADMAP ──
    heading('C.A.S. Improvement Roadmap', 1);
    labeledBlock('Overview', roadmap.overview);
    numberedList('AEA — Attention Exposure', roadmap.aea_recommendations);
    numberedList('AIS — Attention Inequity', roadmap.ais_recommendations);
    numberedList('SPI — Safeguard & Protection', roadmap.spi_recommendations);
    numberedList('SIA — Sociological Impact', roadmap.sia_recommendations);
    numberedList('ASM — Attention Safeguard Model', roadmap.asm_recommendations);
    labeledBlock('Validity', roadmap.validity);
    if (roadmap.ethics_disclaimer) colorBox(roadmap.ethics_disclaimer, 255, 248, 220);

    // ── PAGE NUMBERS & RUNNING HEADERS ──
    const totalPages = doc.internal.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      if (p > 1) {
        doc.setFont(F, 'italic'); doc.setFontSize(8); doc.setTextColor(130, 130, 140);
        doc.text(`Full Assessment Report — ${assessment.organization_name}`, margin, margin - 24);
        doc.setDrawColor(210, 210, 220); doc.setLineWidth(0.4);
        doc.line(margin, margin - 18, margin + contentWidth, margin - 18);
      }
      doc.setFont(F, 'normal'); doc.setFontSize(8); doc.setTextColor(130, 130, 140);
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