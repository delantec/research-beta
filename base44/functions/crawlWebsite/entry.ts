/**
 * CAS API Architecture: ON-DEMAND ONLY
 * - Triggered exclusively by user action (manual crawl initiation)
 * - Returns normalized data only — no raw HTML bulk storage
 * - Result passed directly into the active assessment session
 * - No background polling, scheduled refresh, or persistent raw response storage
 */
import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

const MAX_PAGES = 200;
const MAX_CRAWL_MS = 55000;
const ALLOWED_CONTENT_TYPES = ['text/html'];

async function safeFetch(url, timeoutMs = 10000, cookies = '') {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.5',
      'Cache-Control': 'no-cache',
    };
    if (cookies) headers['Cookie'] = cookies;
    const res = await fetch(url, { signal: controller.signal, headers, redirect: 'follow' });
    clearTimeout(timer);
    return res;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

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

function extractText(html) {
  // Remove scripts, styles, and tags, collapse whitespace
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 5000);
}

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

// Attempt form-based login, return cookies string on success or null on failure
async function attemptLogin(loginUrl, username, password, usernameSelector, passwordSelector) {
  // Fetch the login page to extract the form fields
  const loginPageRes = await safeFetch(loginUrl, 10000);
  if (!loginPageRes) return null;
  const loginHtml = await loginPageRes.text();

  // Build form data using provided selectors or common field names
  const userField = usernameSelector || 'username';
  const passField = passwordSelector || 'password';
  const formData = new URLSearchParams();
  formData.append(userField, username);
  formData.append(passField, password);

  // Extract any hidden fields (CSRF tokens etc.)
  const hiddenRegex = /input[^>]+type=["']hidden["'][^>]*name=["']([^"']+)["'][^>]*value=["']([^"']*)/gi;
  let hm;
  while ((hm = hiddenRegex.exec(loginHtml)) !== null) {
    formData.append(hm[1], hm[2]);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(loginUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        'Accept': 'text/html,application/xhtml+xml',
      },
      body: formData.toString(),
      redirect: 'follow',
      signal: controller.signal,
    });
    clearTimeout(timer);

    // Collect Set-Cookie headers
    const setCookieHeader = res.headers.get('set-cookie');
    if (!setCookieHeader) return null;
    // Parse multiple cookies
    const cookies = setCookieHeader.split(',').map(c => c.split(';')[0].trim()).join('; ');
    return cookies || null;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const {
      url,
      depth_mode = 'limited', // 'single' | 'limited' (3 levels) | 'unlimited'
      username,
      password,
      login_url,
      username_field,
      password_field,
    } = body;

    if (!url) return Response.json({ error: 'url is required' }, { status: 400 });

    let normalizedUrl = url.trim();
    if (!/^https?:\/\//i.test(normalizedUrl)) normalizedUrl = 'https://' + normalizedUrl;

    let baseUrl;
    try { baseUrl = new URL(normalizedUrl); } catch {
      return Response.json({ error: 'Invalid URL' }, { status: 400 });
    }

    const MAX_DEPTH = depth_mode === 'single' ? 0 : depth_mode === 'unlimited' ? Infinity : 3;

    const probeRes = await safeFetch(baseUrl.origin + '/', 8000);
    const resolvedOrigin = probeRes ? new URL(probeRes.url).origin : baseUrl.origin;
    const resolvedHost = new URL(resolvedOrigin).hostname;
    const bareHost = resolvedHost.replace(/^www\./, '');
    const allowedHostnames = new Set([bareHost, `www.${bareHost}`]);
    const origin = resolvedOrigin;

    // Attempt login if credentials are provided
    let cookies = '';
    let loginStatus = 'not_attempted';
    if (username && password) {
      const targetLoginUrl = login_url || (normalizedUrl.replace(/\/$/, '') + '/login');
      cookies = await attemptLogin(targetLoginUrl, username, password, username_field, password_field);
      loginStatus = cookies ? 'success' : 'failed';
      if (!cookies) {
        return Response.json({ error: 'Login failed. Check credentials and login URL.', login_status: 'failed' }, { status: 401 });
      }
    }

    const visited = new Set();
    const queue = [{ url: origin + '/', depth: 0 }];
    const pages = [];
    let robotsTxt = null;
    let sitemapXml = null;
    const crawlStart = Date.now();

    const robotsRes = await safeFetch(`${origin}/robots.txt`, 8000, cookies);
    if (robotsRes && robotsRes.ok) robotsTxt = await robotsRes.text();

    const sitemapRes = await safeFetch(`${origin}/sitemap.xml`, 8000, cookies);
    if (sitemapRes && sitemapRes.ok) sitemapXml = await sitemapRes.text();

    while (queue.length > 0 && pages.length < MAX_PAGES && (Date.now() - crawlStart) < MAX_CRAWL_MS) {
      const { url: currentUrl, depth } = queue.shift();
      if (visited.has(currentUrl)) continue;
      visited.add(currentUrl);

      const res = await safeFetch(currentUrl, 10000, cookies);
      if (!res) continue;

      const contentType = res.headers.get('content-type') || 'text/html';
      if (!ALLOWED_CONTENT_TYPES.some(t => contentType.includes(t))) continue;

      let html = '';
      try { html = await res.text(); } catch { continue; }

      if (requiresAuth(html, res.status)) continue;
      if (html.includes('challenges.cloudflare.com') || (res.status === 403 && html.includes('Just a moment'))) continue;

      const extractedText = extractText(html);

      pages.push({
        url: currentUrl,
        status: res.status,
        depth,
        extracted_text: extractedText,
        content_length: html.length,
      });

      if (depth < MAX_DEPTH) {
        const links = extractLinks(html, currentUrl, allowedHostnames);
        for (const link of links) {
          if (!visited.has(link)) queue.push({ url: link, depth: depth + 1 });
        }
      }
    }

    const normalizedCrawlerData = {
      origin,
      pages_crawled: pages.length,
      depth_mode,
      login_status: loginStatus,
      has_robots_txt: !!robotsTxt,
      has_sitemap: !!sitemapXml,
      robots_txt: robotsTxt || null,
      sitemap_xml: sitemapXml || null,
      crawled_at: new Date().toISOString(),
      pages,
    };

    // Upload full crawler data to file storage to avoid entity field size limits
    const jsonStr = JSON.stringify(normalizedCrawlerData);
    const fileObj = new File([jsonStr], 'crawler_data.json', { type: 'application/json' });
    const uploadResult = await base44.integrations.Core.UploadFile({ file: fileObj });
    const crawlerFileUrl = uploadResult.file_url;

    return Response.json({
      origin,
      pages_crawled: pages.length,
      depth_mode,
      login_status: loginStatus,
      has_robots_txt: !!robotsTxt,
      has_sitemap: !!sitemapXml,
      crawler_file_url: crawlerFileUrl,
      pages,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});