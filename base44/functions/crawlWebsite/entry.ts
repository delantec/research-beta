import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const MAX_DEPTH = 3;
const MAX_PAGES = 40;
const ALLOWED_CONTENT_TYPES = ['text/html', 'text/css', 'application/javascript', 'text/javascript', 'image/'];

// Safely fetch a URL with no auth, no cookies, no sessions
async function safeFetch(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'CAS-Crawler/1.0 (read-only; no auth; no cookies)',
        'Accept': 'text/html,text/plain,application/xml,text/xml',
      },
      redirect: 'follow',
    });
    clearTimeout(timer);
    return res;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

// Extract internal links from HTML
function extractLinks(html, base) {
  const links = [];
  const baseUrl = new URL(base);
  const hrefRegex = /href=["']([^"'#?]+)/gi;
  let m;
  while ((m = hrefRegex.exec(html)) !== null) {
    try {
      const abs = new URL(m[1], base);
      if (abs.hostname === baseUrl.hostname && abs.pathname !== baseUrl.pathname) {
        links.push(abs.href.split('?')[0].split('#')[0]);
      }
    } catch { /* skip malformed */ }
  }
  return [...new Set(links)];
}

// Detect if page likely requires auth
function requiresAuth(html, status) {
  if (status === 401 || status === 403) return true;
  const lower = html.toLowerCase();
  return (
    lower.includes('login required') ||
    lower.includes('sign in to continue') ||
    lower.includes('authentication required') ||
    (lower.includes('<form') && lower.includes('password') && !lower.includes('main') && !lower.includes('nav'))
  );
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { url } = await req.json();
    if (!url) return Response.json({ error: 'url is required' }, { status: 400 });

    let baseUrl;
    try { baseUrl = new URL(url); } catch {
      return Response.json({ error: 'Invalid URL' }, { status: 400 });
    }
    const origin = baseUrl.origin;

    const visited = new Set();
    const queue = [{ url: origin + baseUrl.pathname, depth: 0 }];
    const pages = [];
    let robotsTxt = null;
    let sitemapXml = null;

    // Fetch robots.txt
    const robotsRes = await safeFetch(`${origin}/robots.txt`);
    if (robotsRes && robotsRes.ok) {
      robotsTxt = await robotsRes.text();
    }

    // Fetch sitemap.xml
    const sitemapRes = await safeFetch(`${origin}/sitemap.xml`);
    if (sitemapRes && sitemapRes.ok) {
      sitemapXml = await sitemapRes.text();
    }

    // BFS crawl
    while (queue.length > 0 && pages.length < MAX_PAGES) {
      const { url: currentUrl, depth } = queue.shift();
      if (visited.has(currentUrl)) continue;
      visited.add(currentUrl);

      const res = await safeFetch(currentUrl);
      if (!res) continue;

      const contentType = res.headers.get('content-type') || '';
      const isAllowed = ALLOWED_CONTENT_TYPES.some((t) => contentType.includes(t));
      if (!isAllowed) continue;

      let html = '';
      try { html = await res.text(); } catch { continue; }

      if (requiresAuth(html, res.status)) continue;

      pages.push({
        url: currentUrl,
        status: res.status,
        depth,
        html_snippet: html.slice(0, 3000),
        content_length: html.length,
      });

      if (depth < MAX_DEPTH) {
        const links = extractLinks(html, currentUrl);
        for (const link of links) {
          if (!visited.has(link)) queue.push({ url: link, depth: depth + 1 });
        }
      }
    }

    return Response.json({
      origin,
      pages_crawled: pages.length,
      robots_txt: robotsTxt,
      sitemap_xml: sitemapXml ? sitemapXml.slice(0, 5000) : null,
      pages,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});