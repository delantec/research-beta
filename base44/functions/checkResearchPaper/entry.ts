import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { researchPaperId } = await req.json();
    if (!researchPaperId) return Response.json({ error: 'researchPaperId required' }, { status: 400 });

    const paper = await base44.asServiceRole.entities.ResearchPaper.get(researchPaperId);
    if (!paper) return Response.json({ error: 'Paper not found' }, { status: 404 });
    if (paper.createdBy !== user.email && user.role !== 'admin') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    function stripHtml(html) {
      if (!html) return '';
      return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    }

    function wordCount(text) {
      if (!text) return 0;
      return stripHtml(text).split(/\s+/).filter(Boolean).length;
    }

    // ── Extract all in-text citations from a section ────────────────────────
    function extractInTextCitations(text) {
      if (!text) return [];
      const clean = stripHtml(text);
      const citations = [];
      // Parenthetical: (Author, Year) or (Author & Author, Year) or (et al., Year)
      const parenthetical = clean.matchAll(/\(([A-Z][a-zA-Z\-']+(?:\s+(?:&|and)\s+[A-Z][a-zA-Z\-']+)?(?:\s+et\s+al\.)?),\s+(\d{4}[a-z]?)(?:,\s+p\.?\s*\d+)?\)/g);
      for (const m of parenthetical) {
        citations.push({ author: m[1].trim(), year: m[2], raw: m[0] });
      }
      // Narrative: Author (Year) 
      const narrative = clean.matchAll(/([A-Z][a-zA-Z\-']+(?:\s+(?:and|&)\s+[A-Z][a-zA-Z\-']+)?(?:\s+et\s+al\.)?)\s+\((\d{4}[a-z]?)\)/g);
      for (const m of narrative) {
        citations.push({ author: m[1].trim(), year: m[2], raw: m[0] });
      }
      return citations;
    }

    // ── Extract reference entries ───────────────────────────────────────────
    function extractReferences(refsText) {
      if (!refsText) return [];
      const clean = stripHtml(refsText);
      const entries = clean.split(/\n+/).map(r => r.trim()).filter(r => r.length > 10);
      return entries.map((entry) => {
        // Try to parse: Author, A. A. (Year). ...
        const match = entry.match(/^([A-Z][a-zA-Z\-']+(?:,\s+[A-Z]\.(?:\s*[A-Z]\.)?)?)(?:,\s+[^(]+)?\s+\((\d{4}[a-z]?)\)/);
        if (match) {
          return { lastNameSnippet: match[1].split(',')[0].trim(), year: match[2], raw: entry };
        }
        return { lastNameSnippet: null, year: null, raw: entry };
      });
    }

    // ── Run all checks ──────────────────────────────────────────────────────
    const issues = [];
    const warnings = [];
    const passed = [];
    let score = 0;
    const totalChecks = 14;

    // 1. Title present
    if (paper.title && paper.title.trim().length >= 5) {
      passed.push('Paper title is present');
      score++;
    } else {
      issues.push({ type: 'error', section: 'Title Page', message: 'Paper title is missing or too short.' });
    }

    // 2. Author name
    if (paper.authorName && paper.authorName.trim()) {
      passed.push('Author name is present');
      score++;
    } else {
      warnings.push({ type: 'warning', section: 'Title Page', message: 'Author name is missing.' });
    }

    // 3. Institution
    if (paper.institution && paper.institution.trim()) {
      passed.push('Institution is present');
      score++;
    } else {
      warnings.push({ type: 'warning', section: 'Title Page', message: 'Institution is missing.' });
    }

    // 4. Abstract length (150–250 words)
    const abstractWC = wordCount(paper.abstract);
    if (abstractWC >= 150 && abstractWC <= 250) {
      passed.push(`Abstract is within APA length (${abstractWC} words)`);
      score++;
    } else if (abstractWC > 0 && abstractWC < 150) {
      warnings.push({ type: 'warning', section: 'Abstract', message: `Abstract is too short (${abstractWC} words). APA recommends 150–250 words.` });
    } else if (abstractWC > 250) {
      warnings.push({ type: 'warning', section: 'Abstract', message: `Abstract is too long (${abstractWC} words). APA recommends 150–250 words.` });
    } else {
      issues.push({ type: 'error', section: 'Abstract', message: 'Abstract is missing.' });
    }

    // 5. Keywords present
    if (paper.keywords && paper.keywords.trim()) {
      passed.push('Keywords are present');
      score++;
    } else {
      warnings.push({ type: 'warning', section: 'Abstract', message: 'Keywords are missing.' });
    }

    // 6. Required sections present
    const requiredSections = [
      { key: 'introduction', label: 'Introduction' },
      { key: 'literatureReview', label: 'Literature Review' },
      { key: 'discussion', label: 'Discussion' },
      { key: 'recommendations', label: 'Recommendations' },
      { key: 'conclusion', label: 'Conclusion' },
      { key: 'references', label: 'References' },
    ];
    let allSectionsPresent = true;
    requiredSections.forEach(({ key, label }) => {
      const wc = wordCount(paper[key]);
      if (wc < 50) {
        issues.push({ type: 'error', section: label, message: `${label} section is missing or too short (${wc} words). Minimum ~50 words required.` });
        allSectionsPresent = false;
      }
    });
    if (allSectionsPresent) {
      passed.push('All required sections are present');
      score++;
    }

    // 7. In-text citations in required sections
    const citationSections = ['introduction', 'literatureReview', 'discussion'];
    let citationsFound = true;
    citationSections.forEach((key) => {
      const text = stripHtml(paper[key] || '');
      const hasCitation = /\(\s*[A-Z][a-zA-Z]+.*?\d{4}.*?\)/.test(text) || /[A-Z][a-zA-Z]+\s+\(\d{4}\)/.test(text);
      if (!hasCitation && wordCount(paper[key]) > 50) {
        warnings.push({ type: 'warning', section: key.replace(/([A-Z])/g, ' $1').trim(), message: `No APA in-text citations detected in ${key.replace(/([A-Z])/g, ' $1').trim()}. APA requires citations for claims.` });
        citationsFound = false;
      }
    });
    if (citationsFound) {
      passed.push('In-text citations detected in key sections');
      score++;
    }

    // 8. Citation–Reference cross-validation
    const allBodyText = [
      paper.introduction, paper.literatureReview, paper.methods,
      paper.discussion, paper.recommendations, paper.conclusion
    ].map(stripHtml).join(' ');

    const inTextCitations = extractInTextCitations(allBodyText);
    const references = extractReferences(paper.references || '');

    const missingRefs = [];
    const uniqueCitationAuthors = [...new Set(inTextCitations.map(c => c.author.split(' ')[0].toLowerCase()))];

    uniqueCitationAuthors.forEach((authorSnip) => {
      const hasRef = references.some(r =>
        r.lastNameSnippet && r.lastNameSnippet.toLowerCase().startsWith(authorSnip.substring(0, 4))
      );
      if (!hasRef && authorSnip.length > 3) {
        const originalCite = inTextCitations.find(c => c.author.toLowerCase().startsWith(authorSnip));
        if (originalCite) missingRefs.push(originalCite.raw);
      }
    });

    if (missingRefs.length > 0) {
      issues.push({
        type: 'error',
        section: 'References',
        message: `${missingRefs.length} in-text citation(s) appear to have no matching reference entry.`,
        details: [...new Set(missingRefs)].slice(0, 5)
      });
    } else if (inTextCitations.length > 0) {
      passed.push(`All ${inTextCitations.length} detected in-text citations have matching references`);
      score++;
    } else {
      score++; // no citations to validate
    }

    // 9. References section formatting (hanging indent check is PDF-side, but check APA structure)
    if (references.length > 0) {
      passed.push(`References section contains ${references.length} entries`);
      score++;
    } else if (paper.references && wordCount(paper.references) > 10) {
      warnings.push({ type: 'warning', section: 'References', message: 'References entries could not be parsed. Ensure each reference is on its own line and follows APA format.' });
    }

    // 10. Orphaned references (references not cited in text)
    const orphaned = [];
    references.forEach((ref) => {
      if (!ref.lastNameSnippet) return;
      const snippet = ref.lastNameSnippet.substring(0, 4).toLowerCase();
      const isCited = inTextCitations.some(c => c.author.toLowerCase().startsWith(snippet));
      if (!isCited) orphaned.push(ref.lastNameSnippet);
    });
    if (orphaned.length > 0 && inTextCitations.length > 0) {
      warnings.push({
        type: 'warning',
        section: 'References',
        message: `${orphaned.length} reference(s) do not appear to be cited in the text.`,
        details: orphaned.slice(0, 5)
      });
    } else {
      passed.push('No orphaned references detected');
      score++;
    }

    // 11. Minimum total word count
    const totalWords = requiredSections.reduce((sum, { key }) => sum + wordCount(paper[key]), 0);
    if (totalWords >= 1500) {
      passed.push(`Total paper length is ${totalWords} words`);
      score++;
    } else {
      warnings.push({ type: 'warning', section: 'General', message: `Total body text is only ${totalWords} words. Academic papers typically require 1,500+ words.` });
    }

    // 12. ORCID format check
    if (paper.orcid) {
      const orcidValid = /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(paper.orcid.trim());
      if (orcidValid) {
        passed.push('ORCID iD format is valid');
        score++;
      } else {
        warnings.push({ type: 'warning', section: 'Title Page', message: `ORCID iD format appears invalid. Expected format: 0000-0000-0000-0000` });
      }
    } else {
      score++; // optional field
    }

    // 13. Literature Review length
    const lrWC = wordCount(paper.literatureReview);
    if (lrWC >= 200) {
      passed.push(`Literature Review is ${lrWC} words`);
      score++;
    } else if (lrWC > 0) {
      warnings.push({ type: 'warning', section: 'Literature Review', message: `Literature Review is only ${lrWC} words. APA literature reviews are typically 200+ words.` });
    }

    // 14. Keywords format (comma-separated)
    if (paper.keywords) {
      const kwList = paper.keywords.split(',').map(k => k.trim()).filter(Boolean);
      if (kwList.length >= 3) {
        passed.push(`Keywords list contains ${kwList.length} terms`);
        score++;
      } else {
        warnings.push({ type: 'warning', section: 'Abstract', message: 'Include at least 3 keywords separated by commas.' });
      }
    }

    const percentage = Math.round((score / totalChecks) * 100);
    const passedPublication = issues.length === 0;

    // LLM-assisted writing quality check
    let qualityFeedback = null;
    const bodyForLLM = [
      paper.abstract ? `Abstract: ${stripHtml(paper.abstract).substring(0, 300)}` : '',
      paper.introduction ? `Introduction (excerpt): ${stripHtml(paper.introduction).substring(0, 300)}` : '',
      paper.conclusion ? `Conclusion (excerpt): ${stripHtml(paper.conclusion).substring(0, 300)}` : '',
    ].filter(Boolean).join('\n\n');

    if (bodyForLLM.length > 100) {
      const llmResult = await base44.asServiceRole.integrations.Core.InvokeLLM({
        model: 'gpt_5_mini',
        prompt: `You are an APA 7th edition academic writing expert. Review the following excerpts from a research paper and provide exactly 3 short, specific writing quality observations. Focus on academic tone, clarity, APA style adherence, and scholarly writing quality. Be concise — one sentence each.

${bodyForLLM}

Return JSON: {"observations": ["obs1", "obs2", "obs3"]}`,
        response_json_schema: {
          type: 'object',
          properties: {
            observations: { type: 'array', items: { type: 'string' } }
          }
        }
      });
      qualityFeedback = llmResult?.observations || null;
    }

    return Response.json({
      success: true,
      score: percentage,
      totalChecks,
      checksPassedCount: score,
      passedPublication,
      issues,
      warnings,
      passed,
      qualityFeedback,
      stats: {
        totalWords,
        abstractWords: abstractWC,
        inTextCitationsFound: inTextCitations.length,
        referencesFound: references.length,
      }
    });

  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});