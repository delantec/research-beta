/**
 * CAS Automated Signal Detection Engine
 * Parts 4 & 5: Scans crawled pages and maps signals to ASM/CAS domains.
 * IMPORTANT: This system flags signals only — it does NOT assign scores.
 * All outputs are labeled "Automated Signal – Human Review Required"
 */

const SIGNAL_LABEL = 'Automated Signal – Human Review Required';

// ─── Part 4A: Attention Exposure Signals (AEA-Related) ──────────────────────
export function detectAEASignals(pages) {
  const signals = [];
  const urgencyKeywords = ['now', 'urgent', 'last chance', 'immediately', 'act now', 'expires soon', 'limited time', 'don\'t miss'];

  let urgencyPages = 0;
  let stickyCount = 0;
  let highDensityPages = 0;
  let infiniteScrollCount = 0;
  let modalCount = 0;

  for (const page of pages) {
    const html = (page.html_snippet || '').toLowerCase();
    const text = html.replace(/<[^>]+>/g, ' ');

    if (urgencyKeywords.some((k) => text.includes(k))) urgencyPages++;

    if (
      html.includes('position:sticky') || html.includes('position: sticky') ||
      html.includes('sticky') || html.includes('fixed-top') || html.includes('fixed-bottom')
    ) stickyCount++;

    if (html.includes('infinite-scroll') || html.includes('infinitescroll') || html.includes('load more')) infiniteScrollCount++;

    if (html.includes('modal') || html.includes('popup') || html.includes('dialog') || html.includes('overlay')) modalCount++;

    const wordCount = text.split(/\s+/).filter(Boolean).length;
    if (wordCount > 800) highDensityPages++;
  }

  if (urgencyPages > 0) {
    signals.push({
      signal: 'Urgency Language',
      description: `Urgency language detected on ${urgencyPages} page${urgencyPages > 1 ? 's' : ''}.`,
      asm_domain: 'Exposure',
      cas_domain: 'AEA',
      label: SIGNAL_LABEL,
    });
  }
  if (modalCount > 0) {
    signals.push({
      signal: 'Modal or Popup Frequency',
      description: `Modal/popup patterns detected on ${modalCount} page${modalCount > 1 ? 's' : ''}.`,
      asm_domain: 'Exposure',
      cas_domain: 'AEA',
      label: SIGNAL_LABEL,
    });
  }
  if (stickyCount > 0) {
    signals.push({
      signal: 'Sticky Banners or CTAs',
      description: `Sticky/fixed positioning elements detected on ${stickyCount} page${stickyCount > 1 ? 's' : ''}.`,
      asm_domain: 'Exposure',
      cas_domain: 'AEA',
      label: SIGNAL_LABEL,
    });
  }
  if (infiniteScrollCount > 0) {
    signals.push({
      signal: 'Infinite Scroll',
      description: `Infinite scroll or continuous loading patterns detected on ${infiniteScrollCount} page${infiniteScrollCount > 1 ? 's' : ''}.`,
      asm_domain: 'Exposure',
      cas_domain: 'AEA',
      label: SIGNAL_LABEL,
    });
  }
  if (highDensityPages > 0) {
    signals.push({
      signal: 'High Text Density',
      description: `High text density (>800 words) detected on ${highDensityPages} page${highDensityPages > 1 ? 's' : ''}.`,
      asm_domain: 'Exposure',
      cas_domain: 'AEA',
      label: SIGNAL_LABEL,
    });
  }

  return signals;
}

// ─── Part 4B: Attention Equity Signals (AIS-Related) ────────────────────────
export function detectAISSignals(pages) {
  const signals = [];

  let missingAltPages = 0;
  let lowContrastHints = 0;
  let formNoRecovery = 0;
  let mobileInconsistency = 0;

  for (const page of pages) {
    const html = page.html_snippet || '';
    const lower = html.toLowerCase();

    const imgTags = (html.match(/<img[^>]*>/gi) || []);
    const missingAlt = imgTags.filter((tag) => !tag.includes('alt=')).length;
    if (missingAlt > 0) missingAltPages++;

    // Heuristic: low-contrast color combos (very light grays on white backgrounds)
    if (
      lower.includes('color:#ccc') || lower.includes('color: #ccc') ||
      lower.includes('color:#ddd') || lower.includes('color: #ddd') ||
      lower.includes('#999') || lower.includes('#aaa')
    ) lowContrastHints++;

    // Forms without error recovery patterns
    const hasForms = lower.includes('<form');
    const hasError = lower.includes('error') || lower.includes('invalid') || lower.includes('aria-describedby');
    if (hasForms && !hasError) formNoRecovery++;

    // Mobile inconsistency: no viewport meta
    if (!lower.includes('viewport')) mobileInconsistency++;
  }

  if (missingAltPages > 0) {
    signals.push({
      signal: 'Missing Alt Text',
      description: `Images without alt text detected on ${missingAltPages} page${missingAltPages > 1 ? 's' : ''}.`,
      asm_domain: 'Inequity',
      cas_domain: 'AIS',
      label: SIGNAL_LABEL,
    });
  }
  if (lowContrastHints > 0) {
    signals.push({
      signal: 'Low Color Contrast (Heuristic)',
      description: `Low-contrast color patterns detected on ${lowContrastHints} page${lowContrastHints > 1 ? 's' : ''}. Manual contrast audit recommended.`,
      asm_domain: 'Inequity',
      cas_domain: 'AIS',
      label: SIGNAL_LABEL,
    });
  }
  if (formNoRecovery > 0) {
    signals.push({
      signal: 'Forms Without Error Recovery Text',
      description: `Form without clear error recovery patterns detected on ${formNoRecovery} page${formNoRecovery > 1 ? 's' : ''}.`,
      asm_domain: 'Inequity',
      cas_domain: 'AIS',
      label: SIGNAL_LABEL,
    });
  }
  if (mobileInconsistency > 0) {
    signals.push({
      signal: 'Mobile vs. Desktop Differences',
      description: `${mobileInconsistency} page${mobileInconsistency > 1 ? 's' : ''} missing viewport meta tag, potentially degrading mobile experience.`,
      asm_domain: 'Inequity',
      cas_domain: 'AIS',
      label: SIGNAL_LABEL,
    });
  }

  return signals;
}

// ─── Part 4C: Safeguard Signals (SPI-Related) ───────────────────────────────
export function detectSPISignals(pages) {
  const signals = [];

  let missingInstructions = 0;
  let unpredictableNav = 0;
  let noExitOption = 0;
  let noTimeExpectation = 0;

  for (const page of pages) {
    const html = page.html_snippet || '';
    const lower = html.toLowerCase();

    // Clear instructions check
    const hasHelp = lower.includes('help') || lower.includes('guide') || lower.includes('instruction') || lower.includes('how to');
    if (!hasHelp) missingInstructions++;

    // Predictable navigation: look for nav element
    if (!lower.includes('<nav') && !lower.includes('role="navigation"')) unpredictableNav++;

    // Exit/pause: links like "cancel", "exit", "go back", "close"
    const hasExit = lower.includes('cancel') || lower.includes('exit') || lower.includes('go back') || lower.includes('close') || lower.includes('pause');
    if (!hasExit) noExitOption++;

    // Time expectations: "estimated time", "read time", "min read"
    const hasTime = lower.includes('min read') || lower.includes('estimated time') || lower.includes('takes about');
    if (!hasTime) noTimeExpectation++;
  }

  const total = pages.length || 1;

  if (missingInstructions > total * 0.6) {
    signals.push({
      signal: 'Missing Clear Instructions',
      description: `${missingInstructions} of ${total} pages lack visible help or instructional content.`,
      asm_domain: 'Safeguard',
      cas_domain: 'SPI',
      label: SIGNAL_LABEL,
    });
  }
  if (unpredictableNav > total * 0.5) {
    signals.push({
      signal: 'Unpredictable Navigation',
      description: `${unpredictableNav} of ${total} pages lack a semantic <nav> element or navigation landmark.`,
      asm_domain: 'Safeguard',
      cas_domain: 'SPI',
      label: SIGNAL_LABEL,
    });
  }
  if (noExitOption > total * 0.5) {
    signals.push({
      signal: 'No Clear Exit or Pause Options',
      description: `${noExitOption} of ${total} pages do not appear to offer exit, cancel, or pause functionality.`,
      asm_domain: 'Safeguard',
      cas_domain: 'SPI',
      label: SIGNAL_LABEL,
    });
  }
  if (noTimeExpectation > total * 0.8) {
    signals.push({
      signal: 'No Time Expectations Communicated',
      description: `Time-related cues (e.g., estimated read time) not found on ${noTimeExpectation} of ${total} pages.`,
      asm_domain: 'Safeguard',
      cas_domain: 'SPI',
      label: SIGNAL_LABEL,
    });
  }

  return signals;
}

// ─── Master signal scan ──────────────────────────────────────────────────────
export function runSignalDetection(pages) {
  return {
    aea: detectAEASignals(pages),
    ais: detectAISSignals(pages),
    spi: detectSPISignals(pages),
    total: detectAEASignals(pages).length + detectAISSignals(pages).length + detectSPISignals(pages).length,
    scanned_at: new Date().toISOString(),
  };
}