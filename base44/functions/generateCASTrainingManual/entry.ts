import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';
import { jsPDF } from 'npm:jspdf@4.0.0';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();

    if (!user) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    let y = 20;

    const checkPage = (needed = 10) => {
      if (y + needed > pageHeight - 20) {
        doc.addPage();
        y = 20;
      }
    };

    const addText = (text, size = 11, style = 'normal', color = [30, 30, 30]) => {
      doc.setFont('helvetica', style);
      doc.setFontSize(size);
      doc.setTextColor(...color);
      const lines = doc.splitTextToSize(text, pageWidth - 40);
      checkPage(lines.length * size * 0.38 + 4);
      doc.text(lines, 20, y);
      y += lines.length * (size * 0.38) + 3;
    };

    const addH1 = (text) => {
      checkPage(14);
      y += 4;
      doc.setFillColor(20, 30, 80);
      doc.rect(0, y - 7, pageWidth, 12, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.setTextColor(255, 255, 255);
      doc.text(text, 20, y + 1);
      y += 10;
      doc.setTextColor(30, 30, 30);
    };

    const addH2 = (text) => {
      checkPage(10);
      y += 3;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.setTextColor(20, 30, 120);
      doc.text(text, 20, y);
      y += 7;
      doc.setTextColor(30, 30, 30);
    };

    const addStep = (number, title, body) => {
      checkPage(20);
      y += 2;
      // Step bubble
      doc.setFillColor(20, 30, 120);
      doc.circle(25, y, 4, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(255, 255, 255);
      doc.text(String(number), 25, y + 1, { align: 'center' });
      // Step title
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(20, 30, 80);
      doc.text(title, 33, y + 1);
      y += 7;
      doc.setTextColor(30, 30, 30);
      // Body lines
      const lines = doc.splitTextToSize(body, pageWidth - 50);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      lines.forEach(line => {
        checkPage(5);
        doc.text(line, 33, y);
        y += 5;
      });
      y += 2;
    };

    const addTip = (text) => {
      checkPage(14);
      y += 2;
      doc.setFillColor(255, 248, 220);
      doc.setDrawColor(230, 180, 0);
      const lines = doc.splitTextToSize('TIP: ' + text, pageWidth - 50);
      doc.roundedRect(20, y - 4, pageWidth - 40, lines.length * 5 + 8, 2, 2, 'FD');
      doc.setFont('helvetica', 'bolditalic');
      doc.setFontSize(10);
      doc.setTextColor(120, 80, 0);
      lines.forEach((line, i) => {
        doc.text(line, 25, y + i * 5);
      });
      y += lines.length * 5 + 8;
      doc.setTextColor(30, 30, 30);
    };

    const addWarning = (text) => {
      checkPage(14);
      y += 2;
      doc.setFillColor(255, 235, 235);
      doc.setDrawColor(200, 50, 50);
      const lines = doc.splitTextToSize('IMPORTANT: ' + text, pageWidth - 50);
      doc.roundedRect(20, y - 4, pageWidth - 40, lines.length * 5 + 8, 2, 2, 'FD');
      doc.setFont('helvetica', 'bolditalic');
      doc.setFontSize(10);
      doc.setTextColor(150, 30, 30);
      lines.forEach((line, i) => {
        doc.text(line, 25, y + i * 5);
      });
      y += lines.length * 5 + 8;
      doc.setTextColor(30, 30, 30);
    };

    // ── COVER PAGE ──────────────────────────────────────────────
    doc.setFillColor(10, 15, 60);
    doc.rect(0, 0, pageWidth, pageHeight, 'F');

    // Accent bar
    doc.setFillColor(80, 100, 220);
    doc.rect(0, pageHeight / 2 - 30, pageWidth, 3, 'F');
    doc.rect(0, pageHeight / 2 + 40, pageWidth, 3, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('COGNITIVE ATTENTIONAL STANDARDS', pageWidth / 2, pageHeight / 2 - 45, { align: 'center' });

    doc.setFontSize(34);
    doc.text('C.A.S. Platform', pageWidth / 2, pageHeight / 2 - 10, { align: 'center' });

    doc.setFontSize(22);
    doc.setTextColor(180, 200, 255);
    doc.text('Quick-Start Guide', pageWidth / 2, pageHeight / 2 + 10, { align: 'center' });

    doc.setFontSize(12);
    doc.setTextColor(140, 160, 220);
    doc.text('Everything you need to run your first assessment', pageWidth / 2, pageHeight / 2 + 25, { align: 'center' });

    doc.setFontSize(10);
    doc.setTextColor(100, 120, 180);
    doc.text('Research Beta v1.0', pageWidth / 2, pageHeight - 30, { align: 'center' });
    doc.text(`Generated: ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`, pageWidth / 2, pageHeight - 22, { align: 'center' });

    doc.addPage();
    y = 20;

    // ── WHAT IS THIS GUIDE? ──────────────────────────────────────
    addH1('What Is This Guide?');
    addText('This guide will walk you through running a C.A.S. assessment from start to finish. You do not need any technical background to follow along. Think of it like a recipe. We will tell you exactly what to do, one step at a time.');
    y += 4;
    addText('A C.A.S. assessment looks at a website or app and answers three simple questions:');
    y += 2;
    addText('  1.  How aggressively does it grab and hold your attention?');
    addText('  2.  Does it treat certain groups of people more unfairly than others?');
    addText('  3.  Does it give users any tools to protect themselves?');
    y += 4;
    addText('When you are done, the platform produces a score and a report. That is the whole goal.');

    // ── BEFORE YOU START ─────────────────────────────────────────
    doc.addPage();
    y = 20;
    addH1('Before You Start — What You Will Need');
    addText('Gather these four things before you begin. You do not need all of them right away, but having them ready will make things easier.');
    y += 4;
    addText('  1.  The name of the organization that owns the platform.');
    addText('  2.  The name of the specific product or system you are assessing (e.g., "TikTok mobile app" or "Example.com website").');
    addText('  3.  The web address (URL) of the platform.');
    addText('  4.  One or two documents about the platform, such as its Privacy Policy or Terms of Service. You can find these at the bottom of almost any website.');
    y += 6;
    addTip('You can find a Privacy Policy by scrolling to the very bottom of any website and looking for a link that says "Privacy Policy" or "Terms of Service."');

    // ── THE 5 STEPS ──────────────────────────────────────────────
    doc.addPage();
    y = 20;
    addH1('The 5 Steps to Complete an Assessment');
    addText('Follow these steps in order. Do not skip ahead — each step builds on the one before it.');

    y += 6;

    addStep(1, 'Create Your Assessment', 'Click New Assessment in the left sidebar. Fill in the organization name, the product name, the web address, and select the type of assessment. For most researchers, choose Research. When in doubt, choose Pilot. Click Save when done.');
    addTip('Keep your scope description simple. Write one or two sentences about what you are testing. Example: "I am assessing the TikTok mobile app, specifically its video feed and notification system."');

    addStep(2, 'Upload Your Evidence', 'Open the assessment you just created. Find the Evidence section. Upload any documents you gathered. Tag each file with the correct type: if you are working off design, upload a screenshot of the website. If you are working on policy or governance, upload the policy or law associated. If you are working off UX, upload a screenshot of the code or an actual survey you took from a user.');
    addTip('More evidence is always better, but even just a Privacy Policy is enough to get started. You can always add more later.');

    addStep(3, 'Run the Scoring', 'This is the heart of the assessment. You will score three areas: AEA (attention grabbing), AIS (fairness), and SPI (safety tools). For each one, look for the Auto-Score button and click it. The platform will do the work for you automatically.');
    addWarning('Only adjust the sliders manually if you are an expert and have a specific reason to override the auto-score. For everyone else, click Auto-Score and move on. Do not overthink it.');

    addStep(4, 'Complete the Social Impact Review (SIA)', 'After scoring, go to the SIA section. The platform will automatically flag any areas of concern based on your scores. Read through each flag and confirm it makes sense. If the platform looks low-risk, you may select Mode B (Exempt) to skip this section - but when in doubt, run the full review.');
    addTip('If you see an auto-generated SIA report, your job here is just to review and confirm it. You do not need to write anything from scratch.');

    addStep(5, 'Submit and Download Your Report', 'Once all sections show a green checkmark, click "Submit for Review." An administrator will review your work. Once approved, go to the Export Center in the sidebar and download your final report. You are done!');
    addTip('Check the Export Center for two report options: an APA Research Report for academic use, and a Technical Report with full raw data.');

    // ── QUICK REFERENCE ──────────────────────────────────────────
    doc.addPage();
    y = 20;
    addH1('Quick Reference — What Does Each Score Mean?');
    addText('You do not need to memorize these. The platform will interpret them for you. This is just for reference if you are curious.');

    y += 4;
    addH2('AEA — Attention Extraction Assessment');
    addText('Measures how aggressively the platform grabs your attention. A higher score means more harmful extraction. Think of it as: how hard is the platform working to keep you glued to your screen?');

    y += 2;
    addH2('AIS — Attention Impact on Structural Inequities');
    addText('Measures whether the platform affects certain groups (like children, low-income users, or racial minorities) more than others. A higher score means more disproportionate harm.');

    y += 2;
    addH2('SPI — Safeguard Presence Index');
    addText('Measures whether the platform gives users tools to protect themselves — like limits, timers, or the ability to turn off recommendations. A higher score here is a good thing. It means more safety features are present.');

    // ── CERTIFICATION TIERS ──────────────────────────────────────
    doc.addPage();
    y = 20;
    addH1('What Happens After? — Certification Tiers');
    addText('Once your assessment is approved, the platform is assigned one of four outcomes. Think of it like a restaurant health inspection score.');

    y += 6;

    const tiers = [
      { label: 'Platinum', emoji: '[Platinum]', color: [180, 150, 220], desc: 'The best possible outcome. The platform has very low attention extraction and strong user safety tools. Rare and impressive.' },
      { label: 'Gold', emoji: '[Gold]', color: [210, 170, 50], desc: 'Very good. The platform has moderate issues but handles them well. Most responsible platforms aim for this.' },
      { label: 'Silver', emoji: '[Silver]', color: [160, 170, 180], desc: 'Acceptable. There are some problems, but they are within a manageable range. Work is needed but the platform passes.' },
      { label: 'Does Not Meet Standard', emoji: '[!]', color: [200, 60, 60], desc: 'The platform failed. It poses too much risk to users. It must make changes before it can be certified.' },
    ];

    tiers.forEach(tier => {
      checkPage(20);
      doc.setFillColor(245, 245, 250);
      doc.setDrawColor(...tier.color);
      doc.roundedRect(20, y, pageWidth - 40, 18, 2, 2, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(...tier.color);
      doc.text(`${tier.emoji}  ${tier.label}`, 26, y + 7, { isInputVisual: false });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(60, 60, 60);
      const lines = doc.splitTextToSize(tier.desc, pageWidth - 60);
      lines.forEach((line, i) => doc.text(line, 26, y + 13 + i * 4));
      y += 22;
    });

    // ── COMMON QUESTIONS ─────────────────────────────────────────
    doc.addPage();
    y = 20;
    addH1('Common Questions');

    addH2('I submitted my assessment. Now what?');
    addText('Wait for an administrator to review it. You will receive a notification. If they send it back to you, read their comments, make the suggested changes, and resubmit. This is completely normal.');

    y += 2;
    addH2('What if auto-score gives me a result that seems wrong?');
    addText('Trust the auto-score unless you have a specific reason not to. If something looks off, add a note in the evidence section explaining what you observed, and an administrator will factor that in during review.');

    y += 2;
    addH2('Do I have to complete everything in one sitting?');
    addText('No. The platform saves your progress automatically. You can log out and come back at any time. Your assessment will be right where you left it.');

    y += 2;
    addH2('What if I make a mistake?');
    addText('Do not worry. You can edit your assessment at any time before you submit it. After submission, an administrator may return it to you for changes if needed. Nothing is permanent until the final certification is issued.');

    y += 2;
    addH2('Where do I find my final report?');
    addText('Once your assessment is approved, go to the "Export Center" in the left sidebar. Find your assessment in the list and click the download button next to it.');

    // ── PAGE NUMBERS ─────────────────────────────────────────────
    const totalPages = doc.internal.getNumberOfPages();
    for (let i = 2; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(160, 160, 160);
      doc.text(`C.A.S. Quick-Start Guide  |  Page ${i} of ${totalPages}`, pageWidth / 2, pageHeight - 8, { align: 'center' });
    }

    const pdfBytes = doc.output('arraybuffer');
    return new Response(pdfBytes, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="CAS_QuickStart_Guide.pdf"'
      }
    });

  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});