import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const MAX_DEPTH = 3;
const MAX_PAGES = 40;
const MAX_CRAWL_MS = 50000; // 50s total budget (Deno limit ~60s)
const ALLOWED_CONTENT_TYPES = ['text/html', 'text/css', 'application/javascript', 'text/javascript', 'image/'];

// Safely fetch a URL with no auth, no cookies, no sessions
async function safeFetch(url, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Accept-Encoding': 'gzip, deflate, br',
        'Cache-Control': 'no-cache',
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
function extractLinks(html, base, allowedHostnames) {
  const links = [];
  const hrefRegex = /href=["']([^"'#?]+)/gi;
  let m;
  while ((m = hrefRegex.exec(html)) !== null) {
    try {
      const abs = new URL(m[1], base);
      if (allowedHostnames.has(abs.hostname)) {
        const clean = abs.href.split('?')[0].split('#')[0];
        links.push(clean);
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

    // Normalize URL — add https:// if missing
    let normalizedUrl = url.trim();
    if (!/^https?:\/\//i.test(normalizedUrl)) normalizedUrl = 'https://' + normalizedUrl;

    let baseUrl;
    try { baseUrl = new URL(normalizedUrl); } catch {
      return Response.json({ error: 'Invalid URL' }, { status: 400 });
    }

    // Normalize: follow any top-level redirect to get the real origin/hostname
    const probeRes = await safeFetch(baseUrl.origin + '/', 8000);
    const resolvedOrigin = probeRes ? new URL(probeRes.url).origin : baseUrl.origin;
    const resolvedHost = new URL(resolvedOrigin).hostname;

    // Allow both bare and www variants
    const bareHost = resolvedHost.replace(/^www\./, '');
    const allowedHostnames = new Set([bareHost, `www.${bareHost}`]);

    const origin = resolvedOrigin;

    const visited = new Set();
    const queue = [{ url: origin + '/', depth: 0 }];
    const pages = [];
    let robotsTxt = null;
    let sitemapXml = null;
    const crawlStart = Date.now();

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
    while (queue.length > 0 && pages.length < MAX_PAGES && (Date.now() - crawlStart) < MAX_CRAWL_MS) {
      const { url: currentUrl, depth } = queue.shift();
      if (visited.has(currentUrl)) continue;
      visited.add(currentUrl);

      const res = await safeFetch(currentUrl);
      if (!res) continue;

      const contentType = res.headers.get('content-type') || 'text/html';
      const isAllowed = ALLOWED_CONTENT_TYPES.some((t) => contentType.includes(t));
      if (!isAllowed) continue;

      let html = '';
      try { html = await res.text(); } catch { continue; }

      // Skip Cloudflare challenge pages and auth walls
      if (requiresAuth(html, res.status)) continue;
      if (html.includes('challenges.cloudflare.com') || (res.status === 403 && html.includes('Just a moment'))) continue;

      pages.push({
        url: currentUrl,
        status: res.status,
        depth,
        html_snippet: html.slice(0, 3000),
        content_length: html.length,
      });

      if (depth < MAX_DEPTH) {
        const links = extractLinks(html, currentUrl, allowedHostnames);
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