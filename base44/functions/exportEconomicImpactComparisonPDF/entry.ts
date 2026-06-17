import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import { jsPDF } from 'npm:jspdf@2.5.2';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { comparison_id } = await req.json();
    if (!comparison_id) {
      return Response.json({ error: 'comparison_id required' }, { status: 400 });
    }

    const list = await base44.entities.EconomicImpactComparison.filter({ id: comparison_id });
    if (!list || list.length === 0) {
      return Response.json({ error: 'Comparison not found' }, { status: 404 });
    }
    const c = list[0];

    let report = null;
    let platforms = [];
    try { report = c.comparison_report ? JSON.parse(c.comparison_report) : null; } catch (_) {}
    try { platforms = c.platforms_snapshot ? JSON.parse(c.platforms_snapshot) : []; } catch (_) {}

    const analysis = report?.analysis || {};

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
      return v.toLocaleString('en-US', {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 0,
      });
    };

    // Cover
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(70, 30, 110);
    doc.text('Economic Impact Comparison', MARGIN, y);
    y += 26;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(90, 90, 110);
    doc.text('C.A.S. Enterprise Platform Beta V1.0', MARGIN, y);
    y += 22;
    text(`Title: ${c.title || '—'}`, { bold: true, size: 12 });
    if (c.description) text(c.description);
    if (report?.generated_at)
      text(`Generated: ${new Date(report.generated_at).toLocaleString()}`, { size: 10 });
    text(`Platforms compared: ${platforms.length}`, { size: 10 });
    spacer(10);

    // Side-by-side numeric comparison
    heading('Side-by-Side Metrics');
    platforms.forEach((p, i) => {
      const s = p.impact_snapshot || {};
      const sc = p.scores || {};
      text(`${i + 1}. ${p.organization_name} — ${p.system_product_name}`, { bold: true });
      text(`   AEA: ${sc.aeaScore ?? '—'}  |  AIS: ${sc.aisScore ?? '—'}  |  SPI: ${sc.spiScore ?? '—'}`);
      text(`   Daily: ${fmtUSD(s.daily)}  |  Monthly: ${fmtUSD(s.monthly)}  |  Annual: ${fmtUSD(s.annual)}`);
      text(`   Effective Bounce: ${s.effectiveBounceRate != null ? Number(s.effectiveBounceRate).toFixed(2) + '%' : '—'}  |  Dominant: ${s.dominant_loss || '—'}`);
      spacer(4);
    });

    // Winners
    if (analysis.overall_winner) {
      heading('Overall Winner');
      text(analysis.overall_winner);
      spacer();
    }
    if (analysis.overall_loser) {
      heading('Overall Worst Performer');
      text(analysis.overall_loser);
      spacer();
    }

    if (Array.isArray(analysis.ranked_platforms) && analysis.ranked_platforms.length) {
      heading('Ranking');
      analysis.ranked_platforms.forEach((r) => {
        text(`#${r.rank}: ${r.name}`, { bold: true });
        if (r.rationale) text(r.rationale);
        spacer(4);
      });
    }

    if (analysis.category_winners) {
      heading('Category Winners');
      Object.entries(analysis.category_winners).forEach(([cat, v]) => {
        text(cat.replaceAll('_', ' ').toUpperCase(), { bold: true });
        if (typeof v === 'object' && v) {
          if (v.platform) text(`Platform: ${v.platform}`);
          if (v.value) text(`Value: ${v.value}`);
          if (v.delta_vs_worst) text(`Δ vs worst: ${v.delta_vs_worst}`);
          if (v.interpretation) text(v.interpretation);
        } else {
          text(String(v));
        }
        spacer(4);
      });
    }

    if (analysis.executive_comparison) {
      heading('Executive Comparison');
      text(analysis.executive_comparison);
      spacer();
    }

    if (analysis.score_comparison_narrative) {
      heading('Score Comparison');
      text(analysis.score_comparison_narrative);
      spacer();
    }

    if (analysis.loss_vector_comparison) {
      heading('Loss Vector Comparison');
      text(analysis.loss_vector_comparison);
      spacer();
    }

    if (Array.isArray(analysis.key_deltas) && analysis.key_deltas.length) {
      heading('Key Deltas');
      analysis.key_deltas.forEach((d) => {
        text(d.metric, { bold: true });
        if (d.best) text(`Best: ${d.best}`);
        if (d.worst) text(`Worst: ${d.worst}`);
        if (d.gap) text(`Gap: ${d.gap}`);
        if (d.interpretation) text(d.interpretation);
        spacer(4);
      });
    }

    if (Array.isArray(analysis.per_platform_takeaways) && analysis.per_platform_takeaways.length) {
      heading('Per-Platform Takeaways');
      analysis.per_platform_takeaways.forEach((t) => {
        text(t.platform, { bold: true });
        if (t.doing_well) text(`Doing well: ${t.doing_well}`);
        if (t.needs_work) text(`Needs work: ${t.needs_work}`);
        if (t.top_action) text(`Top action: ${t.top_action}`);
        spacer(4);
      });
    }

    if (analysis.regulatory_comparison) {
      heading('Regulatory Exposure Comparison');
      text(analysis.regulatory_comparison);
      spacer();
    }

    if (analysis.consistency_and_accuracy_check) {
      heading('Consistency & Accuracy Check');
      const cc = analysis.consistency_and_accuracy_check;
      if (cc.overall_rating) text(`Rating: ${cc.overall_rating}`, { bold: true });
      if (cc.rationale) text(cc.rationale);
      if (Array.isArray(cc.flagged_inconsistencies) && cc.flagged_inconsistencies.length) {
        spacer(4);
        text('Flagged Inconsistencies:', { bold: true });
        cc.flagged_inconsistencies.forEach((f) => text(`• ${f}`));
      }
      spacer();
    }

    if (analysis.overall_confidence) {
      heading('Overall Confidence');
      text(`Level: ${analysis.overall_confidence}`, { bold: true });
      if (analysis.overall_confidence_rationale) text(analysis.overall_confidence_rationale);
    }

    const pageCount = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(140, 140, 160);
      doc.text(`Economic Impact Comparison — Page ${i} of ${pageCount}`, MARGIN, PAGE_H - 25);
    }

    const pdfBytes = doc.output('arraybuffer');
    return new Response(pdfBytes, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="Economic-Impact-Comparison-${comparison_id}.pdf"`,
      },
    });
  } catch (error) {
    console.error('[exportEconomicImpactComparisonPDF] error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
});