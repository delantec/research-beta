import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { jsPDF } from 'npm:jspdf@2.5.2';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { assessment_id } = await req.json();
    if (!assessment_id) return Response.json({ error: 'assessment_id required' }, { status: 400 });

    const list = await base44.entities.Assessment.filter({ id: assessment_id });
    if (!list || list.length === 0) return Response.json({ error: 'Assessment not found' }, { status: 404 });
    const a = list[0];

    let report = null;
    try { report = a.economic_impact_report ? JSON.parse(a.economic_impact_report) : null; } catch (_) {}
    if (!report) return Response.json({ error: 'No economic impact report on this assessment' }, { status: 400 });

    const analysis = report.analysis || {};
    const snap = report.impact_snapshot || {};
    const scores = report.scores || {};
    const inputs = report.inputs || {};

    const doc = new jsPDF({ unit: 'pt', format: 'letter' });
    const PAGE_W = doc.internal.pageSize.getWidth();
    const PAGE_H = doc.internal.pageSize.getHeight();
    const MARGIN = 50;
    const MAX_W = PAGE_W - MARGIN * 2;
    let y = MARGIN;

    const ensure = (need) => {
      if (y + need > PAGE_H - MARGIN) {
        doc.addPage();
        y = MARGIN;
      }
    };
    const heading = (text, size = 14) => {
      ensure(size + 14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(size);
      doc.setTextColor(20, 20, 40);
      doc.text(text, MARGIN, y);
      y += size + 6;
      doc.setDrawColor(200);
      doc.line(MARGIN, y, PAGE_W - MARGIN, y);
      y += 10;
    };
    const text = (str, opts = {}) => {
      if (str == null) return;
      const size = opts.size || 10;
      doc.setFont('helvetica', opts.bold ? 'bold' : 'normal');
      doc.setFontSize(size);
      doc.setTextColor(40, 40, 50);
      const lines = doc.splitTextToSize(String(str), MAX_W);
      for (const line of lines) {
        ensure(size + 4);
        doc.text(line, MARGIN, y);
        y += size + 4;
      }
    };
    const spacer = (h = 8) => { y += h; };
    const fmtUSD = (n) => {
      const v = Number(n);
      if (!Number.isFinite(v)) return '—';
      return v.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
    };

    // Cover
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(20, 90, 60);
    doc.text('Economic Impact Analysis', MARGIN, y);
    y += 26;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(90, 90, 110);
    doc.text('C.A.S. Enterprise Platform Beta V1.0', MARGIN, y);
    y += 22;

    text(`Organization: ${a.organization_name || '—'}`, { bold: true, size: 11 });
    text(`System / Product: ${a.system_product_name || '—'}`, { size: 11 });
    if (report.generated_at) text(`Generated: ${new Date(report.generated_at).toLocaleString()}`, { size: 10 });
    text(`Report ID: ${a.id}`, { size: 9 });
    spacer(10);

    // Headline numbers
    heading('Projected Financial Loss');
    text(`Daily:     ${fmtUSD(snap.daily)}`, { bold: true });
    text(`Weekly:    ${fmtUSD(snap.weekly)}`);
    text(`Monthly:   ${fmtUSD(snap.monthly)}`);
    text(`Quarterly: ${fmtUSD(snap.quarterly)}`);
    text(`Annual:    ${fmtUSD(snap.annual)}`, { bold: true });
    spacer(4);
    if (snap.effectiveBounceRate != null)
      text(`Effective Bounce Rate: ${Number(snap.effectiveBounceRate).toFixed(2)}%`);
    if (snap.dailySuppressedConversions != null)
      text(`Daily Suppressed Conversions: ${Number(snap.dailySuppressedConversions).toFixed(2)}`);
    if (snap.dominant_loss) text(`Dominant Loss Vector: ${snap.dominant_loss}`);
    spacer();

    // Scores
    heading('C.A.S. Scores (0–100)');
    text(`AEA — Attention Equity Assessment: ${scores.aeaScore ?? '—'}`);
    text(`AIS — Algorithmic Inequity Score: ${scores.aisScore ?? '—'}`);
    text(`SPI — Social Pressure Index: ${scores.spiScore ?? '—'}`);
    text(`CCS — Composite Cognitive Standard (derived): ${scores.ccsScore ?? '—'}`);
    spacer();

    // Inputs
    heading('Traffic & Revenue Inputs');
    text(`Monthly Traffic: ${Number(inputs.monthlyTraffic || 0).toLocaleString()} visits`);
    text(`Avg Session Duration: ${inputs.avgSessionDuration ?? '—'} sec`);
    text(`Bounce Rate: ${inputs.bounceRate ?? '—'}%`);
    text(`Conversion Rate: ${inputs.conversionRate ?? '—'}%`);
    text(`Avg Revenue / Conversion: $${inputs.avgRevenuePerConversion ?? '—'}`);
    text(`Avg Hourly Wage: $${inputs.avgHourlyWage ?? '—'}`);
    spacer();

    // Confidence
    if (analysis.confidence_level) {
      heading('Confidence');
      text(`Level: ${analysis.confidence_level}`, { bold: true });
      if (analysis.confidence_rationale) text(analysis.confidence_rationale);
      spacer();
    }

    // Executive summary
    if (analysis.executive_summary) {
      heading('Executive Summary');
      text(analysis.executive_summary);
      spacer();
    }

    if (analysis.primary_driver_analysis) {
      heading('Primary Driver Analysis');
      text(analysis.primary_driver_analysis);
      spacer();
    }

    if (analysis.score_interaction_diagnosis) {
      heading('Score Interaction (AEA × AIS × SPI)');
      text(analysis.score_interaction_diagnosis);
      spacer();
    }

    if (analysis.traffic_mechanics_explanation) {
      heading('Traffic Mechanics');
      text(analysis.traffic_mechanics_explanation);
      spacer();
    }

    if (analysis.revenue_at_risk_breakdown) {
      heading('Revenue at Risk');
      const b = analysis.revenue_at_risk_breakdown;
      text(`Daily: ${b.daily}`);
      text(`Weekly: ${b.weekly}`);
      text(`Monthly: ${b.monthly}`);
      text(`Quarterly: ${b.quarterly}`);
      text(`Annual: ${b.annual}`, { bold: true });
      if (b.narrative) { spacer(4); text(b.narrative); }
      spacer();
    }

    if (Array.isArray(analysis.secondary_drivers) && analysis.secondary_drivers.length) {
      heading('Secondary Drivers');
      analysis.secondary_drivers.forEach((d, i) => text(`${i + 2}. ${d}`));
      spacer();
    }

    if (Array.isArray(analysis.remediation_priorities) && analysis.remediation_priorities.length) {
      heading('Remediation Priorities');
      analysis.remediation_priorities.forEach((p) => {
        text(`Priority ${p.priority}: ${p.action}`, { bold: true });
        if (p.target_score) text(`Target Score: ${p.target_score}`);
        if (p.expected_score_delta) text(`Expected Δ: ${p.expected_score_delta}`);
        if (p.projected_daily_recovery) text(`Projected Daily Recovery: ${p.projected_daily_recovery}`);
        if (p.implementation_horizon) text(`Horizon: ${p.implementation_horizon}`);
        if (p.rationale) text(`Rationale: ${p.rationale}`);
        spacer(4);
      });
    }

    if (analysis.regulatory_flag) {
      heading('Regulatory Exposure');
      text(analysis.regulatory_flag);
      spacer();
    }

    if (analysis.assumptions_and_limitations) {
      heading('Assumptions & Limitations');
      text(analysis.assumptions_and_limitations);
      spacer();
    }

    // Footer
    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(140, 140, 160);
      doc.text(`Economic Impact Analysis — Page ${i} of ${pageCount}`, MARGIN, PAGE_H - 25);
    }

    const pdfBytes = doc.output('arraybuffer');
    return new Response(pdfBytes, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="Economic-Impact-${assessment_id}.pdf"`,
      },
    });
  } catch (error) {
    console.error('[exportEconomicImpactPDF] error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});