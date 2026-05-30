import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { jsPDF } from 'npm:jspdf@4.0.0';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { report } = body;
    if (!report) return Response.json({ error: 'No report data provided' }, { status: 400 });

    const doc = new jsPDF();
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = 20;
    const contentW = pageW - margin * 2;
    let y = 0;

    const checkPage = (needed = 15) => {
      if (y + needed > pageH - 15) { doc.addPage(); y = margin; }
    };

    const addText = (text, opts = {}) => {
      const { size = 9, bold = false, color = [30, 41, 59], indent = 0, lineH = null } = opts;
      doc.setFontSize(size);
      doc.setFont('helvetica', bold ? 'bold' : 'normal');
      doc.setTextColor(...color);
      const lh = lineH || (size * 0.5 + 2.5);
      const lines = doc.splitTextToSize(text, contentW - indent);
      checkPage(lines.length * lh + 2);
      doc.text(lines, margin + indent, y);
      y += lines.length * lh + 1;
    };

    const addHR = (color = [203, 213, 225]) => {
      checkPage(4);
      doc.setDrawColor(...color);
      doc.setLineWidth(0.3);
      doc.line(margin, y, pageW - margin, y);
      y += 5;
    };

    const addSectionHeader = (title, num) => {
      checkPage(14);
      doc.setFillColor(30, 41, 59);
      doc.rect(margin, y, contentW, 10, 'F');
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(255, 255, 255);
      doc.text(`${num}. ${title}`, margin + 3, y + 6.5);
      doc.setTextColor(0, 0, 0);
      y += 14;
    };

    // Risk color helper: returns [R,G,B]
    const riskRGB = (score) => {
      if (score >= 81) return [239, 68, 68];
      if (score >= 61) return [249, 115, 22];
      if (score >= 31) return [234, 179, 8];
      return [16, 185, 129];
    };

    const riskLabel = (score) => {
      if (score >= 81) return 'Severe';
      if (score >= 61) return 'High';
      if (score >= 31) return 'Moderate';
      return 'Low';
    };

    // Draw a horizontal bar: label, score, fill color
    const drawBar = (label, score, xStart, yPos, barMaxW = 100, height = 6) => {
      const rgb = riskRGB(score);
      const filledW = (score / 100) * barMaxW;

      // Label
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text(label, xStart, yPos + height * 0.75);

      // Track background
      doc.setFillColor(226, 232, 240);
      doc.roundedRect(xStart + 40, yPos, barMaxW, height, 2, 2, 'F');

      // Filled bar
      if (filledW > 0) {
        doc.setFillColor(...rgb);
        doc.roundedRect(xStart + 40, yPos, filledW, height, 2, 2, 'F');
      }

      // Score text
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...rgb);
      doc.text(`${score}`, xStart + 40 + barMaxW + 3, yPos + height * 0.75);

      // Risk tier badge
      const tier = riskLabel(score);
      doc.setFontSize(7);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text(tier, xStart + 40 + barMaxW + 14, yPos + height * 0.75);
    };

    // DSA pass/fail logic
    const profile = report.systemic_risk_profile || {};
    const irs = profile.information_risk ?? 0;
    const mrs = profile.manipulation_risk ?? 0;
    const uars = profile.autonomy_risk ?? 0;
    const sirs = profile.societal_impact ?? 0;
    const as_s = profile.addictiveness ?? 0;
    const total = report.total_risk_score ?? 0;
    const flags = report.compliance_flags || [];

    // DSA Article 34 compliance determination
    // PASS: total < 61 AND no category >= 75 AND no active flags
    // CONDITIONAL: total 31-60 OR 1 category 60-74 OR 1-2 flags
    // FAIL: total >= 61 OR any category >= 75 OR >= 3 flags
    const categorySevere = [irs, mrs, uars, sirs, as_s].filter(s => s >= 75).length;
    const categoryHigh = [irs, mrs, uars, sirs, as_s].filter(s => s >= 61).length;
    let dsaVerdict, dsaColor, dsaRationale;

    if (total >= 61 || categorySevere >= 1 || flags.length >= 3) {
      dsaVerdict = 'DOES NOT MEET DSA STANDARDS';
      dsaColor = [239, 68, 68];
      dsaRationale = total >= 61
        ? `The platform's Total Systemic Risk Score of ${total}/100 exceeds the DSA Article 34 threshold for high systemic risk platforms, triggering mandatory independent audit obligations.`
        : `${categorySevere} risk category(ies) scored ≥75, indicating severe domain-level systemic risk requiring immediate remediation under DSA Article 34(2).`;
    } else if (total >= 31 || categoryHigh >= 1 || flags.length >= 1) {
      dsaVerdict = 'CONDITIONALLY MEETS DSA STANDARDS';
      dsaColor = [234, 179, 8];
      dsaRationale = `The platform presents moderate-to-elevated systemic risk indicators (Total: ${total}/100). While below immediate enforcement thresholds, ${flags.length} compliance flag(s) and ${categoryHigh} high-risk domain(s) require documented mitigation measures and monitoring under DSA Article 34(3).`;
    } else {
      dsaVerdict = 'MEETS DSA STANDARDS';
      dsaColor = [16, 185, 129];
      dsaRationale = `The platform's Total Systemic Risk Score of ${total}/100 and all individual category scores fall within DSA-compliant thresholds. No active compliance flags detected. The platform demonstrates adequate safeguards against systemic risks as defined in DSA Article 34.`;
    }

    // ── COVER HEADER ──
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, pageW, 45, 'F');
    doc.setFillColor(79, 70, 229);
    doc.rect(0, 45, pageW, 2, 'F');

    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    doc.text('DSA Systemic Risk Assessment Report', margin, 18);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text('EU Digital Services Act — Article 34 Algorithmic Risk Evaluation', margin, 27);
    doc.setFontSize(8);
    const fmtET = (ts) => new Date(ts || Date.now()).toLocaleString('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const generatedTime = fmtET(report.timestamp);
    doc.text(`Platform: ${report.platform}   |   Generated: ${generatedTime}   |   Audit Ready: ${report.audit_ready ? 'Yes' : 'No'}`, margin, 36);
    doc.setTextColor(0, 0, 0);
    y = 55;

    // ── DSA VERDICT BANNER ──
    checkPage(30);
    doc.setFillColor(...dsaColor.map(c => Math.min(255, c + 170))); // light tint
    doc.setDrawColor(...dsaColor);
    doc.setLineWidth(0.8);
    doc.rect(margin, y, contentW, 22, 'FD');
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...dsaColor);
    doc.text(dsaVerdict, margin + 4, y + 9);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    const ratLines = doc.splitTextToSize(dsaRationale, contentW - 8);
    doc.text(ratLines, margin + 4, y + 15);
    y += 28;

    // ── 1. PLATFORM SUMMARY ──
    addSectionHeader('PLATFORM SUMMARY', '1');

    // Score card: big number
    checkPage(35);
    doc.setFillColor(248, 250, 252);
    doc.rect(margin, y, contentW, 28, 'F');
    doc.setFillColor(...riskRGB(total));
    doc.rect(margin, y, 4, 28, 'F');

    doc.setFontSize(36);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...riskRGB(total));
    doc.text(String(total), margin + 10, y + 19);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text('/ 100  Total Systemic Risk Score', margin + 34, y + 12);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...riskRGB(total));
    doc.text(report.risk_classification || '—', margin + 34, y + 22);

    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(`Platform: ${report.platform}`, margin + 120, y + 10);
    doc.text(`Timestamp: ${report.timestamp ? fmtET(report.timestamp) : 'N/A'}`, margin + 120, y + 17);
    doc.text(`Compliance Flags: ${flags.length}`, margin + 120, y + 24);
    y += 34;

    addText('Platform Details:', { bold: true, size: 9 });
    addText(`Platform assessed: ${report.platform}`, { indent: 4 });
    addText(`Assessment timestamp: ${report.timestamp ? fmtET(report.timestamp) : 'N/A'}`, { indent: 4 });
    addText(`Audit ready: ${report.audit_ready ? 'Yes' : 'No'}`, { indent: 4 });
    if (report.snapshot_label) addText(`Snapshot label: ${report.snapshot_label}`, { indent: 4 });
    y += 4;

    // ── 2. RISK SCORE BREAKDOWN ──
    addSectionHeader('RISK CATEGORY BREAKDOWN', '2');

    // Bar chart (drawn with primitives)
    checkPage(75);
    const barData = [
      { label: 'IRS — Information Risk', score: irs, fullName: 'Information Risk Score (IRS)' },
      { label: 'MRS — Manipulation Risk', score: mrs, fullName: 'Manipulation Risk Score (MRS)' },
      { label: 'UARS — Autonomy Risk', score: uars, fullName: 'User Autonomy Risk Score (UARS)' },
      { label: 'SIRS — Societal Impact', score: sirs, fullName: 'Societal Impact Risk Score (SIRS)' },
      { label: 'AS — Addictiveness', score: as_s, fullName: 'Addictiveness Score (AS)' },
    ];

    // Chart title
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text('Risk Score Bar Chart', margin, y);
    y += 5;

    // Y-axis labels
    const chartLeft = margin + 50;
    const chartW = contentW - 55;
    const chartH = 50;
    const chartTop = y;

    // Background
    doc.setFillColor(248, 250, 252);
    doc.rect(chartLeft, chartTop, chartW, chartH, 'F');

    // Grid lines at 0, 25, 50, 75, 100
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    [0, 25, 50, 75, 100].forEach(val => {
      const xPos = chartLeft + (val / 100) * chartW;
      doc.line(xPos, chartTop, xPos, chartTop + chartH);
      doc.setFontSize(6);
      doc.setTextColor(148, 163, 184);
      doc.text(String(val), xPos - 2, chartTop + chartH + 4);
    });

    // Bars
    const barH = 7;
    const barSpacing = (chartH - barData.length * barH) / (barData.length + 1);
    barData.forEach((b, i) => {
      const barY = chartTop + barSpacing * (i + 1) + barH * i;
      const filledW = (b.score / 100) * chartW;

      // Label
      doc.setFontSize(7);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text(b.label, margin, barY + barH * 0.75);

      // Bar track
      doc.setFillColor(226, 232, 240);
      doc.roundedRect(chartLeft, barY, chartW, barH, 2, 2, 'F');

      // Filled
      if (filledW > 0) {
        doc.setFillColor(...riskRGB(b.score));
        doc.roundedRect(chartLeft, barY, filledW, barH, 2, 2, 'F');
      }

      // Score
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...riskRGB(b.score));
      doc.text(`${b.score}`, chartLeft + chartW + 2, barY + barH * 0.75);
    });
    y = chartTop + chartH + 10;

    // Score table
    checkPage(40);
    // Table header
    doc.setFillColor(30, 41, 59);
    doc.rect(margin, y, contentW, 8, 'F');
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    doc.text('Category', margin + 3, y + 5.5);
    doc.text('Score', margin + 95, y + 5.5);
    doc.text('Risk Level', margin + 115, y + 5.5);
    doc.text('DSA Threshold', margin + 145, y + 5.5);
    y += 9;

    barData.forEach((b, i) => {
      checkPage(9);
      if (i % 2 === 0) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y - 1, contentW, 8, 'F');
      }
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(30, 41, 59);
      doc.text(b.fullName, margin + 3, y + 5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...riskRGB(b.score));
      doc.text(String(b.score), margin + 98, y + 5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text(riskLabel(b.score), margin + 115, y + 5);
      // DSA threshold guidance
      const threshLabel = b.score >= 75 ? '⚠ Exceeds Severe' : b.score >= 61 ? '⚠ Exceeds High' : b.score >= 31 ? '⚠ Moderate' : '✓ Within Limits';
      doc.setTextColor(b.score >= 61 ? 239 : b.score >= 31 ? 180 : 16, b.score >= 61 ? 68 : b.score >= 31 ? 100 : 185, b.score >= 61 ? 68 : b.score >= 31 ? 8 : 129);
      doc.text(threshLabel, margin + 145, y + 5);
      y += 8;
    });

    // Overall row
    checkPage(10);
    doc.setFillColor(30, 41, 59);
    doc.rect(margin, y, contentW, 9, 'F');
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    doc.text('TOTAL SYSTEMIC RISK', margin + 3, y + 6);
    doc.setTextColor(...riskRGB(total).map(c => Math.min(255, c + 80)));
    doc.text(String(total), margin + 95, y + 6);
    doc.setTextColor(200, 200, 200);
    doc.text(report.risk_classification || '—', margin + 115, y + 6);
    y += 14;

    // ── 3. DSA PASS/FAIL ANALYSIS ──
    addSectionHeader('DSA ARTICLE 34 COMPLIANCE ANALYSIS', '3');

    // Verdict box
    checkPage(20);
    doc.setFillColor(...dsaColor.map(c => Math.min(255, c + 170)));
    doc.setDrawColor(...dsaColor);
    doc.setLineWidth(0.5);
    doc.rect(margin, y, contentW, 14, 'FD');
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...dsaColor);
    doc.text(`Verdict: ${dsaVerdict}`, margin + 4, y + 9);
    y += 18;

    addText('Assessment Rationale:', { bold: true });
    addText(dsaRationale, { indent: 4, color: [51, 65, 85] });
    y += 3;

    // DSA scoring thresholds explanation
    addText('DSA Article 34 Compliance Thresholds Applied:', { bold: true });
    const thresholds = [
      ['Total Score < 31 + No high categories + No flags', '→ MEETS DSA STANDARDS', [16, 185, 129]],
      ['Total Score 31–60 OR 1+ high categories OR 1-2 flags', '→ CONDITIONALLY MEETS DSA STANDARDS', [234, 179, 8]],
      ['Total Score ≥ 61 OR any category ≥ 75 OR ≥ 3 flags', '→ DOES NOT MEET DSA STANDARDS', [239, 68, 68]],
    ];
    thresholds.forEach(([crit, verdict, col]) => {
      checkPage(10);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text(crit, margin + 4, y);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...col);
      doc.text(verdict, margin + 130, y);
      y += 6;
    });
    y += 4;

    // Per-category DSA analysis
    addText('Per-Category DSA Analysis:', { bold: true });
    barData.forEach(b => {
      checkPage(12);
      const col = riskRGB(b.score);
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...col);
      doc.text(`${b.fullName}: ${b.score}/100 — ${riskLabel(b.score)}`, margin + 4, y);
      y += 5;
      let catComment = '';
      if (b.score >= 75) catComment = `CRITICAL: Score of ${b.score} triggers mandatory DSA Article 34(2) audit obligation. Immediate structural remediation required.`;
      else if (b.score >= 61) catComment = `HIGH: Score of ${b.score} indicates high systemic risk in this domain. Platform must document mitigation measures under DSA Article 34.`;
      else if (b.score >= 31) catComment = `MODERATE: Score of ${b.score} falls within the DSA monitoring zone. Ongoing observation and reporting required under DSA Article 35.`;
      else catComment = `COMPLIANT: Score of ${b.score} is within DSA-acceptable thresholds. No immediate action required.`;
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      const lines = doc.splitTextToSize(catComment, contentW - 10);
      doc.text(lines, margin + 8, y);
      y += lines.length * 4.5 + 3;
    });
    y += 2;

    // ── 4. DETAILED NARRATIVES ──
    addSectionHeader('DETAILED RISK CATEGORY NARRATIVES', '4');

    const narratives = [
      {
        title: 'Information Risk Score (IRS)',
        score: irs,
        weight: '25% of total',
        formula: 'Virality Rate (35%) + Amplification Bias (40%) + Exposure Skew (25%)',
        detail: `The IRS measures the degree to which the platform's algorithmic systems accelerate information spread in ways that may distort public discourse. A score of ${irs}/100 indicates ${riskLabel(irs).toLowerCase()} information risk. ${
          irs >= 75 ? `At this critical level, the platform demonstrates extremely high virality rate, significant amplification bias, and severe exposure skew. Under DSA Article 34(1)(a), this constitutes a major systemic risk requiring immediate mitigation. The platform's recommendation systems are disproportionately amplifying select content at a rate that threatens the integrity of public information access.` :
          irs >= 61 ? `This elevated score signals concerning levels of viral content spread and algorithmic amplification. The platform's content recommendation architecture creates significant information imbalances that may contribute to the dissemination of potentially harmful content at scale, triggering DSA Article 34 review obligations.` :
          irs >= 31 ? `Moderate information risk indicators suggest some degree of algorithmic amplification and content skew. While not at enforcement-level thresholds, the platform should review its recommendation diversity mechanisms and implement transparent amplification disclosures per DSA Article 27.` :
          `Information risk indicators are within acceptable parameters. The platform demonstrates a relatively balanced content distribution model with manageable virality and amplification characteristics consistent with DSA compliance standards.`
        }`
      },
      {
        title: 'Manipulation Risk Score (MRS)',
        score: mrs,
        weight: '25% of total',
        formula: 'Algorithmic Weight (40%) + Engagement Loop Strength (35%) + Recommendation Dependency (25%)',
        detail: `The MRS evaluates how heavily the platform relies on algorithmic engagement reinforcement mechanisms. A score of ${mrs}/100 represents ${riskLabel(mrs).toLowerCase()} manipulation risk. ${
          mrs >= 75 ? `This severe score indicates the platform's algorithms exert extreme influence over user content exposure, with strong engagement loop design and high recommendation dependency. Under DSA Article 34(1)(b), this constitutes a critical systemic risk related to the intentional or inadvertent manipulation of users through algorithmic means. Urgent structural review and independent audit are required.` :
          mrs >= 61 ? `High algorithmic weight and engagement loop strength at this level suggest the platform's recommendation systems significantly constrain user content diversity. The system design patterns raise serious concerns about intentional engagement maximization over user welfare, requiring documented risk mitigation under DSA Article 34.` :
          mrs >= 31 ? `Moderate manipulation risk indicators reveal meaningful algorithmic influence on user experience. The platform should enhance its algorithmic transparency reporting and user control mechanisms as required under DSA Articles 27 and 38.` :
          `Manipulation risk indicators fall within DSA-compliant thresholds. The platform's recommendation and engagement systems demonstrate appropriate balance between personalization and user autonomy.`
        }`
      },
      {
        title: 'User Autonomy Risk Score (UARS)',
        score: uars,
        weight: '20% of total',
        formula: 'Default Bias (30%) + Control Access (35%) + Opt-Out Barriers (35%)',
        detail: `The UARS assesses barriers users face when attempting to exercise control over their algorithmic experience. A score of ${uars}/100 indicates ${riskLabel(uars).toLowerCase()} autonomy risk. ${
          uars >= 75 ? `Critical autonomy impairment detected. The platform places severe barriers to user control, with high default bias, restricted control access, and significant opt-out friction. This directly violates the DSA Article 14 requirement for users to have meaningful control over their recommended content. Immediate UI/UX and algorithmic remediation required.` :
          uars >= 61 ? `Users face substantial challenges in modifying their algorithmic experience. High opt-out barriers and limited control access create conditions where users are systematically steered into algorithmically-dominated experiences without adequate means of resistance, raising serious DSA compliance concerns.` :
          uars >= 31 ? `Moderate autonomy constraints exist. The platform provides some control mechanisms but they may not be sufficiently accessible or effective. Platform should prioritize simplifying opt-out pathways and enhancing recommender system transparency per DSA Article 38.` :
          `User autonomy mechanisms are functioning within acceptable parameters. Users have reasonable access to controls and face minimal barriers to adjusting their algorithmic content experience.`
        }`
      },
      {
        title: 'Societal Impact Risk Score (SIRS)',
        score: sirs,
        weight: '20% of total',
        formula: 'Content Clustering (30%) + Echo Chamber Score (35%) + Exposure Divergence (35%)',
        detail: `The SIRS measures the platform's propensity to fragment public discourse through echo chamber formation and polarized content exposure. A score of ${sirs}/100 represents ${riskLabel(sirs).toLowerCase()} societal impact. ${
          sirs >= 75 ? `Severe societal fragmentation risk detected. Content clustering, echo chamber formation, and exposure divergence at this level constitute a major systemic risk to democratic discourse as defined in DSA Article 34(1)(c). The platform's algorithmic architecture is actively contributing to population-level information polarization, triggering mandatory independent audit requirements.` :
          sirs >= 61 ? `High societal impact risk indicates significant echo chamber dynamics and information siloing. The platform's recommendation systems are creating divergent information environments for different user groups, potentially exacerbating social divisions and undermining access to shared public information.` :
          sirs >= 31 ? `Moderate societal impact risk signals emerging polarization tendencies. Content clustering and echo chamber formation, while below critical thresholds, require monitoring and mitigation strategies including algorithmic diversity measures per DSA Article 34.` :
          `Societal impact indicators suggest relatively balanced information exposure across the user base. Echo chamber formation and content clustering are within manageable parameters consistent with DSA requirements.`
        }`
      },
      {
        title: 'Addictiveness Score (AS)',
        score: as_s,
        weight: '10% of total',
        formula: 'Scroll Trigger (25%) + Autoplay (25%) + Infinite Feed (25%) + Session Duration (25%)',
        detail: `The AS evaluates platform design features associated with compulsive use patterns. A score of ${as_s}/100 indicates ${riskLabel(as_s).toLowerCase()} addictiveness risk. ${
          as_s >= 75 ? `Critical addictiveness risk detected. The platform employs aggressive scroll triggers, persistent autoplay, infinite feed design, and session duration maximization techniques that create strong behavioral dependency patterns. Under DSA Article 34(1)(d), protection of minors and vulnerable users from addictive design is a core systemic risk concern requiring immediate remediation.` :
          as_s >= 61 ? `High addictiveness score reflects pervasive use of engagement-maximizing design patterns. The combination of autoplay, infinite scrolling, and engineered session extension creates conditions for compulsive use that disproportionately affects minors and users with impulse regulation challenges, warranting DSA Article 34 scrutiny.` :
          as_s >= 31 ? `Moderate addictiveness indicators suggest the presence of some compulsive use design patterns. The platform should review its autoplay defaults and infinite feed implementation against DSA requirements for age-appropriate design and vulnerable user protection.` :
          `Addictiveness indicators are within acceptable parameters. The platform's design does not demonstrate excessive reliance on compulsive engagement mechanisms relative to DSA standards.`
        }`
      }
    ];

    narratives.forEach(n => {
      checkPage(30);
      const col = riskRGB(n.score);

      // Category header bar
      doc.setFillColor(...col.map(c => Math.min(255, c + 190)));
      doc.setDrawColor(...col);
      doc.setLineWidth(0.3);
      doc.rect(margin, y, contentW, 9, 'FD');
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...col);
      doc.text(`${n.title}`, margin + 3, y + 6);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(80, 80, 80);
      doc.text(`Score: ${n.score}/100  |  ${riskLabel(n.score)} Risk  |  Weight: ${n.weight}`, margin + 100, y + 6);
      y += 12;

      // Inline mini-bar
      checkPage(12);
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text('Formula:', margin + 3, y);
      doc.setTextColor(71, 85, 105);
      const fLines = doc.splitTextToSize(n.formula, contentW - 25);
      doc.text(fLines, margin + 22, y);
      y += fLines.length * 4 + 2;

      // Visual bar
      const miniBarW = contentW - 10;
      doc.setFillColor(226, 232, 240);
      doc.roundedRect(margin + 3, y, miniBarW, 5, 1, 1, 'F');
      const fill = (n.score / 100) * miniBarW;
      if (fill > 0) {
        doc.setFillColor(...col);
        doc.roundedRect(margin + 3, y, fill, 5, 1, 1, 'F');
      }
      y += 9;

      // Narrative
      addText(n.detail, { indent: 4, color: [51, 65, 85], size: 8.5 });
      y += 4;
    });

    // ── 5. COMPLIANCE FLAGS ──
    addSectionHeader('COMPLIANCE FLAGS & VIOLATIONS', '5');

    if (flags.length === 0) {
      checkPage(12);
      doc.setFillColor(209, 250, 229);
      doc.setDrawColor(16, 185, 129);
      doc.setLineWidth(0.4);
      doc.rect(margin, y, contentW, 10, 'FD');
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(6, 95, 70);
      doc.text('✓  No compliance flags triggered. Platform is operating within DSA-compliant parameters.', margin + 4, y + 6.5);
      y += 14;
    } else {
      checkPage(12);
      doc.setFillColor(254, 242, 242);
      doc.setDrawColor(239, 68, 68);
      doc.setLineWidth(0.4);
      doc.rect(margin, y, contentW, 9, 'FD');
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(153, 27, 27);
      doc.text(`⚠  ${flags.length} Active Compliance Flag(s) — Immediate Review Required`, margin + 4, y + 6);
      y += 13;

      flags.forEach((flag, i) => {
        checkPage(20);
        doc.setFillColor(255, 251, 235);
        doc.setDrawColor(245, 158, 11);
        doc.setLineWidth(0.3);
        doc.rect(margin, y, contentW, 14, 'FD');
        doc.setFontSize(8.5);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(146, 64, 14);
        doc.text(`Flag ${i + 1}: ${flag}`, margin + 4, y + 5.5);

        let flagNarrative = '';
        if (flag.includes('amplification')) flagNarrative = 'DSA Article 34(1)(a): Platform must conduct risk assessment on information integrity and implement algorithmic safeguards.';
        else if (flag.includes('engagement')) flagNarrative = 'DSA Article 34(1)(b): Platform must document engagement loop design and demonstrate measures to prevent manipulation.';
        else if (flag.includes('autonomy')) flagNarrative = 'DSA Article 14 & 38: Platform must provide accessible recommender system opt-outs and user control mechanisms.';
        else if (flag.includes('polarisation') || flag.includes('societal')) flagNarrative = 'DSA Article 34(1)(c): Platform must assess and mitigate contribution to polarisation and fragmentation of public discourse.';
        else if (flag.includes('systemic risk')) flagNarrative = 'DSA Article 34 & 40: Platform-level risk triggers mandatory independent audit by DSA-designated third party.';
        else if (flag.includes('multi-domain')) flagNarrative = 'DSA Article 34(2): Multiple severe risk domains detected — immediate regulatory reporting and remediation plan required.';
        else flagNarrative = 'DSA Article 34: Review triggered — platform must document risk assessment findings and mitigation strategy.';

        doc.setFont('helvetica', 'normal');
        doc.setTextColor(92, 45, 15);
        const fL = doc.splitTextToSize(flagNarrative, contentW - 10);
        doc.text(fL, margin + 4, y + 10);
        y += 18;
      });
    }
    y += 4;

    // ── 6. RISK VARIABLE DETAILS (Heatmap table) ──
    if (report.raw_variables) {
      addSectionHeader('RAW RISK VARIABLES (HEATMAP DATA)', '6');

      let rawVars = {};
      try { rawVars = typeof report.raw_variables === 'string' ? JSON.parse(report.raw_variables) : report.raw_variables; } catch (_) {}

      const varGroups = [
        {
          group: 'Information Risk Variables',
          vars: [
            ['Virality Rate', rawVars.virality_rate, 'How rapidly content spreads across the platform (% of content achieving viral velocity)'],
            ['Amplification Bias', rawVars.amplification_bias, 'Degree to which the algorithm preferentially amplifies select content over others'],
            ['Exposure Skew', rawVars.exposure_skew, 'Concentration of impressions among a small percentage of content items'],
          ]
        },
        {
          group: 'Manipulation Risk Variables',
          vars: [
            ['Algorithmic Weight', rawVars.algorithmic_weight, 'Proportion of content exposure determined by algorithmic recommendation vs. user choice'],
            ['Engagement Loop Strength', rawVars.engagement_loop_strength, 'Intensity of behavioral feedback loops designed to maximize time-on-platform'],
            ['Recommendation Dependency', rawVars.recommendation_dependency, 'Degree to which users rely on algorithmically recommended vs. explicitly sought content'],
          ]
        },
        {
          group: 'User Autonomy Variables',
          vars: [
            ['Default Bias', rawVars.default_bias, 'Extent to which platform defaults favor algorithmic control over user preference'],
            ['Control Access', rawVars.control_access, 'Accessibility and effectiveness of user-facing algorithmic control mechanisms'],
            ['Opt-Out Barriers', rawVars.opt_out_barriers, 'Friction encountered when users attempt to reduce algorithmic control of their feed'],
          ]
        },
        {
          group: 'Societal Impact Variables',
          vars: [
            ['Content Clustering', rawVars.content_clustering, 'Degree of topical and ideological grouping in content recommendations'],
            ['Echo Chamber Score', rawVars.echo_chamber_score, 'Likelihood of users being exposed primarily to content reinforcing existing viewpoints'],
            ['Exposure Divergence', rawVars.exposure_divergence, 'Degree to which different user segments receive fundamentally different information environments'],
          ]
        },
        {
          group: 'Addictiveness Variables',
          vars: [
            ['Scroll Trigger', rawVars.scroll_trigger, 'Intensity of infinite scroll design patterns encouraging continued platform use'],
            ['Autoplay', rawVars.autoplay, 'Aggressiveness of auto-advancing content without explicit user action'],
            ['Infinite Feed', rawVars.infinite_feed, 'Depth and persistence of bottomless content queues'],
            ['Session Duration', rawVars.session_duration, 'Engineering applied to extend average user session length'],
          ]
        }
      ];

      varGroups.forEach(group => {
        checkPage(20);
        doc.setFontSize(8.5);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(79, 70, 229);
        doc.text(group.group, margin, y);
        y += 5;

        group.vars.forEach(([name, val, desc]) => {
          if (val === undefined || val === null) return;
          checkPage(12);
          const score = Number(val);
          const rgb = riskRGB(score);
          drawBar(name, score, margin + 4, y, contentW - 35);
          y += 9;
          doc.setFontSize(7);
          doc.setFont('helvetica', 'italic');
          doc.setTextColor(148, 163, 184);
          const dLines = doc.splitTextToSize(desc, contentW - 15);
          doc.text(dLines, margin + 10, y);
          y += dLines.length * 3.5 + 2;
        });
        y += 3;
      });
    }

    // ── 7. REGULATORY NOTE ──
    addSectionHeader('REGULATORY FRAMEWORK & OBLIGATIONS', '7');
    const regText = [
      ['DSA Article 34 — Systemic Risk Assessment', 'Very large online platforms (VLOPs) and search engines must conduct annual risk assessments covering systemic risks arising from their algorithmic systems, including risks to fundamental rights, public security, civic discourse, and minors.'],
      ['DSA Article 35 — Risk Mitigation Measures', 'Platforms must put in place reasonable, proportionate mitigation measures tailored to the systemic risks identified. These may include adapting their recommender systems, content moderation processes, or terms of service.'],
      ['DSA Article 40 — Independent Audit', 'Platforms that fail to meet DSA standards are subject to independent audit. Auditors assess whether the risk assessment is complete and whether mitigation measures are adequate and effective.'],
      ['DSA Article 27 — Recommender System Transparency', 'Platforms must publish clear information about the main parameters used in recommender systems and provide options to influence or switch off personalized recommendations.'],
      ['DSA Article 38 — Protection of Minors', 'Platforms must implement specific measures to protect minors from algorithmic systems that may exploit their vulnerabilities, including design features that promote compulsive use.'],
    ];

    regText.forEach(([title, text]) => {
      checkPage(20);
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(79, 70, 229);
      doc.text(title, margin, y);
      y += 5;
      addText(text, { indent: 4, color: [71, 85, 105], size: 8 });
      y += 3;
    });

    // Footer on all pages
    const totalPages = doc.internal.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      doc.setFillColor(15, 23, 42);
      doc.rect(0, pageH - 10, pageW, 10, 'F');
      doc.setFontSize(7);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(148, 163, 184);
      const footerDate = new Date(report.timestamp || Date.now()).toLocaleDateString('en-US', { timeZone: 'America/New_York' });
      doc.text(`DSA Risk Assessment Report — ${report.platform} — ${footerDate}`, margin, pageH - 3.5);
      doc.text(`Page ${p} / ${totalPages}`, pageW - 30, pageH - 3.5);
    }

    const pdfBytes = doc.output('arraybuffer');
    const pdfFile = new File([pdfBytes], `DSA_Risk_${report.platform}_${new Date().toISOString().slice(0,10)}.pdf`, { type: 'application/pdf' });
    const uploadResult = await base44.integrations.Core.UploadFile({ file: pdfFile });
    const fileUrl = uploadResult?.file_url || uploadResult?.url;
    if (!fileUrl) return Response.json({ error: 'Failed to upload PDF' }, { status: 500 });
    return Response.json({ fileUrl });

  } catch (error) {
    console.error('exportDSARiskPDF error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});