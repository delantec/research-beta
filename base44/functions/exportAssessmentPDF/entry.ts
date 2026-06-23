import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { jsPDF } from 'npm:jspdf@4.0.0';

// Mirror of lib/casASM.js calculateAPI — keeps PDF ASM report in sync with the on-page ASM tab
function calculateAPIFromRecord(p) {
  const cf = (p.content_frequency || 0) / 100;
  const aa = (p.algorithmic_amplification || 0) / 10;
  const es = (p.emotional_salience || 0) / 10;
  const ev = (p.engagement_velocity || 0) / 10;
  const fi = (p.feedback_intensity || 0) / 10;
  const basePressure = cf * Math.pow(aa, 1.4) * (1 + es);
  const feedbackLoop = ev * fi * (1 + cf);
  const raw = (basePressure * 0.6 + feedbackLoop * 0.4) * 100;
  return Math.min(100, Math.round(raw * 10) / 10);
}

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

    // Fetch audit logs for this assessment to build contributor list
    let auditLogs = [];
    try {
      auditLogs = await base44.asServiceRole.entities.AuditLog.filter({ entity_id: assessmentId }, '-timestamp', 200);
    } catch (_) { /* skip */ }

    // Build contributor map: email → { platform_id, actor_role, actions[] }
    const ACTION_LABELS_PDF = {
      created_assessment: "Created Assessment",
      uploaded_evidence: "Uploaded Evidence",
      submitted_scores: "Submitted Scores",
      submitted_aea: "Submitted AEA Scores",
      submitted_ais: "Submitted AIS Scores",
      submitted_spi: "Submitted SPI Scores",
      completed_sia: "Completed SIA",
      approved_assessment: "Approved Assessment",
      denied_assessment: "Denied Assessment",
      returned_assessment: "Returned Assessment",
      assigned_assessor: "Assigned Assessor",
      submitted_for_approval: "Submitted for Approval",
      generated_preliminary_report: "Generated Preliminary Report",
      generated_output_documents: "Generated Output Documents",
      ran_crawler: "Ran Website Crawler",
      ran_algorithm_scan: "Ran Algorithm Scan",
    };
    const contributorMap = {};
    for (const log of auditLogs) {
      const email = (log.actor_email || '').toLowerCase();
      if (!email) continue;
      if (!contributorMap[email]) {
        contributorMap[email] = {
          email,
          platform_id: log.actor_platform_id || null,
          actor_role: log.actor_role || '',
          actions: new Set(),
        };
      }
      if (log.actor_platform_id) contributorMap[email].platform_id = log.actor_platform_id;
      contributorMap[email].actions.add(ACTION_LABELS_PDF[log.action] || log.action);
    }
    const contributors = Object.values(contributorMap);

    // Parse output_documents for generated narrative (support remote _docs_url format)
    let outputDocs = null;
    let rawData = null;
    try {
      if (assessment.output_documents) {
        const meta = JSON.parse(assessment.output_documents);
        if (meta._docs_url) {
          // Remote file format — fetch the full document
          const docsRes = await fetch(meta._docs_url);
          if (docsRes.ok) {
            const full = await docsRes.json();
            outputDocs = full ? { ...full, generated_at: meta.generated_at } : meta;
            rawData = full?._raw || null;
          } else {
            outputDocs = meta;
            rawData = meta?._raw || null;
          }
        } else {
          // Inline format
          outputDocs = meta;
          rawData = meta?._raw || null;
        }
      }
    } catch (_) { /* skip */ }

    // Parse preliminary report
    let prelim = null;
    try { if (assessment.preliminary_report) prelim = JSON.parse(assessment.preliminary_report); } catch (_) { /* skip */ }

    // Parse detected signals
    let signals = null;
    try { if (assessment.detected_signals) signals = JSON.parse(assessment.detected_signals); } catch (_) { /* skip */ }

    // Fetch ASM Scores from the ASM Scoring dashboard linked to this assessment
    let asmScores = [];
    let asmPressureInputs = [];
    try {
      asmScores = await base44.entities.ASMScore.filter({ assessment_id: assessmentId }, '-created_date', 50);
    } catch (_) { /* skip */ }
    try {
      asmPressureInputs = await base44.entities.SocialPressureInput.filter({ assessment_id: assessmentId }, '-created_date', 50);
    } catch (_) { /* skip */ }
    // The ASM tab's report is built from the imported "assessment-import" SocialPressureInput record
    const asmImportRecord = asmPressureInputs.find((r) => r.snapshot_label === 'assessment-import') || null;

    const doc = new jsPDF();
    let y = 20;
    const pageWidth = doc.internal.pageSize.width;
    const pageHeight = doc.internal.pageSize.height;
    const margin = 20;
    const contentWidth = pageWidth - 2 * margin;

    // Fetch logo
    let logoBase64 = null;
    try {
      const logoRes = await fetch('https://media.base44.com/images/public/69e7e05147c3ed137eb5a82b/1d5ff81a7_combinedlogo.png');
      if (logoRes.ok) {
        const buf = await logoRes.arrayBuffer();
        const uint8 = new Uint8Array(buf);
        let bin = '';
        const CHUNK = 8192;
        for (let i = 0; i < uint8.length; i += CHUNK) bin += String.fromCharCode(...uint8.subarray(i, i + CHUNK));
        logoBase64 = btoa(bin);
      }
    } catch (_) { /* skip */ }

    const checkNewPage = (minHeight = 15) => {
      if (y + minHeight > pageHeight - margin) { doc.addPage(); y = margin; }
    };

    const addSectionHeader = (title) => {
      checkNewPage(20);
      doc.setFillColor(79, 70, 229);
      doc.rect(margin, y - 2, contentWidth, 10, 'F');
      doc.setFontSize(11);
      doc.setFont(undefined, 'bold');
      doc.setTextColor(255, 255, 255);
      doc.text(title, margin + 3, y + 5);
      doc.setTextColor(0, 0, 0);
      y += 14;
    };

    const addField = (label, value, indented = false) => {
      if (!value) return;
      checkNewPage();
      const x = margin + (indented ? 8 : 0);
      const w = contentWidth - (indented ? 8 : 0);
      doc.setFontSize(9);
      doc.setFont(undefined, 'bold');
      doc.text(label + ':', x, y);
      doc.setFont(undefined, 'normal');
      const lines = doc.splitTextToSize(String(value), w - 45);
      doc.text(lines, x + 45, y);
      y += Math.max(6, lines.length * 4.5) + 1;
    };

    const addTextBlock = (text, indented = false) => {
      if (!text) return;
      checkNewPage();
      doc.setFontSize(9);
      doc.setFont(undefined, 'normal');
      const lines = doc.splitTextToSize(String(text), contentWidth - (indented ? 8 : 0));
      doc.text(lines, margin + (indented ? 8 : 0), y);
      y += lines.length * 4.5 + 2;
    };

    // ── LOGO ──
    if (logoBase64) {
      try { doc.addImage(logoBase64, 'PNG', margin, y, contentWidth, 35, undefined, 'FAST'); y += 40; } catch (_) { /* skip */ }
    }

    // ── TITLE ──
    doc.setFontSize(20);
    doc.setFont(undefined, 'bold');
    doc.text('C.A.S. Full Assessment Report', margin, y);
    y += 8;
    doc.setFontSize(12);
    doc.setFont(undefined, 'normal');
    doc.text(`${assessment.organization_name}, ${assessment.system_product_name}`, margin, y);
    y += 6;
    doc.setFontSize(9);
    doc.setTextColor(100, 100, 100);
    doc.text(`Generated: ${new Date().toLocaleString()}, Assessment ID: ${assessmentId}`, margin, y);
    doc.setTextColor(0, 0, 0);
    y += 12;

    // ── RESEARCH METADATA BLOCK (if research mode) ──
    if (assessment.assessment_type === 'Research') {
      checkNewPage(50);
      doc.setFillColor(254, 243, 224); // amber-50
      doc.rect(margin, y - 2, contentWidth, 48, 'F');
      doc.setDrawColor(217, 119, 6); // amber-600
      doc.setLineWidth(0.5);
      doc.rect(margin, y - 2, contentWidth, 48);
      
      let resY = y + 3;
      const fields = [
        ['C.A.S. Assessment Report'],
        ['Author:', assessment.researcher_full_name || assessment.organization_name],
        ['School:', assessment.researcher_school || '—'],
        ['System:', 'Cognitive Attentional Standards Platform'],
        ['System Designer:', 'Delante Clark'],
              ['System Components:', 'Attention Safeguard Models, Sociological Impact Assessment'],
        ['Year:', '2026'],
        ['Subject:', assessment.system_product_name],
        ['Mode:', 'Research Mode (Non-Certifying)']
      ];
      
      doc.setFontSize(9);
      fields.forEach((field) => {
        if (field.length === 1) {
          doc.setFont(undefined, 'bold');
          doc.text(field[0], margin + 3, resY);
        } else {
          doc.setFont(undefined, 'normal');
          doc.text(field[0], margin + 3, resY);
          doc.setFont(undefined, 'normal');
          const lines = doc.splitTextToSize(field[1], contentWidth - 50);
          doc.text(lines, margin + 40, resY);
          if (lines.length > 1) resY += (lines.length - 1) * 4;
        }
        resY += 4.5;
      });
      
      y += 52;
    }

    // ── CITATION ──
    checkNewPage(16);
    const citationYear = assessment.certification_issued_at
      ? new Date(assessment.certification_issued_at).getFullYear()
      : new Date().getFullYear();
    const citationText = `Clarke, D. (${citationYear}). Cognitive Attentional Standards Platform (C.A.S.) Assessment Report: ${assessment.organization_name}. Attention Safeguard Models and Sociological Impact Assessment Output.`;
    doc.setFontSize(8);
    doc.setFont(undefined, 'italic');
    doc.setTextColor(100, 100, 100);
    doc.setFillColor(245, 247, 255);
    doc.rect(margin, y - 2, contentWidth, 12, 'F');
    const citLines = doc.splitTextToSize(`Citation: ${citationText}`, contentWidth - 6);
    doc.text(citLines, margin + 3, y + 3);
    doc.setTextColor(0, 0, 0);
    doc.setFont(undefined, 'normal');
    y += citLines.length * 4.5 + 8;

    // ── 1. INTAKE / ASSESSMENT DETAILS ──
    addSectionHeader('1. Assessment Details');
    addField('Organization', assessment.organization_name);
    addField('System / Product', assessment.system_product_name);
    addField('System Type', assessment.system_type);
    addField('Primary URL', assessment.primary_url);
    addField('Assessment Type', assessment.assessment_type);
    addField('Liaison', `${assessment.liaison_name} (${assessment.liaison_email})`);
    addField('Status', assessment.status.replace(/_/g, ' ').toUpperCase());
    addField('License Status', assessment.license_status);
    y += 3;
    checkNewPage();
    doc.setFontSize(9); doc.setFont(undefined, 'bold'); doc.text('Scope Description:', margin, y); y += 5;
    addTextBlock(assessment.scope_description, true);
    doc.setFont(undefined, 'bold'); doc.text('Included Components:', margin, y); y += 5;
    addTextBlock(assessment.included_components, true);
    doc.setFont(undefined, 'bold'); doc.text('Excluded Components:', margin, y); y += 5;
    addTextBlock(assessment.excluded_components, true);
    y += 4;

    // ── 1b. CONTRIBUTORS ──
    if (contributors.length > 0) {
      addSectionHeader('Assessment Contributors');
      contributors.forEach((c) => {
        checkNewPage(14);
        const idTag = c.platform_id ? `[${c.platform_id}] ` : '';
        const roleTag = c.actor_role ? ` (${c.actor_role})` : '';
        doc.setFontSize(9); doc.setFont(undefined, 'bold');
        doc.text(`${idTag}${c.email}${roleTag}`, margin, y); y += 5;
        doc.setFont(undefined, 'normal'); doc.setFontSize(8.5);
        const actionStr = [...c.actions].join(' · ');
        const lines = doc.splitTextToSize(`Contributions: ${actionStr}`, contentWidth - 8);
        doc.text(lines, margin + 5, y); y += lines.length * 4 + 3;
      });
      y += 3;
    }

    // ── 2. PRELIMINARY REPORT ──
    addSectionHeader('2. Preliminary Assessment Report');
    if (prelim) {
      addField('Generated', new Date(prelim.generated_at).toLocaleString());
      addField('Pages Scanned', String(prelim.pages_scanned || 'N/A'));
      checkNewPage();
      doc.setFontSize(9); doc.setFont(undefined, 'bold'); doc.text('Executive Summary:', margin, y); y += 5;
      addTextBlock(prelim.executive_summary, true);

      if (signals) {
        const allSignals = [...(signals.aea || []), ...(signals.ais || []), ...(signals.spi || [])];
        if (allSignals.length > 0) {
          checkNewPage();
          doc.setFont(undefined, 'bold'); doc.setFontSize(9); doc.text(`Detected Signals (${allSignals.length} total):`, margin, y); y += 5;
          allSignals.forEach((s) => {
            checkNewPage();
            doc.setFontSize(8.5); doc.setFont(undefined, 'bold');
            doc.text(`[${s.cas_domain}] ${s.signal}`, margin + 5, y); y += 4.5;
            doc.setFont(undefined, 'normal');
            const desc = doc.splitTextToSize(s.description, contentWidth - 10);
            doc.text(desc, margin + 5, y); y += desc.length * 4 + 2;
          });
        }
      }
      addField('Next Steps', prelim.next_steps);
    } else {
      addTextBlock('Preliminary report not yet generated.');
    }
    y += 4;

    // ── 3. SCORING ──
    addSectionHeader('3. C.A.S. Scoring (AEA / AIS / SPI)');

    // Indicator labels & descriptions per domain — mirror of the scoring forms
    const DOMAIN_META = {
      AEA: {
        title: 'Attention Extraction Assessment',
        formula: 'AEA = (Notification Pressure + Infinite Scroll + Variable Rewards + Engagement Loops) / 4',
        indicators: {
          NotificationPressure: 'Notification Pressure — volume and urgency of push notifications designed to pull users back.',
          InfiniteScroll: 'Infinite Scroll — bottomless feed mechanics that remove natural stopping cues.',
          VariableRewards: 'Variable Rewards — unpredictable reward intervals that create compulsive checking.',
          EngagementLoops: 'Engagement Loops — designed feedback loops that cycle users back into interactions.',
        },
      },
      AIS: {
        title: 'Algorithmic Influence Scoring',
        formula: 'AIS = (Personalization Depth + Algorithm Opacity + Recommendation Strength + Behavioral Prediction) / 4',
        indicators: {
          PersonalizationDepth: 'Personalization Depth — how deeply content is tailored to the individual.',
          AlgorithmOpacity: 'Algorithm Opacity — how hidden the ranking logic is from the user.',
          RecommendationStrength: 'Recommendation Strength — force with which content is pushed at the user.',
          BehavioralPrediction: 'Behavioral Prediction — extent the system predicts and pre-empts user behavior.',
        },
      },
      SPI: {
        title: 'Social Pressure Indicators',
        formula: 'SPI = (Social Validation + Scarcity Mechanics + FOMO + Peer Influence) / 4',
        indicators: {
          SocialValidation: 'Social Validation — reliance on likes, follows, and approval signals.',
          ScarcityMechanics: 'Scarcity Mechanics — artificial limits and expiring content driving urgency.',
          FOMO: 'FOMO — fear-of-missing-out cues that compel constant return.',
          PeerInfluence: 'Peer Influence — pressure created by visible peer activity and comparison.',
        },
      },
    };
    const LEVEL_LABEL = (v) => {
      if (v >= 100) return 'Severe'; if (v >= 80) return 'High'; if (v >= 60) return 'Moderate';
      if (v >= 40) return 'Low'; if (v >= 20) return 'Minimal'; return 'None';
    };
    const DOMAIN_CLASS = (s) => {
      if (s < 20) return { label: 'Minimal', band: '0–19' };
      if (s < 40) return { label: 'Low', band: '20–39' };
      if (s < 60) return { label: 'Moderate', band: '40–59' };
      if (s < 80) return { label: 'Elevated', band: '60–79' };
      if (s < 90) return { label: 'Severe', band: '80–89' };
      return { label: 'Critical', band: '90–100' };
    };

    if (scores.length > 0) {
      doc.setFontSize(8); doc.setFont(undefined, 'italic'); doc.setTextColor(100, 100, 100);
      addTextBlock('Each domain score is the average of four indicators, each rated on a 0–100 scale (0=None, 20=Minimal, 40=Low, 60=Moderate, 80=High, 100=Severe). The breakdown below shows how every indicator contributed and why the domain landed in its classification band.');
      doc.setTextColor(0, 0, 0); doc.setFont(undefined, 'normal');
      y += 2;

      scores.forEach((score) => {
        const meta = DOMAIN_META[score.form_type];
        const total = typeof score.total === 'number' ? score.total : null;
        const cls = total != null ? DOMAIN_CLASS(total) : null;

        checkNewPage(20);
        // Domain header bar
        doc.setFillColor(238, 242, 255);
        doc.rect(margin, y - 2, contentWidth, 10, 'F');
        doc.setFontSize(11); doc.setFont(undefined, 'bold'); doc.setTextColor(67, 56, 202);
        doc.text(`${score.form_type}${meta ? ' — ' + meta.title : ''}`, margin + 3, y + 5);
        if (total != null) {
          const tTxt = `${total.toFixed(2)} / 100  (${cls.label})`;
          doc.text(tTxt, pageWidth - margin - 3 - doc.getTextWidth(tTxt), y + 5);
        }
        doc.setTextColor(0, 0, 0);
        y += 13;

        doc.setFontSize(8.5); doc.setFont(undefined, 'normal');
        doc.text(`Assessor: ${score.assessor_email}`, margin + 3, y);
        if (score.saved_at) doc.text(`Date: ${new Date(score.saved_at).toLocaleDateString()}`, pageWidth - margin - 3 - doc.getTextWidth(`Date: ${new Date(score.saved_at).toLocaleDateString()}`), y);
        y += 5;
        if (score.highest_burden_group) { doc.text(`Highest Burden Group: ${score.highest_burden_group}`, margin + 3, y); y += 5; }

        // Per-indicator breakdown
        let parsed = null;
        try { parsed = score.scores ? JSON.parse(score.scores) : null; } catch (_) { parsed = null; }
        if (parsed && meta) {
          const keys = Object.keys(meta.indicators);
          checkNewPage(8);
          doc.setFontSize(8.5); doc.setFont(undefined, 'bold'); doc.setTextColor(80, 80, 80);
          doc.text('Indicator Contributions:', margin + 3, y); y += 5;
          doc.setTextColor(0, 0, 0);
          let sum = 0; let counted = 0;
          keys.forEach((k) => {
            const val = Number(parsed[k]);
            const v = Number.isFinite(val) ? val : 0;
            sum += v; counted += 1;
            checkNewPage(9);
            doc.setFontSize(8.5); doc.setFont(undefined, 'bold');
            doc.text(`• ${v} (${LEVEL_LABEL(v)})`, margin + 6, y);
            doc.setFont(undefined, 'normal');
            const desc = doc.splitTextToSize(meta.indicators[k], contentWidth - 34);
            doc.text(desc, margin + 28, y);
            y += Math.max(4.5, desc.length * 4) + 1.5;
          });
          // Show the arithmetic
          checkNewPage(8);
          doc.setFontSize(8.5); doc.setFont(undefined, 'italic'); doc.setTextColor(90, 90, 90);
          const calcStr = `Calculation: (${keys.map(k => Number.isFinite(Number(parsed[k])) ? Number(parsed[k]) : 0).join(' + ')}) / ${counted} = ${(sum / (counted || 1)).toFixed(2)}`;
          const cLines = doc.splitTextToSize(calcStr, contentWidth - 6);
          doc.text(cLines, margin + 3, y); y += cLines.length * 4 + 1;
          const fLines = doc.splitTextToSize(meta.formula, contentWidth - 6);
          doc.text(fLines, margin + 3, y); y += fLines.length * 4 + 1.5;
          doc.setTextColor(0, 0, 0); doc.setFont(undefined, 'normal');
        }

        // Why this classification
        if (total != null && cls) {
          checkNewPage(10);
          doc.setFontSize(8.5); doc.setFont(undefined, 'bold');
          doc.text('Why this score:', margin + 3, y); y += 4.5;
          doc.setFont(undefined, 'normal');
          const why = `A domain score of ${total.toFixed(2)} falls in the ${cls.band} band, classified as "${cls.label}". ` +
            (total >= 80 ? 'This indicates severe-to-critical attention risk driven by high-intensity indicators above.'
              : total >= 60 ? 'This indicates elevated attention risk; one or more indicators are rated High or above.'
              : total >= 40 ? 'This indicates moderate attention risk from a mix of mid-range indicators.'
              : total >= 20 ? 'This indicates low attention risk; indicators are mostly minimal with limited extraction pressure.'
              : 'This indicates minimal attention risk; indicators show little to no extraction pressure.');
          const wLines = doc.splitTextToSize(why, contentWidth - 6);
          doc.text(wLines, margin + 3, y); y += wLines.length * 4 + 4;
        }
        y += 2;
      });
    } else {
      addTextBlock('No scores recorded for this assessment.');
    }
    if (outputDocs?.compliance_report?.scores_summary) {
      doc.setFont(undefined, 'bold'); doc.setFontSize(9); doc.text('Scores Summary:', margin, y); y += 5;
      addTextBlock(outputDocs.compliance_report.scores_summary, true);
    }
    y += 4;

    // ── 4. CERTIFICATION ──
    addSectionHeader('4. C.A.S. Certification');

    // Calculate certification tier from scores
    const aeaTotal = scores.find(s => s.form_type === 'AEA')?.total ?? null;
    const aisTotal = scores.find(s => s.form_type === 'AIS')?.total ?? null;
    const spiTotal = scores.find(s => s.form_type === 'SPI')?.total ?? null;

    // Prefer the persisted certification_tier (set when the Authority approved).
    // Fall back to a recompute only for non-certified previews.
    let eligibleTier = assessment.certification_tier || null;
    if (!eligibleTier) {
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
      if (aeaTotal !== null && aisTotal !== null && spiTotal !== null) {
        for (const tier of TIERS) {
          if (blockedTiers.has(tier)) continue;
          const t = TIER_THRESHOLDS[tier];
          if (aeaTotal >= t.aea && aisTotal >= t.ais && spiTotal >= t.spi) eligibleTier = tier;
        }
      }
    }

    // CERTIFICATION DENIED STAMP
    if (assessment.status === 'denied' || assessment.authority_decision === 'denied') {
      checkNewPage(20);
      doc.setFillColor(220, 38, 38);
      doc.rect(margin, y - 2, contentWidth, 14, 'F');
      doc.setFontSize(14);
      doc.setFont(undefined, 'bold');
      doc.setTextColor(255, 255, 255);
      doc.text('⚠  CERTIFICATION DENIED', margin + 4, y + 8);
      doc.setTextColor(0, 0, 0);
      y += 20;
    }

    addField('Status', assessment.status.replace(/_/g, ' ').toUpperCase());
    addField('Authority Decision', (assessment.authority_decision || 'N/A').toUpperCase());
    addField('License Status', (assessment.license_status || 'N/A').toUpperCase());
    if (eligibleTier) {
      checkNewPage();
      doc.setFontSize(13); doc.setFont(undefined, 'bold');
      doc.setTextColor(79, 70, 229);
      doc.text(`C.A.S. Certification Tier: ${eligibleTier.toUpperCase()}`, margin, y); y += 8;
      doc.setTextColor(0, 0, 0);
      if (aeaTotal !== null) { doc.setFontSize(9); doc.setFont(undefined, 'normal'); doc.text(`AEA Score: ${aeaTotal}  |  AIS Score: ${aisTotal}  |  SPI Score: ${spiTotal}`, margin + 5, y); y += 7; }
    }
    if (assessment.certification_issued_at) {
      addField('Issued At', new Date(assessment.certification_issued_at).toLocaleDateString());
      const validUntil = new Date(new Date(assessment.certification_issued_at).setFullYear(new Date(assessment.certification_issued_at).getFullYear() + 2));
      addField('Valid Until', validUntil.toLocaleDateString());
    }
    if (assessment.authority_notes) {
      doc.setFont(undefined, 'bold'); doc.setFontSize(9); doc.text('Authority Notes:', margin, y); y += 5;
      addTextBlock(assessment.authority_notes, true);
    }
    if (assessment.violation_notes) {
      checkNewPage(20);
      doc.setFillColor(254, 242, 242);
      doc.rect(margin, y - 2, contentWidth, 8, 'F');
      doc.setFont(undefined, 'bold'); doc.setFontSize(9);
      doc.setTextColor(185, 28, 28);
      doc.text('Rule Violation Notes (Official Record):', margin + 2, y + 4);
      doc.setTextColor(0, 0, 0);
      y += 12;
      doc.setFont(undefined, 'normal'); doc.setFontSize(9);
      const vLines = doc.splitTextToSize(assessment.violation_notes, contentWidth - 8);
      doc.text(vLines, margin + 4, y);
      y += vLines.length * 4.5 + 4;
    }
    if (outputDocs?.certification_statement?.body) {
      checkNewPage(20);
      doc.setFont(undefined, 'bold'); doc.setFontSize(9); doc.text('Formal Certification Statement:', margin, y); y += 5;
      addTextBlock(outputDocs.certification_statement.body, true);
    }
    y += 4;

    // ── 5. SIA REPORT ──
    addSectionHeader('5. Sociological Impact Assessment (SIA)');
    if (siaRecords.length > 0) {
      siaRecords.forEach((sia) => {
        addField('SIA Mode', sia.mode === 'A_include' ? 'Mode A — Include SIA' : 'Mode B — Exempt SIA (AER)');
        addField('Status', sia.status);
        addField('Assessor', sia.assessor_email);
        if (sia.completed_at) addField('Finalized', new Date(sia.completed_at).toLocaleDateString());

        try {
          if (sia.aer_entries) {
            const aer = JSON.parse(sia.aer_entries);
            if (aer.length > 0) {
              checkNewPage();
              doc.setFont(undefined, 'bold'); doc.setFontSize(9); doc.text(`AER Exemption Records (${aer.length}):`, margin, y); y += 5;
              aer.forEach((e) => {
                checkNewPage();
                doc.setFontSize(8.5); doc.setFont(undefined, 'bold');
                doc.text(`${e.scope} — ${e.category}`, margin + 5, y); y += 4.5;
                doc.setFont(undefined, 'normal');
                const j = doc.splitTextToSize(e.justification || '', contentWidth - 10);
                doc.text(j, margin + 5, y); y += j.length * 4 + 2;
              });
            }
          }

          if (sia.aio_findings) {
            const aio = JSON.parse(sia.aio_findings);
            const triggers = aio?.triggers || [];
            if (triggers.length > 0) {
              checkNewPage();
              doc.setFont(undefined, 'bold'); doc.setFontSize(9);
              doc.text(`AIO — Age Impact Triggers (${triggers.length}):`, margin, y); y += 5;
              if (aio.primary_cohort) { doc.setFont(undefined, 'normal'); doc.text(`Primary Cohort: ${aio.primary_cohort}`, margin + 5, y); y += 5; }
              triggers.forEach((t) => {
                checkNewPage();
                doc.setFontSize(8.5); doc.setFont(undefined, 'bold');
                doc.text(`[${t.id}] ${t.label}`, margin + 5, y); y += 4.5;
                const hpa = t.hpa_override || t.hpa;
                if (hpa) {
                  doc.setFont(undefined, 'normal');
                  if (hpa.design_feature) { const l = doc.splitTextToSize(`Design: ${hpa.design_feature}`, contentWidth - 15); doc.text(l, margin + 10, y); y += l.length * 4 + 1; }
                  if (hpa.likely_harm_outcome) { const l = doc.splitTextToSize(`Harm: ${hpa.likely_harm_outcome}`, contentWidth - 15); doc.text(l, margin + 10, y); y += l.length * 4 + 1; }
                }
                y += 2;
              });
            }
          }

          if (sia.ddio_flags) {
            const ddio = JSON.parse(sia.ddio_flags);
            if (ddio.length > 0) {
              checkNewPage();
              doc.setFont(undefined, 'bold'); doc.setFontSize(9); doc.text(`DDIO — Digital Divide Flags (${ddio.length}):`, margin, y); y += 5;
              ddio.forEach((f) => {
                checkNewPage();
                doc.setFontSize(8.5); doc.setFont(undefined, 'bold');
                doc.text(`[${f.id}] ${f.label}`, margin + 5, y); y += 4.5;
                const hpa = f.hpa_override || f.hpa;
                if (hpa?.likely_harm_outcome) { doc.setFont(undefined, 'normal'); const l = doc.splitTextToSize(`Harm: ${hpa.likely_harm_outcome}`, contentWidth - 15); doc.text(l, margin + 10, y); y += l.length * 4 + 2; }
              });
            }
          }

          if (sia.rsio_flags) {
            const rsio = JSON.parse(sia.rsio_flags);
            if (rsio.length > 0) {
              checkNewPage();
              doc.setFont(undefined, 'bold'); doc.setFontSize(9); doc.text(`RSIO — Racialized Structural Risk (${rsio.length}):`, margin, y); y += 5;
              rsio.forEach((f) => {
                checkNewPage();
                doc.setFontSize(8.5); doc.setFont(undefined, 'bold');
                doc.text(`[${f.id}] ${f.label}`, margin + 5, y); y += 4.5;
                const hpa = f.hpa_override || f.hpa;
                if (hpa?.likely_harm_outcome) { doc.setFont(undefined, 'normal'); const l = doc.splitTextToSize(`Harm: ${hpa.likely_harm_outcome}`, contentWidth - 15); doc.text(l, margin + 10, y); y += l.length * 4 + 2; }
              });
            }
          }

          if (sia.hpa_entries) {
            const hpa = JSON.parse(sia.hpa_entries);
            if (hpa.length > 0) {
              checkNewPage();
              doc.setFont(undefined, 'bold'); doc.setFontSize(9); doc.text(`HPA Harm Ledger (${hpa.length} entries):`, margin, y); y += 5;
              hpa.forEach((h) => {
                checkNewPage();
                doc.setFontSize(8.5); doc.setFont(undefined, 'bold');
                doc.text(`[${h.id}] ${h.label}`, margin + 5, y); y += 4.5;
                doc.setFont(undefined, 'normal');
                if (h.design_feature) { const l = doc.splitTextToSize(`Design: ${h.design_feature}`, contentWidth - 15); doc.text(l, margin + 10, y); y += l.length * 4 + 1; }
                if (h.structural_vulnerability) { const l = doc.splitTextToSize(`Vulnerability: ${h.structural_vulnerability}`, contentWidth - 15); doc.text(l, margin + 10, y); y += l.length * 4 + 1; }
                if (h.likely_harm_outcome) { const l = doc.splitTextToSize(`Harm: ${h.likely_harm_outcome}`, contentWidth - 15); doc.text(l, margin + 10, y); y += l.length * 4 + 2; }
              });
            }
          }

          if (sia.tre_fixes) {
            const tre = JSON.parse(sia.tre_fixes);
            if (tre.length > 0) {
              checkNewPage();
              doc.setFont(undefined, 'bold'); doc.setFontSize(9); doc.text(`TRE — Required Institutional Fixes (${tre.length}):`, margin, y); y += 5;
              tre.forEach((f) => {
                checkNewPage();
                doc.setFontSize(8.5); doc.setFont(undefined, 'bold');
                doc.text(f.finding_id, margin + 5, y); y += 4.5;
                doc.setFont(undefined, 'normal');
                if (f.l1) { const l = doc.splitTextToSize(`L1 (Design): ${f.l1}`, contentWidth - 15); doc.text(l, margin + 10, y); y += l.length * 4 + 1; }
                if (f.l2) { const l = doc.splitTextToSize(`L2 (Structural): ${f.l2}`, contentWidth - 15); doc.text(l, margin + 10, y); y += l.length * 4 + 1; }
                if (f.l3) { const l = doc.splitTextToSize(`L3 (Governance): ${f.l3}`, contentWidth - 15); doc.text(l, margin + 10, y); y += l.length * 4 + 2; }
              });
            }
          }
        } catch (_) { /* skip parse errors */ }
        y += 4;
      });

      if (outputDocs?.compliance_report?.sia_section) {
        checkNewPage();
        doc.setFont(undefined, 'bold'); doc.setFontSize(9); doc.text('SIA Narrative:', margin, y); y += 5;
        addTextBlock(outputDocs.compliance_report.sia_section, true);
      }
    } else {
      addTextBlock('No SIA conducted for this assessment.');
    }
    y += 4;

    // ── 6. ASM SCORING (from ASM Scoring Dashboard) ──
    addSectionHeader('6. ASM Scoring (from ASM Scoring Dashboard)');
    if (asmScores.length > 0) {
      // Source note
      doc.setFontSize(8); doc.setFont(undefined, 'italic'); doc.setTextColor(100, 100, 100);
      doc.text('Source: ASM Scoring Dashboard — platform pressure inputs & simulation scores linked to this assessment.', margin, y); y += 6;
      doc.setTextColor(0, 0, 0); doc.setFont(undefined, 'normal');

      asmScores.forEach((score) => {
        checkNewPage(28);
        // Platform header
        doc.setFillColor(242, 244, 255);
        doc.rect(margin, y - 2, contentWidth, 10, 'F');
        doc.setFontSize(10); doc.setFont(undefined, 'bold');
        doc.text(`Platform: ${score.platform}${score.snapshot_label ? '  |  ' + score.snapshot_label : ''}`, margin + 3, y + 5);
        y += 13;

        // ASM Score with color
        const asmRGB = score.asm_score >= 70 ? [28, 140, 78] : score.asm_score >= 40 ? [185, 125, 28] : [185, 45, 40];
        const determination = score.asm_score >= 70 ? 'Meets ASM Standards' : score.asm_score >= 40 ? 'Partially Meets ASM Standards' : 'Does Not Meet ASM Standards';
        checkNewPage(12);
        doc.setFontSize(9); doc.setFont(undefined, 'bold');
        doc.setTextColor(...asmRGB);
        doc.text(`ASM Score: ${(score.asm_score || 0).toFixed(1)} / 100, ${determination}`, margin + 5, y); y += 6;
        doc.setTextColor(0, 0, 0);

        addField('API Pressure', `${(score.attention_pressure_index || 0).toFixed(1)} / 100`);
        addField('Safeguard Activation Frequency', `${(score.safeguard_activation_frequency || 0).toFixed(1)} / 10`);
        addField('Attention Load Volatility', `${(score.attention_load_volatility || 0).toFixed(1)} / 10`);
        addField('Recovery Score', `${(score.recovery_score || 0).toFixed(1)} / 10`);
        if (score.cas_cycle) addField('C.A.S. Cycle', String(score.cas_cycle));

        try {
          const behaviors = score.asm_behaviors ? JSON.parse(score.asm_behaviors) : [];
          if (behaviors.length > 0) {
            addField('Activated ASM Behaviors', behaviors.map(b => b.replace(/_/g, ' ')).join(', '));
          }
        } catch (_) { /* skip */ }

        if (score.created_date) addField('Scored At', new Date(score.created_date).toLocaleString());
        y += 4;
      });

      // Pressure inputs summary
      if (asmPressureInputs.length > 0) {
        checkNewPage(14);
        doc.setFontSize(9); doc.setFont(undefined, 'bold');
        doc.text(`Linked Social Pressure Inputs (${asmPressureInputs.length}):`, margin, y); y += 5;
        asmPressureInputs.forEach((inp) => {
          checkNewPage(10);
          doc.setFontSize(8.5); doc.setFont(undefined, 'normal');
          const label = `${inp.platform}${inp.website_label ? ' — ' + inp.website_label : ''}`;
          const apiVal = `API: ${(inp.attention_pressure_index || 0).toFixed(1)}`;
          const snap = inp.snapshot_label ? `  [${inp.snapshot_label}]` : '';
          doc.text(`• ${label}  |  ${apiVal}${snap}`, margin + 5, y); y += 5;
        });
      }

      if (outputDocs?.compliance_report?.asm_section) {
        checkNewPage();
        doc.setFont(undefined, 'bold'); doc.setFontSize(9); doc.text('ASM Narrative:', margin, y); y += 5;
        addTextBlock(outputDocs.compliance_report.asm_section, true);
      }
    } else if (asmImportRecord) {
      // No saved ASMScore simulation — compute the ASM report directly from the imported
      // assessment data, matching exactly what the ASM tab displays.
      doc.setFontSize(8); doc.setFont(undefined, 'italic'); doc.setTextColor(100, 100, 100);
      doc.text('Source: Assessment ASM tab — computed from imported assessment scoring & crawler data.', margin, y); y += 6;
      doc.setTextColor(0, 0, 0); doc.setFont(undefined, 'normal');

      const apiVal = calculateAPIFromRecord(asmImportRecord);
      const riskLabel = apiVal < 25 ? 'Low' : apiVal < 50 ? 'Moderate' : apiVal < 75 ? 'High' : 'Critical';
      // ASM harm score (higher = worse) — same tiered mapping as lib/casASM.js
      let harm;
      if (apiVal > 85) harm = 90 + (apiVal - 85) * 0.2;
      else if (apiVal > 75) harm = 80 + (apiVal - 75) * 1.2;
      else if (apiVal > 60) harm = 60 + (apiVal - 60) * 0.8;
      else if (apiVal > 40) harm = 40 + (apiVal - 40) * 0.4;
      else harm = apiVal * 0.5;
      const asmScore = Math.round(Math.max(0, Math.min(100, harm)) * 10) / 10;
      const determination = asmScore <= 30 ? 'Meets ASM Standards' : asmScore <= 70 ? 'Partially Meets ASM Standards' : 'Does Not Meet ASM Standards';

      checkNewPage(28);
      doc.setFillColor(242, 244, 255);
      doc.rect(margin, y - 2, contentWidth, 10, 'F');
      doc.setFontSize(10); doc.setFont(undefined, 'bold');
      doc.text(`Platform: ${asmImportRecord.website_label || asmImportRecord.platform || assessment.system_product_name}`, margin + 3, y + 5);
      y += 13;

      const asmRGB = asmScore <= 30 ? [28, 140, 78] : asmScore <= 70 ? [185, 125, 28] : [185, 45, 40];
      doc.setFontSize(9); doc.setFont(undefined, 'bold');
      doc.setTextColor(...asmRGB);
      doc.text(`ASM Score: ${asmScore.toFixed(1)} / 100, ${determination}`, margin + 5, y); y += 6;
      doc.setTextColor(0, 0, 0);

      addField('Attention Pressure Index (API)', `${apiVal.toFixed(1)} / 100 (${riskLabel})`);
      addField('Content Frequency', `${(asmImportRecord.content_frequency || 0)} /hr`);
      addField('Algorithmic Amplification', `${(asmImportRecord.algorithmic_amplification || 0)} / 10`);
      addField('Emotional Salience', `${(asmImportRecord.emotional_salience || 0)} / 10`);
      addField('Engagement Velocity', `${(asmImportRecord.engagement_velocity || 0)} / 10`);
      addField('Feedback Intensity', `${(asmImportRecord.feedback_intensity || 0)} / 10`);

      try {
        const m = asmImportRecord.crawler_metrics ? JSON.parse(asmImportRecord.crawler_metrics) : null;
        if (m) {
          if (m.pages_crawled != null) addField('Pages Crawled', String(m.pages_crawled));
          if (m.total_signals != null) addField('Signals Detected', String(m.total_signals));
          if (m.aea_score != null || m.ais_score != null || m.spi_score != null) {
            addField('CAS Scores', `AEA: ${m.aea_score ?? 'N/A'}  |  AIS: ${m.ais_score ?? 'N/A'}  |  SPI: ${m.spi_score ?? 'N/A'}`);
          }
        }
      } catch (_) { /* skip */ }
      y += 4;
    } else {
      addTextBlock('No ASM data linked to this assessment. Complete intake and scoring so ASM data can be imported.');
    }
    y += 4;

    // ── 7. OUTPUT DOCUMENTS (Compliance Report & Roadmap) ──
    if (outputDocs) {
      // ── 7a. PRELIMINARY REPORT (from raw) ──
      if (rawData?.preliminary_report) {
        const pr = rawData.preliminary_report;
        addSectionHeader('7. Preliminary Assessment Report (Full)');
        addField('Generated', pr.generated_at ? new Date(pr.generated_at).toLocaleString() : 'N/A');
        if (pr.pages_scanned) addField('Pages Scanned', String(pr.pages_scanned));
        if (pr.title) { checkNewPage(); doc.setFont(undefined, 'bold'); doc.setFontSize(10); doc.text(pr.title, margin, y); y += 6; }
        if (pr.executive_summary) {
          checkNewPage(); doc.setFont(undefined, 'bold'); doc.setFontSize(9); doc.text('Executive Summary:', margin, y); y += 5;
          addTextBlock(pr.executive_summary, true);
        }
        if (outputDocs.compliance_report?.preliminary_findings) {
          checkNewPage(); doc.setFont(undefined, 'bold'); doc.setFontSize(9); doc.text('Preliminary Findings:', margin, y); y += 5;
          addTextBlock(outputDocs.compliance_report.preliminary_findings, true);
        }
        const allSignals = [
          ...(pr.attention_exposure_signals || []).map(s => ({ ...s, domain: 'AEA' })),
          ...(pr.attention_equity_signals || []).map(s => ({ ...s, domain: 'AIS' })),
          ...(pr.safeguard_signals || []).map(s => ({ ...s, domain: 'SPI' })),
        ];
        if (allSignals.length > 0) {
          checkNewPage(); doc.setFont(undefined, 'bold'); doc.setFontSize(9); doc.text(`Detected Signals (${allSignals.length}):`, margin, y); y += 5;
          allSignals.forEach((s) => {
            checkNewPage();
            doc.setFontSize(8.5); doc.setFont(undefined, 'bold');
            doc.text(`[${s.domain}] ${s.signal}`, margin + 5, y); y += 4.5;
            if (s.description) { doc.setFont(undefined, 'normal'); const l = doc.splitTextToSize(s.description, contentWidth - 10); doc.text(l, margin + 5, y); y += l.length * 4 + 2; }
          });
        }
        if (pr.next_steps) { checkNewPage(); doc.setFont(undefined, 'bold'); doc.setFontSize(9); doc.text('Next Steps:', margin, y); y += 5; addTextBlock(pr.next_steps, true); }
        y += 4;
      }

      // ── 7b. COMPLIANCE REPORT (full) ──
      addSectionHeader('8. C.A.S. Compliance Report (Full)');
      if (outputDocs.compliance_report?.summary) { checkNewPage(); doc.setFont(undefined, 'bold'); doc.setFontSize(9); doc.text('Summary:', margin, y); y += 5; addTextBlock(outputDocs.compliance_report.summary, true); }
      if (outputDocs.compliance_report?.scope_limits) { checkNewPage(); doc.setFont(undefined, 'bold'); doc.setFontSize(9); doc.text('Scope Limits:', margin, y); y += 5; addTextBlock(outputDocs.compliance_report.scope_limits, true); }
      if (outputDocs.compliance_report?.findings) { checkNewPage(); doc.setFont(undefined, 'bold'); doc.setFontSize(9); doc.text('Findings:', margin, y); y += 5; addTextBlock(outputDocs.compliance_report.findings, true); }
      if (outputDocs.compliance_report?.scores_summary) { checkNewPage(); doc.setFont(undefined, 'bold'); doc.setFontSize(9); doc.text('Scores Summary:', margin, y); y += 5; addTextBlock(outputDocs.compliance_report.scores_summary, true); }
      if (outputDocs.compliance_report?.sia_section) { checkNewPage(); doc.setFont(undefined, 'bold'); doc.setFontSize(9); doc.text('SIA Narrative:', margin, y); y += 5; addTextBlock(outputDocs.compliance_report.sia_section, true); }
      if (outputDocs.compliance_report?.asm_section) { checkNewPage(); doc.setFont(undefined, 'bold'); doc.setFontSize(9); doc.text('ASM Narrative:', margin, y); y += 5; addTextBlock(outputDocs.compliance_report.asm_section, true); }
      if (outputDocs.compliance_report?.validity) addField('Validity', outputDocs.compliance_report.validity);
      if (outputDocs.compliance_report?.ethics_disclaimer) {
        checkNewPage(); doc.setFont(undefined, 'italic'); doc.setFontSize(8.5);
        const lines = doc.splitTextToSize(outputDocs.compliance_report.ethics_disclaimer, contentWidth);
        doc.text(lines, margin, y); y += lines.length * 4 + 4;
        doc.setFont(undefined, 'normal');
      }
      y += 4;

      // ── 7c. CERTIFICATION STATEMENT (full) ──
      if (outputDocs.certification_statement) {
        addSectionHeader('9. Formal Certification Statement');
        if (outputDocs.certification_statement.body) addTextBlock(outputDocs.certification_statement.body, true);
        if (outputDocs.certification_statement.ethics_disclaimer) {
          checkNewPage(); doc.setFont(undefined, 'italic'); doc.setFontSize(8.5);
          const eLines = doc.splitTextToSize(outputDocs.certification_statement.ethics_disclaimer, contentWidth);
          doc.text(eLines, margin, y); y += eLines.length * 4 + 4;
          doc.setFont(undefined, 'normal');
        }
        y += 4;
      }

      // ── 7d. IMPROVEMENT ROADMAP (full) ──
      addSectionHeader('10. C.A.S. Improvement Roadmap (Full)');
      if (outputDocs.improvement_roadmap?.overview) { checkNewPage(); doc.setFont(undefined, 'bold'); doc.setFontSize(9); doc.text('Overview:', margin, y); y += 5; addTextBlock(outputDocs.improvement_roadmap.overview, true); }
      const domains = [
        { label: 'AEA — Attention Exposure', items: outputDocs.improvement_roadmap?.aea_recommendations },
        { label: 'AIS — Attention Inequity', items: outputDocs.improvement_roadmap?.ais_recommendations },
        { label: 'SPI — Safeguard & Protection', items: outputDocs.improvement_roadmap?.spi_recommendations },
        { label: 'SIA — Sociological Impact', items: outputDocs.improvement_roadmap?.sia_recommendations },
        { label: 'ASM — Attention Safeguard Model', items: outputDocs.improvement_roadmap?.asm_recommendations },
      ];
      domains.forEach(({ label, items }) => {
        if (!items || items.length === 0) return;
        checkNewPage();
        doc.setFontSize(9); doc.setFont(undefined, 'bold'); doc.text(`${label}:`, margin, y); y += 5;
        items.forEach((item, i) => {
          checkNewPage();
          doc.setFont(undefined, 'normal'); doc.setFontSize(8.5);
          const lines = doc.splitTextToSize(`${i + 1}. ${item}`, contentWidth - 8);
          doc.text(lines, margin + 5, y); y += lines.length * 4 + 2;
        });
        y += 3;
      });
      if (outputDocs.improvement_roadmap?.ethics_disclaimer) {
        checkNewPage(); doc.setFont(undefined, 'italic'); doc.setFontSize(8.5);
        const eLines = doc.splitTextToSize(outputDocs.improvement_roadmap.ethics_disclaimer, contentWidth);
        doc.text(eLines, margin, y); y += eLines.length * 4 + 4;
        doc.setFont(undefined, 'normal');
      }
      if (outputDocs.improvement_roadmap?.validity) addField('Validity', outputDocs.improvement_roadmap.validity);
      y += 4;
    }

    // ── ALGORITHM DETECTION REPORT ──
    if (assessment.algorithm_detection_report) {
      let algReport = null;
      try { algReport = JSON.parse(assessment.algorithm_detection_report); } catch { /* skip */ }
      if (algReport) {
        addSectionHeader('Algorithm Detection Report');
        if (algReport.overall_risk_score != null) {
          const riskRGB = algReport.overall_risk_score >= 75 ? [185, 45, 40] : algReport.overall_risk_score >= 50 ? [185, 125, 28] : algReport.overall_risk_score >= 25 ? [185, 175, 28] : [28, 140, 78];
          checkNewPage(14);
          doc.setFillColor(242, 244, 255);
          doc.rect(margin, y - 2, contentWidth, 12, 'F');
          doc.setFont(undefined, 'bold'); doc.setFontSize(18);
          doc.setTextColor(...riskRGB);
          doc.text(String(algReport.overall_risk_score), margin + 4, y + 7);
          doc.setFont(undefined, 'normal'); doc.setFontSize(8);
          doc.setTextColor(115, 122, 150);
          doc.text(`/ 100  Overall Risk Score — ${(algReport.risk_tier || '').toUpperCase()}`, margin + 18, y + 7);
          doc.setTextColor(0, 0, 0);
          y += 16;
        } else {
          addField('Overall Risk Score', 'N/A');
        }
        addTextBlock(algReport.executive_summary);

        if (algReport.attention_burden_assessment) {
          checkNewPage();
          doc.setFont(undefined, 'bold'); doc.setFontSize(9);
          doc.text(`Attention Burden Score: ${algReport.attention_burden_assessment.score}/100`, margin, y); y += 5;
          addTextBlock(algReport.attention_burden_assessment.narrative, true);
        }

        if (algReport.detected_patterns?.length > 0) {
          checkNewPage();
          doc.setFont(undefined, 'bold'); doc.setFontSize(9);
          doc.text(`Detected Patterns (${algReport.detected_patterns.length}):`, margin, y); y += 5;
          algReport.detected_patterns.forEach((p) => {
            checkNewPage();
            doc.setFont(undefined, 'bold'); doc.setFontSize(8.5);
            doc.text(`• [${(p.severity || '').toUpperCase()}] ${p.pattern_name}`, margin + 3, y); y += 4;
            doc.setFont(undefined, 'normal');
            const desc = doc.splitTextToSize(p.description, contentWidth - 10);
            doc.text(desc, margin + 6, y); y += desc.length * 4 + 3;
          });
        }

        if (algReport.recommendations?.length > 0) {
          checkNewPage();
          doc.setFont(undefined, 'bold'); doc.setFontSize(9);
          doc.text('Recommendations:', margin, y); y += 5;
          algReport.recommendations.forEach((r) => {
            checkNewPage();
            doc.setFont(undefined, 'normal'); doc.setFontSize(8.5);
            const line = doc.splitTextToSize(`[${(r.priority || '').replace('_', ' ').toUpperCase()}] ${r.recommendation}`, contentWidth - 8);
            doc.text(line, margin + 5, y); y += line.length * 4 + 2;
          });
        }
        addField('Analyzed At', algReport.analyzed_at ? new Date(algReport.analyzed_at).toLocaleString() : 'N/A');
        y += 4;
      }
    }

    // ── EVIDENCE ──
    if (evidence.length > 0) {
      addSectionHeader(`Evidence Log (${evidence.length} files)`);
      evidence.forEach((ev) => {
        checkNewPage();
        doc.setFontSize(9); doc.setFont(undefined, 'bold');
        const fn = doc.splitTextToSize(ev.file_name, contentWidth - 40);
        doc.text(fn, margin, y); y += Math.max(5, fn.length * 4);
        doc.setFont(undefined, 'normal');
        doc.text(`Type: ${ev.evidence_type} · Domain: ${ev.cas_domain}`, margin + 3, y); y += 5;
        if (ev.assessor_notes) {
          const notes = doc.splitTextToSize(`Notes: ${ev.assessor_notes}`, contentWidth - 6);
          doc.text(notes, margin + 3, y); y += Math.max(5, notes.length * 4);
        }
        doc.text(`Uploaded: ${new Date(ev.uploaded_at).toLocaleDateString()}`, margin + 3, y); y += 7;
      });
    }

    // ── REFERENCES (Final Page) ──
    doc.addPage();
    y = margin;
    doc.setFontSize(16);
    doc.setFont(undefined, 'bold');
    doc.setTextColor(0, 0, 0);
    doc.text('References', margin, y);
    y += 10;
    doc.setFontSize(10);
    doc.setFont(undefined, 'normal');
    const refLine = doc.splitTextToSize(
      'Clark, D. (2026). Cognitive Attentional Standards (C.A.S.): An operational system for the evaluation of digital systems and measurement of attention harm. Institute for Digital Equity and Attention Science (I.D.E.A.S.).',
      contentWidth
    );
    doc.text(refLine, margin, y);

    // ── FOOTER ──
    const totalPages = doc.internal.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      doc.setFontSize(7); doc.setFont(undefined, 'normal'); doc.setTextColor(150, 150, 150);
      doc.text(`C.A.S. Full Assessment Report, ${assessment.organization_name}, Generated ${new Date().toLocaleString()}, Page ${p}/${totalPages}`, margin, pageHeight - 8);
      doc.setTextColor(0, 0, 0);
    }

    const pdfBytes = doc.output('arraybuffer');
    const pdfFile = new File([pdfBytes], `C.A.S.-Assessment-${assessmentId}.pdf`, { type: 'application/pdf' });
    const uploadResult = await base44.integrations.Core.UploadFile({ file: pdfFile });
    const fileUrl = uploadResult?.file_url || uploadResult?.url;
    if (!fileUrl) return Response.json({ error: 'Failed to upload PDF' }, { status: 500 });
    return Response.json({ fileUrl });
  } catch (error) {
    console.error('Error exporting assessment:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});