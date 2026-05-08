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
    const evidence = await base44.entities.Evidence.filter({ assessment_id: assessmentId });
    const scores = await base44.entities.Score.filter({ assessment_id: assessmentId });
    const siaRecords = await base44.entities.SIARecord.filter({ assessment_id: assessmentId });

    const doc = new jsPDF();
    let y = 20;
    const pageWidth = doc.internal.pageSize.width;
    const pageHeight = doc.internal.pageSize.height;
    const margin = 20;
    const contentWidth = pageWidth - 2 * margin;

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

    const checkNewPage = (minHeight = 15) => {
      if (y + minHeight > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }
    };

    // Logo at top (fills page proportionally)
    if (logoBase64) {
      try {
        const logoMaxHeight = 35;
        const logoMaxWidth = contentWidth;
        doc.addImage(logoBase64, 'PNG', margin, y, logoMaxWidth, logoMaxHeight, undefined, 'FAST');
        y += logoMaxHeight + 5;
      } catch (_) { /* skip */ }
    }

    // Title
    doc.setFontSize(18);
    doc.setFont(undefined, 'bold');
    doc.text('CAS Assessment Report', margin, y);
    y += 10;

    // Organization and System Info
    doc.setFontSize(11);
    doc.setFont(undefined, 'normal');
    doc.text(`Organization: ${assessment.organization_name}`, margin, y);
    y += 7;
    doc.text(`System/Product: ${assessment.system_product_name}`, margin, y);
    y += 7;
    doc.text(`Type: ${assessment.system_type} · Assessment: ${assessment.assessment_type}`, margin, y);
    y += 10;

    // Assessment Details Section
    checkNewPage();
    doc.setFontSize(12);
    doc.setFont(undefined, 'bold');
    doc.text('Assessment Details', margin, y);
    y += 8;

    doc.setFontSize(10);
    doc.setFont(undefined, 'normal');
    const details = [
      ['Status', assessment.status.replace('_', ' ').toUpperCase()],
      ['Primary URL', assessment.primary_url],
      ['Liaison', `${assessment.liaison_name} (${assessment.liaison_email})`],
      ['Assessment Type', assessment.assessment_type],
      ['License Status', assessment.license_status],
    ];

    details.forEach(([label, value]) => {
      checkNewPage();
      doc.setFont(undefined, 'bold');
      doc.text(label, margin, y);
      doc.setFont(undefined, 'normal');
      const lines = doc.splitTextToSize(value || '—', contentWidth - 50);
      doc.text(lines, margin + 50, y);
      y += Math.max(7, lines.length * 4);
    });

    y += 5;

    // Scope Section
    checkNewPage();
    doc.setFontSize(12);
    doc.setFont(undefined, 'bold');
    doc.text('Scope', margin, y);
    y += 8;

    doc.setFontSize(10);
    doc.setFont(undefined, 'normal');
    const scopeText = doc.splitTextToSize(assessment.scope_description || '—', contentWidth);
    doc.text(scopeText, margin, y);
    y += Math.max(8, scopeText.length * 4);

    y += 5;

    // Included/Excluded Components
    checkNewPage();
    doc.text('Included Components:', margin, y);
    y += 6;
    const includedText = doc.splitTextToSize(assessment.included_components || '—', contentWidth);
    doc.text(includedText, margin + 5, y);
    y += Math.max(6, includedText.length * 4) + 3;

    doc.text('Excluded Components:', margin, y);
    y += 6;
    const excludedText = doc.splitTextToSize(assessment.excluded_components || '—', contentWidth);
    doc.text(excludedText, margin + 5, y);
    y += Math.max(6, excludedText.length * 4);

    y += 5;

    // Scores Section
    if (scores.length > 0) {
      checkNewPage(20);
      doc.setFontSize(12);
      doc.setFont(undefined, 'bold');
      doc.text('Assessment Scores', margin, y);
      y += 8;

      doc.setFontSize(10);
      scores.forEach((score) => {
        checkNewPage();
        doc.setFont(undefined, 'bold');
        doc.text(`${score.form_type} Score: ${score.total || 'N/A'}`, margin, y);
        y += 7;
        doc.setFont(undefined, 'normal');
        doc.text(`Assessor: ${score.assessor_email}`, margin + 5, y);
        y += 6;
        doc.text(`Date: ${new Date(score.saved_at).toLocaleDateString()}`, margin + 5, y);
        y += 7;
      });

      y += 3;
    }

    // SIA Records Section
    if (siaRecords.length > 0) {
      checkNewPage(20);
      doc.setFontSize(12);
      doc.setFont(undefined, 'bold');
      doc.text('Sociological Impact Assessment (SIA)', margin, y);
      y += 8;

      doc.setFontSize(10);
      siaRecords.forEach((sia) => {
        checkNewPage();
        doc.setFont(undefined, 'bold');
        doc.text(`SIA Mode: ${sia.mode === 'A_include' ? 'Include SIA' : 'Exempt SIA (AER)'}`, margin, y);
        y += 7;
        doc.setFont(undefined, 'normal');
        doc.text(`Status: ${sia.status}`, margin + 5, y);
        y += 6;
        doc.text(`Assessor: ${sia.assessor_email}`, margin + 5, y);
        y += 6;
        doc.text(`Date: ${new Date(sia.updated_date || sia.created_date).toLocaleDateString()}`, margin + 5, y);
        y += 7;

        // Parse and display flags if present
        try {
          if (sia.aio_findings) {
            const aioData = JSON.parse(sia.aio_findings);
            if (Array.isArray(aioData) && aioData.length > 0) {
              doc.text(`AIO Findings: ${aioData.length} identified`, margin + 8, y);
              y += 6;
            }
          }
          if (sia.ddio_flags) {
            const ddioData = JSON.parse(sia.ddio_flags);
            if (Array.isArray(ddioData) && ddioData.length > 0) {
              doc.text(`DDIO Flags: ${ddioData.length} identified`, margin + 8, y);
              y += 6;
            }
          }
          if (sia.rsio_flags) {
            const rsioData = JSON.parse(sia.rsio_flags);
            if (Array.isArray(rsioData) && rsioData.length > 0) {
              doc.text(`RSIO Flags: ${rsioData.length} identified`, margin + 8, y);
              y += 6;
            }
          }
        } catch (_) { /* skip parsing if JSON fails */ }

        y += 3;
      });

      y += 3;
    }

    // Evidence Section
    if (evidence.length > 0) {
      checkNewPage(20);
      doc.setFontSize(12);
      doc.setFont(undefined, 'bold');
      doc.text(`Evidence (${evidence.length} files)`, margin, y);
      y += 8;

      doc.setFontSize(9);
      evidence.forEach((ev) => {
        checkNewPage();
        doc.setFont(undefined, 'bold');
        const fileName = doc.splitTextToSize(ev.file_name, contentWidth - 40);
        doc.text(fileName, margin, y);
        y += Math.max(5, fileName.length * 3);

        doc.setFont(undefined, 'normal');
        doc.text(`Type: ${ev.evidence_type} · Domain: ${ev.cas_domain}`, margin + 3, y);
        y += 5;

        if (ev.assessor_notes) {
          const notes = doc.splitTextToSize(`Notes: ${ev.assessor_notes}`, contentWidth - 6);
          doc.text(notes, margin + 3, y);
          y += Math.max(5, notes.length * 3);
        }

        doc.text(`Uploaded: ${new Date(ev.uploaded_at).toLocaleDateString()}`, margin + 3, y);
        y += 7;
      });
    }

    // Footer
    y += 10;
    checkNewPage();
    doc.setFontSize(8);
    doc.setFont(undefined, 'normal');
    doc.text(`Generated: ${new Date().toLocaleString()}`, margin, y);
    doc.text(`Assessment ID: ${assessmentId}`, margin, y + 5);

    const pdfBytes = doc.output('arraybuffer');
    const blob = new Blob([pdfBytes], { type: 'application/pdf' });
    const fileUrl = URL.createObjectURL(blob);

    return Response.json({ fileUrl });
  } catch (error) {
    console.error('Error exporting assessment:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});