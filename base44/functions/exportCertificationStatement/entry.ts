import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { jsPDF } from 'npm:jspdf@4.0.0';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { assessmentId } = await req.json();
    const assessment = await base44.entities.Assessment.get(assessmentId);

    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const pageW = doc.internal.pageSize.width;
    const pageH = doc.internal.pageSize.height;
    const margin = 20;
    const contentW = pageW - margin * 2;
    let y = margin;

    // Fetch and embed logo
    let logoBase64 = null;
    try {
      const logoRes = await fetch('https://media.base44.com/images/public/69e7e05147c3ed137eb5a82b/1d5ff81a7_combinedlogo.png');
      if (logoRes.ok) {
        const buf = await logoRes.arrayBuffer();
        const uint8 = new Uint8Array(buf);
        let bin = '';
        const CHUNK = 8192;
        for (let i = 0; i < uint8.length; i += CHUNK) {
          bin += String.fromCharCode(...uint8.subarray(i, i + CHUNK));
        }
        logoBase64 = btoa(bin);
      }
    } catch (_) { /* skip if logo fetch fails */ }

    const checkPage = (need = 12) => {
      if (y + need > pageH - margin) { doc.addPage(); y = margin; }
    };

    const hr = (extraY = 4) => {
      y += extraY;
      doc.setDrawColor(180, 180, 200);
      doc.setLineWidth(0.3);
      doc.line(margin, y, pageW - margin, y);
      y += extraY;
    };

    // ── COVER HEADER WITH LOGO ────────────────────────────────────
    doc.setFillColor(30, 41, 80);
    doc.rect(0, 0, pageW, 38, 'F');

    // Logo in header (proportional fit)
    if (logoBase64) {
      try {
        doc.addImage(logoBase64, 'PNG', margin, 2, 12, 12, undefined, 'FAST');
      } catch (_) { /* skip */ }
    }

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(22);
    doc.setFont(undefined, 'bold');
    doc.text('C.A.S. Certification Statement', margin + 15, 16);

    doc.setFontSize(10);
    doc.setFont(undefined, 'normal');
    doc.text('Cognitive Attentional Standard (C.A.S.)', margin, 24);
    doc.text('Built on The Attention Safeguard Models (ASM)', margin, 30);
    doc.setFont(undefined, 'italic');
    doc.text('Issued under the authority of Delante Clark, creator and steward of CAS', margin, 36);

    y = 48;
    doc.setTextColor(30, 30, 50);

    // ── CERTIFICATION OVERVIEW ──────────────────────────────────
    doc.setFontSize(13);
    doc.setFont(undefined, 'bold');
    doc.text('Certification Overview', margin, y);
    y += 7;

    doc.setFontSize(9);
    doc.setFont(undefined, 'normal');
    const overviewLines = doc.splitTextToSize(
      'This document serves as the official certification statement for environments evaluated under the Cognitive Attentional Standard (C.A.S.). It confirms that the certified environment has undergone a formal C.A.S. assessment in accordance with the C.A.S. Deployment Manual and Scoring Program.\n\nC.A.S. certification applies only to the defined scope below and does not extend beyond the stated system, timeframe, or conditions.',
      contentW
    );
    doc.text(overviewLines, margin, y);
    y += overviewLines.length * 4.5;

    hr();

    // ── CERTIFIED ENTITY INFORMATION ────────────────────────────
    checkPage(40);
    doc.setFontSize(13);
    doc.setFont(undefined, 'bold');
    doc.text('Certified Entity Information', margin, y);
    y += 7;

    const entityFields = [
      ['Organization Name', assessment.organization_name],
      ['Department / Unit', assessment.liaison_name ? `${assessment.liaison_name} (Liaison)` : '—'],
      ['System or Environment Name', assessment.system_product_name],
      ['System Type', assessment.system_type],
      ['Primary URL', assessment.primary_url],
      ['Liaison Name', assessment.liaison_name],
      ['Liaison Email', assessment.liaison_email],
    ];

    doc.setFontSize(9);
    entityFields.forEach(([label, value]) => {
      checkPage();
      doc.setFont(undefined, 'bold');
      doc.text(`• ${label}:`, margin + 2, y);
      doc.setFont(undefined, 'normal');
      const valLines = doc.splitTextToSize(value || '—', contentW - 65);
      doc.text(valLines, margin + 65, y);
      y += Math.max(6, valLines.length * 4.5);
    });

    hr();

    // ── CERTIFICATION SCOPE ──────────────────────────────────────
    checkPage(40);
    doc.setFontSize(13);
    doc.setFont(undefined, 'bold');
    doc.text('Certification Scope', margin, y);
    y += 6;
    doc.setFontSize(9);
    doc.setFont(undefined, 'normal');
    doc.text('This certification applies exclusively to:', margin, y);
    y += 6;

    const scopeFields = [
      ['Defined System Scope', assessment.scope_description],
      ['Included Components', assessment.included_components],
      ['Excluded Components (if any)', assessment.excluded_components],
      ['Assessment Timeframe', assessment.intake_completed_at
        ? `${new Date(assessment.intake_completed_at).toLocaleDateString()} – ${assessment.certification_issued_at ? new Date(assessment.certification_issued_at).toLocaleDateString() : 'Ongoing'}`
        : '—'],
    ];

    scopeFields.forEach(([label, value]) => {
      checkPage();
      doc.setFont(undefined, 'bold');
      doc.text(`• ${label}:`, margin + 2, y);
      doc.setFont(undefined, 'normal');
      const valLines = doc.splitTextToSize(value || '—', contentW - 65);
      doc.text(valLines, margin + 65, y);
      y += Math.max(6, valLines.length * 4.5);
    });

    y += 3;
    doc.setFont(undefined, 'italic');
    doc.setFontSize(8.5);
    doc.text('No claims may be made regarding uncertified systems, features, or processes.', margin, y);
    y += 5;
    doc.setFont(undefined, 'normal');

    hr();

    // ── CERTIFICATION DETERMINATION ──────────────────────────────
    checkPage(30);
    doc.setFontSize(13);
    doc.setFont(undefined, 'bold');
    doc.text('Certification Determination', margin, y);
    y += 6;
    doc.setFontSize(9);
    doc.setFont(undefined, 'normal');
    doc.text('Based on the completed C.A.S. assessment, the above-named system has been awarded the following certification status:', margin, y);
    y += 6;

    const awardedTier = assessment.certification_tier || null;
    const isCertified = assessment.status === 'certified' || assessment.authority_decision === 'approved';
    const tiers = ['Bronze', 'Silver', 'Gold', 'Platinum'];
    tiers.forEach((tier) => {
      checkPage();
      const checked = isCertified && awardedTier === tier;
      doc.setFont(undefined, checked ? 'bold' : 'normal');
      doc.text(`${checked ? '[✓]' : '[ ]'} C.A.S. ${tier}`, margin + 4, y);
      y += 6;
    });

    if (isCertified && awardedTier) {
      y += 2;
      checkPage(14);
      doc.setFillColor(30, 41, 80);
      doc.rect(margin, y, contentW, 12, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(12);
      doc.setFont(undefined, 'bold');
      doc.text(`Awarded Tier: C.A.S. ${awardedTier} Certification`, margin + 4, y + 8);
      doc.setTextColor(30, 30, 50);
      doc.setFont(undefined, 'normal');
      y += 16;
    }

    hr();

    // ── ASSESSMENT SUMMARY ───────────────────────────────────────
    checkPage(40);
    doc.setFontSize(13);
    doc.setFont(undefined, 'bold');
    doc.text('Assessment Summary (Optional Public Disclosure)', margin, y);
    y += 7;

    doc.setFontSize(9);
    const summaryFields = [
      ['Attention Exposure Level', '[ ] Low  [ ] Moderate  [ ] High'],
      ['Attention Equity Status', '[ ] Equitable  [ ] Emerging Inequity  [ ] Structural Inequity Identified'],
      ['Safeguard Status', '[ ] Established  [ ] Partial  [ ] Absent'],
    ];
    summaryFields.forEach(([label, value]) => {
      checkPage();
      doc.setFont(undefined, 'bold');
      doc.text(`• ${label}:`, margin + 2, y);
      doc.setFont(undefined, 'normal');
      const valLines = doc.splitTextToSize(value, contentW - 65);
      doc.text(valLines, margin + 65, y);
      y += Math.max(6, valLines.length * 4.5);
    });

    y += 2;
    doc.setFont(undefined, 'italic');
    doc.setFontSize(8.5);
    doc.text('Detailed numeric scores are maintained in the official C.A.S. Compliance Report.', margin, y);
    y += 5;

    hr();

    // ── VALIDITY AND CONDITIONS ──────────────────────────────────
    checkPage(40);
    doc.setFontSize(13);
    doc.setFont(undefined, 'bold');
    doc.text('Validity and Conditions', margin, y);
    y += 7;

    doc.setFontSize(9);
    const validityFields = [
      ['Certification Effective Date', assessment.certification_issued_at ? new Date(assessment.certification_issued_at).toLocaleDateString() : '—'],
      ['Certification Expiration Date', assessment.certification_issued_at
        ? new Date(new Date(assessment.certification_issued_at).setFullYear(new Date(assessment.certification_issued_at).getFullYear() + 1)).toLocaleDateString()
        : '—'],
      ['Reassessment Required Upon', '[ ] System redesign  [ ] Policy change  [ ] Expiration  [ ] Other'],
    ];
    validityFields.forEach(([label, value]) => {
      checkPage();
      doc.setFont(undefined, 'bold');
      doc.text(`• ${label}:`, margin + 2, y);
      doc.setFont(undefined, 'normal');
      const valLines = doc.splitTextToSize(value, contentW - 65);
      doc.text(valLines, margin + 65, y);
      y += Math.max(6, valLines.length * 4.5);
    });

    y += 2;
    doc.setFont(undefined, 'normal');
    doc.setFontSize(8.5);
    doc.text('Certification remains valid only while certified conditions are maintained.', margin, y);
    y += 5;

    hr();

    // ── USE OF CERTIFICATION MARKS ───────────────────────────────
    checkPage(30);
    doc.setFontSize(13);
    doc.setFont(undefined, 'bold');
    doc.text('Use of Certification Marks', margin, y);
    y += 6;
    doc.setFontSize(9);
    doc.setFont(undefined, 'normal');
    doc.text('The certified entity is authorized to:', margin, y);
    y += 5;
    doc.text('• Display the C.A.S. certification tier listed above', margin + 4, y); y += 5;
    doc.text('• Use the phrase "Built for the Human Mind"', margin + 4, y); y += 6;
    const marksText = doc.splitTextToSize('All uses must conform to official C.A.S. branding and licensing guidelines. Misuse may result in revocation.', contentW);
    doc.text(marksText, margin, y);
    y += marksText.length * 4.5;

    hr();

    // ── LIMITATIONS AND DISCLAIMERS ──────────────────────────────
    checkPage(30);
    doc.setFontSize(13);
    doc.setFont(undefined, 'bold');
    doc.text('Limitations and Disclaimers', margin, y);
    y += 6;
    doc.setFontSize(9);
    doc.setFont(undefined, 'normal');
    const disclaimers = [
      'C.A.S. certification does not constitute regulatory compliance',
      'C.A.S. certification does not evaluate individual behavior or performance',
      'C.A.S. certification does not guarantee outcomes beyond cognitive safety design',
    ];
    disclaimers.forEach((d) => { checkPage(); doc.text(`• ${d}`, margin + 4, y); y += 5; });

    hr();

    // ── AUTHORIZED SIGNATURES ────────────────────────────────────
    checkPage(60);
    doc.setFontSize(13);
    doc.setFont(undefined, 'bold');
    doc.text('Authorized Signatures', margin, y);
    y += 8;

    doc.setFontSize(9);
    const sigFields = [
      ['C.A.S. Accredited Assessor Name', assessment.assessor_email || '___________________________'],
      ['Assessor ID', '___________________________'],
      ['Signature', '___________________________'],
      ['Date', assessment.certification_issued_at ? new Date(assessment.certification_issued_at).toLocaleDateString() : '___________________________'],
    ];
    sigFields.forEach(([label, value]) => {
      checkPage();
      doc.setFont(undefined, 'bold');
      doc.text(`${label}:`, margin, y);
      doc.setFont(undefined, 'normal');
      doc.text(value, margin + 70, y);
      y += 8;
    });

    y += 4;
    doc.setFont(undefined, 'bold');
    doc.text('C.A.S. Authority (or Designee):', margin, y); y += 8;
    doc.text('Signature:', margin, y); y += 8;
    doc.text('Date:', margin, y);
    doc.setFont(undefined, 'normal');
    doc.text('___________________________', margin + 70, y);
    y += 10;

    hr();

    // ── CLOSING STATEMENT ────────────────────────────────────────
    checkPage(40);
    doc.setFontSize(13);
    doc.setFont(undefined, 'bold');
    doc.text('Certification Statement', margin, y);
    y += 7;

    doc.setFontSize(9);
    doc.setFont(undefined, 'italic');
    // Left bar
    doc.setFillColor(30, 41, 80);
    doc.rect(margin, y - 1, 2, 26, 'F');
    const closingText = doc.splitTextToSize(
      'This certification confirms that the assessed environment meets the requirements of the Cognitive Attentional Standard within the defined scope and timeframe. C.A.S. certification reflects institutional design choices, not individual performance.',
      contentW - 6
    );
    doc.text(closingText, margin + 5, y);
    y += closingText.length * 4.5 + 5;

    // Add the C.A.S. methodology statement
    doc.setFontSize(8);
    doc.setFont(undefined, 'normal');
    const casStatement = doc.splitTextToSize(
      'This report was generated using the Cognitive Attentional Standards (C.A.S.), an active, operational evaluation system implemented as software and developed by Delante Clark to measure attention harm across digital environments (Clark, 2026). All data is derived from official ASM observation runs, C.A.S. assessments, and API evaluations conducted under the Attention Safeguard Model program.',
      contentW - 6
    );
    doc.text(casStatement, margin + 5, y);
    y += casStatement.length * 3.8 + 2;

    // ── METHODOLOGY DISCLAIMER ────────────────────────────────────
    checkPage(20);
    doc.setFontSize(8);
    doc.setFont(undefined, 'normal');
    const methodologyText = doc.splitTextToSize(
      'This report was generated using the Cognitive Attentional Standards (C.A.S.), an active, operational evaluation system implemented as software and developed by Delante Clark to measure attention harm across digital environments (Clark, 2026). All data is derived from official ASM observation runs, C.A.S. assessments, and API evaluations conducted under the Attention Safeguard Model program.',
      contentW - 6
    );
    doc.text(methodologyText, margin + 5, y);
    y += methodologyText.length * 3.8 + 2;

    // ── FOOTER ───────────────────────────────────────────────────
    doc.setFillColor(30, 41, 80);
    doc.rect(0, pageH - 18, pageW, 18, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(8);
    doc.setFont(undefined, 'bold');
    doc.text('C.A.S. Certification Statement', margin, pageH - 11);
    doc.setFont(undefined, 'normal');
    doc.text('Built on The Attention Safeguard Models (ASM)   |   Created and developed by Delante Clark', margin, pageH - 6);

    const pdfBytes = doc.output('arraybuffer');

    return new Response(pdfBytes, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="C.A.S.-Certification-Statement.pdf"`,
      },
    });
  } catch (error) {
    console.error('Certification PDF error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});