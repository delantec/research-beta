import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { jsPDF } from 'npm:jspdf@4.0.0';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Fetch all assessments and related data
    const assessments = await base44.asServiceRole.entities.Assessment.list();
    const scores = await base44.asServiceRole.entities.Score.list();
    const siaRecords = await base44.asServiceRole.entities.SIARecord.list();
    const asmRuns = await base44.asServiceRole.entities.ASMRun.list();

    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    let yPosition = 20;

    const addPage = () => {
      doc.addPage();
      yPosition = 20;
    };

    const addText = (text, fontSize = 12, fontStyle = 'normal', color = [0, 0, 0]) => {
      doc.setFont('helvetica', fontStyle);
      doc.setFontSize(fontSize);
      doc.setTextColor(...color);
      const lines = doc.splitTextToSize(text, pageWidth - 40);
      doc.text(lines, 20, yPosition);
      yPosition += lines.length * (fontSize * 0.35);
      if (yPosition > pageHeight - 20) addPage();
    };

    const addHeading = (text, level = 1) => {
      const sizes = { 1: 24, 2: 18, 3: 14 };
      addText(text, sizes[level], 'bold', [20, 20, 60]);
      yPosition += 5;
    };

    const addSubheading = (text) => {
      addText(text, 14, 'bold', [40, 40, 100]);
      yPosition += 3;
    };

    // COVER PAGE
    doc.setFillColor(20, 20, 60);
    doc.rect(0, 0, pageWidth, pageHeight, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(32);
    doc.text('CAS Training Manual', pageWidth / 2, pageHeight / 3, { align: 'center' });
    doc.setFontSize(16);
    doc.text('Cognitive Attentional Standards', pageWidth / 2, pageHeight / 2.5, { align: 'center' });
    doc.setFontSize(12);
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, pageWidth / 2, pageHeight - 40, { align: 'center' });
    addPage();

    // TABLE OF CONTENTS
    addHeading('Table of Contents');
    const tocItems = [
      '1. Introduction to CAS',
      '2. Framework Overview',
      '3. Assessment Types',
      '4. Scoring System (AEA, AIS, SPI)',
      '5. Certification Tiers',
      '6. Social Impact Assessment (SIA)',
      '7. Attention Safeguard Model (ASM)',
      '8. Platform Assessment Guide',
      '9. Remediation Recommendations',
      '10. Appendix: System Statistics'
    ];
    tocItems.forEach(item => {
      addText(item, 11);
    });

    // SECTION 1: INTRODUCTION
    addPage();
    addHeading('1. Introduction to CAS');
    addText('The Cognitive Attentional Standards (CAS) represent a comprehensive framework for assessing and certifying digital platforms based on their attention extraction mechanisms and potential for psychological harm. This manual provides complete guidance on using the CAS platform for evaluating websites, applications, and social media services.');

    addSubheading('Purpose');
    addText('CAS assessments measure how platforms engage user attention, identify harm pathways, and establish certification standards for safe digital design.');

    addSubheading('Key Objectives');
    addText('• Quantify attention extraction pressure');
    addText('• Identify vulnerable populations at risk');
    addText('• Provide actionable remediation pathways');
    addText('• Certify platforms meeting safety thresholds');

    // SECTION 2: FRAMEWORK OVERVIEW
    addPage();
    addHeading('2. Framework Overview');
    addText('CAS comprises three integrated assessment domains:');

    addSubheading('AEA (Attention Extraction Assessment)');
    addText('Measures direct attention capture mechanisms including content frequency, algorithmic amplification, and emotional salience. Quantifies raw exposure to attention-extracting design patterns.');

    addSubheading('AIS (Attention Impact on Structural Inequities)');
    addText('Evaluates how attention mechanisms disproportionately affect marginalized communities. Identifies design patterns that amplify existing social inequities.');

    addSubheading('SPI (Safeguard Presence Index)');
    addText('Assesses presence of protective mechanisms including rate limiting, cooling-off periods, attention awareness tools, and user control features.');

    // SECTION 3: ASSESSMENT TYPES
    addPage();
    addHeading('3. Assessment Types');

    addSubheading('Pilot Assessment');
    addText('Initial evaluation of a new platform with limited scope. Used for preliminary evaluation and baseline establishment.');

    addSubheading('Certification Assessment');
    addText('Full comprehensive evaluation targeting certification tier eligibility. Includes complete scoring and remediation pathways.');

    addSubheading('Reassessment');
    addText('Follow-up evaluation of previously certified platforms. Documents improvements or degradation over time.');

    addSubheading('Research Assessment');
    addText('Academic or investigative assessment conducted by external researchers. Provides detailed analysis for publication and regulatory documentation.');

    // SECTION 4: SCORING SYSTEM
    addPage();
    addHeading('4. Scoring System (AEA, AIS, SPI)');
    
    addSubheading('AEA Scoring');
    addText('Range: 0-5 points per question, typically 8-10 questions = 0-50 max');
    addText('Lower scores indicate more harmful attention extraction');
    addText('High scores (>3.5) indicate critical exposure requiring remediation');

    addSubheading('AIS Scoring');
    addText('Range: 0-5 points per question, typically 7 questions = 0-35 max');
    addText('Evaluates impacts on: Age, Race/ethnicity, Gender, Disability, Socioeconomic status');
    addText('Scores >25 indicate significant structural inequity risks');

    addSubheading('SPI Scoring');
    addText('Range: 0-5 points per question, typically 3-4 questions = 0-20 max');
    addText('Assesses safeguard presence and effectiveness');
    addText('Minimum score of 7 required for baseline certification');

    addSubheading('Tier Thresholds');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    yPosition += 5;
    const tierData = [
      ['Tier', 'AEA Cap', 'AIS Min', 'SPI Min'],
      ['Bronze', 'No limit', '0', '0'],
      ['Silver', '≤1.5', '≥10', '≥7'],
      ['Gold', '≤2.5', '≥18', '≥10'],
      ['Platinum', '≤3.5', '≥22', '≥13']
    ];
    const colWidths = [40, 40, 40, 40];
    let tableX = 20;
    tierData.forEach((row, rowIdx) => {
      const isBold = rowIdx === 0;
      doc.setFont('helvetica', isBold ? 'bold' : 'normal');
      if (isBold) {
        doc.setFillColor(50, 50, 100);
        doc.setTextColor(255, 255, 255);
      } else {
        doc.setFillColor(240, 240, 240);
        doc.setTextColor(0, 0, 0);
      }
      let colX = tableX;
      row.forEach((cell, colIdx) => {
        if (isBold) {
          doc.rect(colX, yPosition, colWidths[colIdx], 8, 'F');
        }
        doc.text(cell, colX + 2, yPosition + 5, { maxWidth: colWidths[colIdx] - 4 });
        colX += colWidths[colIdx];
      });
      yPosition += 8;
    });
    yPosition += 5;

    // SECTION 5: CERTIFICATION TIERS
    addPage();
    addHeading('5. Certification Tiers');

    addSubheading('🏆 Platinum Tier');
    addText('Highest attentional safety standard. Demonstrates exemplary design with minimal harmful extraction. AEA ≤3.5, AIS ≥22, SPI ≥13.');

    addSubheading('🥇 Gold Tier');
    addText('Strong attentional standard with effective safeguards present. Moderate extraction pressure. AEA ≤2.5, AIS ≥18, SPI ≥10.');

    addSubheading('🥈 Silver Tier');
    addText('Meets minimum safety requirements. Some harm identified but within acceptable risk threshold. AEA ≤1.5, AIS ≥10, SPI ≥7.');

    addSubheading('⚠️ Does Not Meet Standard');
    addText('Platform poses significant regulatory risk. AEA >3.5 OR SPI <7 OR combined critical failure. Requires mandatory remediation before certification.');

    // SECTION 6: SOCIAL IMPACT ASSESSMENT (SIA)
    addPage();
    addHeading('6. Social Impact Assessment (SIA)');

    addText('SIA identifies specific harm pathways for vulnerable populations. It operates in two modes:');

    addSubheading('Mode A: Include SIA');
    addText('Full comprehensive SIA performed. Identifies Attention-Impacting Outcomes (AIO), Digital Divide Impacts (DDIO), and Racialized Structural Impacts (RSIO).');

    addSubheading('Mode B: Exempt SIA');
    addText('SIA exempted for low-risk assessments. Requires Attestation of Equivalence Review (AER) documentation justifying exemption.');

    addSubheading('SIA Finding Categories');
    addText('• AIO (Attention-Impacting Outcomes): Effects on cognitive development, particularly children');
    addText('• DDIO (Digital Divide Impact Overlay): Impacts on digital access disparities');
    addText('• RSIO (Racialized Structural Impact Overlay): Racial discrimination and hate amplification');
    addText('• HPA (Harm Pathway Attribution): Specific design mechanisms causing harms');
    addText('• TRE (Technical Remediation Entry): Actionable fixes categorized by remediation level');

    // SECTION 7: ATTENTION SAFEGUARD MODEL (ASM)
    addPage();
    addHeading('7. Attention Safeguard Model (ASM)');

    addText('ASM measures emergent adaptive behaviors users develop in response to extraction pressure. Higher ASM scores indicate better attention regulation.');

    addSubheading('API (Attention Pressure Index)');
    addText('Measures platform-level attention extraction. Range: 0-100.');
    addText('Formula: Content frequency × Algorithmic amplification × Emotional salience + Feedback loops');
    addText(`
API Risk Levels:
• <25: Low pressure
• 25-50: Moderate pressure  
• 50-75: High pressure
• >75: Critical pressure
    `);

    addSubheading('ASM Score Calculation');
    addText('Based on API, safeguard activation, volatility, and user recovery capacity. Range: 0-100 where higher = safer.');

    addSubheading('Platform Baseline Metrics');
    const platformMetrics = [
      ['Platform', 'Content Freq', 'Algo Amp', 'Emotional', 'Engagement', 'Feedback'],
      ['TikTok', '90', '9.5', '8', '9.5', '9'],
      ['X', '72', '7.5', '7', '8.5', '8'],
      ['Instagram', '45', '8', '6.5', '7', '7'],
      ['Twitch', '85', '8.5', '7.5', '8', '8.5'],
      ['Reddit', '60', '5', '6', '6', '7.5'],
      ['YouTube', '20', '7', '5.5', '5', '6'],
    ];
    const platformColWidths = [30, 28, 28, 28, 28, 28];
    let platformTableX = 20;
    platformMetrics.forEach((row, rowIdx) => {
      const isBold = rowIdx === 0;
      doc.setFont('helvetica', isBold ? 'bold' : 'normal');
      doc.setFontSize(9);
      if (isBold) {
        doc.setFillColor(50, 50, 100);
        doc.setTextColor(255, 255, 255);
      } else {
        doc.setFillColor(240, 240, 240);
        doc.setTextColor(0, 0, 0);
      }
      let colX = platformTableX;
      row.forEach((cell, colIdx) => {
        if (isBold) {
          doc.rect(colX, yPosition, platformColWidths[colIdx], 7, 'F');
        }
        doc.text(cell, colX + 1, yPosition + 4, { maxWidth: platformColWidths[colIdx] - 2 });
        colX += platformColWidths[colIdx];
      });
      yPosition += 7;
    });
    yPosition += 5;

    // SECTION 8: PLATFORM ASSESSMENT GUIDE
    addPage();
    addHeading('8. Platform Assessment Guide');

    addSubheading('Step 1: Intake & Scope Definition');
    addText('• Define assessment type (Pilot, Certification, Reassessment, Research)');
    addText('• Identify system components in and out of scope');
    addText('• Assign qualified assessor');
    addText('• Establish assessment timeline');

    addSubheading('Step 2: Evidence Collection');
    addText('• Upload policy documentation');
    addText('• Provide UX/interaction evidence');
    addText('• Include governance and structural documentation');
    addText('• Submit design and technical specifications');

    addSubheading('Step 3: Scoring');
    addText('• Complete AEA assessment (8-10 questions)');
    addText('• Complete AIS assessment (7 questions per affected group)');
    addText('• Complete SPI assessment (3-4 questions)');
    addText('• Identify all harm pathways for SIA');

    addSubheading('Step 4: SIA Analysis');
    addText('• Document AIO, DDIO, and RSIO findings');
    addText('• Map harms to design mechanisms (HPA)');
    addText('• Assign remediation pathways (TRE L1/L2/L3)');
    addText('• Generate technical remediation recommendations');

    // SECTION 9: REMEDIATION
    addPage();
    addHeading('9. Remediation Recommendations');

    addSubheading('TRE Remediation Levels');
    addText('• L1 (Technical): Software changes, algorithm adjustments, interface redesigns');
    addText('• L2 (Structural): Business model changes, governance restructuring');
    addText('• L3 (Institutional): Policy changes, regulatory engagement, industry standards');

    addSubheading('Common Remediation Pathways');
    addText('For High AEA Scores:');
    addText('  • Reduce algorithmic amplification of emotional content');
    addText('  • Implement content frequency caps');
    addText('  • Reduce recommendation system aggressiveness');

    addText('For High AIS Scores:');
    addText('  • Audit disparate impacts on vulnerable groups');
    addText('  • Implement algorithmic bias detection');
    addText('  • Increase transparency reporting');

    addText('For Low SPI Scores:');
    addText('  • Implement cooling-off periods');
    addText('  • Add attention awareness indicators');
    addText('  • Enable granular user controls');
    addText('  • Establish rate limiting');

    // SECTION 10: SYSTEM STATISTICS
    addPage();
    addHeading('10. Appendix: System Statistics');

    addSubheading('Assessment Summary');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    const totalAssessments = assessments.length;
    const certifiedCount = assessments.filter(a => ['certified', 'research_approved'].includes(a.status)).length;
    const pendingCount = assessments.filter(a => ['draft', 'intake_complete', 'in_review', 'scoring', 'pending_approval'].includes(a.status)).length;
    
    addText(`Total Assessments: ${totalAssessments}`);
    addText(`Certified: ${certifiedCount}`);
    addText(`Pending: ${pendingCount}`);
    addText(`Completion Rate: ${totalAssessments > 0 ? ((certifiedCount / totalAssessments) * 100).toFixed(1) : 0}%`);

    yPosition += 10;
    addSubheading('Score Distribution');
    const scoresByType = {
      AEA: scores.filter(s => s.form_type === 'AEA'),
      AIS: scores.filter(s => s.form_type === 'AIS'),
      SPI: scores.filter(s => s.form_type === 'SPI')
    };

    Object.entries(scoresByType).forEach(([type, typeScores]) => {
      if (typeScores.length > 0) {
        const totals = typeScores.map(s => s.total).filter(t => t !== null);
        const avg = totals.reduce((a, b) => a + b, 0) / totals.length;
        addText(`${type} - Average Score: ${avg.toFixed(2)}, Submissions: ${typeScores.length}`);
      }
    });

    yPosition += 10;
    addSubheading('SIA Records');
    addText(`Total SIA Records: ${siaRecords.length}`);
    addText(`Mode A (Full SIA): ${siaRecords.filter(r => r.mode === 'A_include').length}`);
    addText(`Mode B (Exempted): ${siaRecords.filter(r => r.mode === 'B_exempt').length}`);

    yPosition += 10;
    addSubheading('ASM Simulation Runs');
    addText(`Total ASM Runs: ${asmRuns.length}`);
    const activeRuns = asmRuns.filter(r => r.status === 'ACTIVE').length;
    addText(`Currently Active: ${activeRuns}`);

    // Save PDF
    const pdfBytes = doc.output('arraybuffer');
    return new Response(pdfBytes, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="CAS_Training_Manual.pdf"'
      }
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});