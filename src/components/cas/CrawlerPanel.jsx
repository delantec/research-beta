import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Globe, Loader2, CheckCircle2, FileText, Link2, AlertTriangle,
  RefreshCw, ChevronDown, ChevronUp, Lock, Eye, EyeOff
} from "lucide-react";
import { runSignalDetection } from "@/lib/signalDetection";
import { useToast } from "@/components/ui/use-toast";
import { mapCrawlerDataToCAS } from "@/lib/crawlerToCAS";
import { calculateAPI } from "@/lib/casASM";
import FieldSelector from "@/components/tiktok/FieldSelector";

const SIGNAL_COLORS = {
  AEA: "bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300",
  AIS: "bg-violet-100 dark:bg-violet-900/40 text-violet-800 dark:text-violet-300",
  SPI: "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300"
};

const DEPTH_OPTIONS = [
  { value: 'single', label: 'Single Page', desc: 'Homepage only' },
  { value: 'limited', label: '3 Levels Deep', desc: 'Standard depth' },
  { value: 'unlimited', label: 'Full Site', desc: 'All internal links (slow)' },
];

const DEFAULT_TIKTOK_FIELDS = [
  "like_count", "comment_count", "share_count", "view_count",
  "total_session_duration", "items_served_per_minute",
  "notification_frequency_per_day", "engagement_rate_per_item"
];

export default function CrawlerPanel({ assessment, onRefresh }) {
  const [crawling, setCrawling] = useState(false);
  const [selectedFields, setSelectedFields] = useState(DEFAULT_TIKTOK_FIELDS);
  const { toast } = useToast();
  const isTikTok = assessment?.api_platform === "TikTok";

  const [crawlerData, setCrawlerData] = useState(null);
  const [signals, setSignals] = useState(null);

  // Crawl config
  const [depthMode, setDepthMode] = useState('limited');
  const [showLoginFields, setShowLoginFields] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loginUrl, setLoginUrl] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [usernameField, setUsernameField] = useState('');
  const [passwordField, setPasswordField] = useState('');

  const [expandedPage, setExpandedPage] = useState(null);

  // crawler_data may be a file URL (new) or inline JSON (legacy) — handle both
  useEffect(() => {
    if (!assessment.crawler_data) return;
    const val = assessment.crawler_data.trim();
    if (val.startsWith('http')) {
      fetch(val)
        .then(r => r.json())
        .then(setCrawlerData)
        .catch(() => {});
    } else {
      try { setCrawlerData(JSON.parse(val)); } catch { /* ignore */ }
    }
  }, [assessment.crawler_data]);

  useEffect(() => {
    if (assessment.detected_signals) {
      try { setSignals(JSON.parse(assessment.detected_signals)); } catch { /* ignore */ }
    }
  }, [assessment.detected_signals]);

  const handleCrawl = async () => {
    setCrawling(true);
    try {
      const payload = {
        url: assessment.primary_url,
        depth_mode: depthMode,
      };
      if (showLoginFields && username && password) {
        payload.username = username;
        payload.password = password;
        if (loginUrl) payload.login_url = loginUrl;
        if (usernameField) payload.username_field = usernameField;
        if (passwordField) payload.password_field = passwordField;
      }

      const res = await base44.functions.invoke("crawlWebsite", payload);
      const crawlResult = res.data;

      if (crawlResult.login_status === 'failed') {
        toast({ title: "Login Failed", description: "Could not log in with the provided credentials.", variant: "destructive" });
        return;
      }

      const detectedSignals = runSignalDetection(crawlResult.pages || []);

      // Normalize crawl result to internal schema — store only derived signals,
      // no raw API responses. Supports CAS point-in-time evaluation.
      // Backend already uploaded the data and returns the file URL
      const crawlerFileUrl = crawlResult.crawler_file_url;

      await base44.entities.Assessment.update(assessment.id, {
        crawler_data: crawlerFileUrl,
        detected_signals: JSON.stringify(detectedSignals),
      });

      const casParams = mapCrawlerDataToCAS(
        { pages_crawled: crawlResult.pages_crawled, has_robots_txt: crawlResult.has_robots_txt, has_sitemap: crawlResult.has_sitemap, pages: crawlResult.pages },
        detectedSignals
      );
      const api = calculateAPI(casParams);
      const spiPayload = {
        ...casParams,
        attention_pressure_index: api,
        website_url: assessment.primary_url,
        website_label: assessment.system_product_name || assessment.organization_name,
        assessment_id: assessment.id,
        platform: "Website",
      };

      let existing = [];
      try { existing = await base44.entities.SocialPressureInput.filter({ assessment_id: assessment.id }); } catch { existing = []; }
      const websiteRecord = existing.find(r => r.platform === "Website");
      if (websiteRecord) {
        await base44.entities.SocialPressureInput.update(websiteRecord.id, spiPayload);
      } else {
        await base44.entities.SocialPressureInput.create(spiPayload);
      }

      toast({ title: "Crawl complete", description: `Scanned ${crawlResult.pages_crawled} pages. ${detectedSignals.total} signals detected.` });
      onRefresh?.();
    } catch (err) {
      toast({ title: "Crawl failed", description: err.message, variant: "destructive" });
    } finally {
      setCrawling(false);
    }
  };

  const handleTikTokScan = async () => {
    if (selectedFields.length === 0) {
      toast({ title: "No fields selected", description: "Select at least one TikTok data field.", variant: "destructive" });
      return;
    }
    setCrawling(true);
    try {
      const res = await base44.functions.invoke("runCAS_API_Assessment", { selectedFields, assessmentId: assessment.id });
      if (res.data?.error) throw new Error(res.data.error);
      toast({ title: "TikTok scan complete", description: "Results scored and saved to the assessment." });
      onRefresh?.();
    } catch (err) {
      toast({ title: "TikTok scan failed", description: err.message, variant: "destructive" });
    } finally {
      setCrawling(false);
    }
  };

  const SignalRow = ({ item }) => (
    <div className="p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl space-y-1">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">{item.signal}</span>
        <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${SIGNAL_COLORS[item.cas_domain]}`}>{item.cas_domain}</span>
        <span className="text-xs text-slate-500 dark:text-slate-400">{item.asm_domain}</span>
      </div>
      <p className="text-sm text-slate-600 dark:text-slate-300">{item.description}</p>
      <p className="text-xs text-amber-700 dark:text-amber-400 font-semibold italic">{item.label}</p>
    </div>
  );

  // TikTok mode
  if (isTikTok) {
    return (
      <div className="space-y-5">
        <div className="p-3 rounded-xl bg-cyan-50 dark:bg-cyan-900/20 border border-cyan-200 dark:border-cyan-800">
          <p className="text-sm font-semibold text-cyan-700 dark:text-cyan-300">TikTok API Assessment</p>
          <p className="text-xs text-cyan-600 dark:text-cyan-400 mt-1">
            This assessment uses the TikTok Research API. Select data fields to pull and score for C.A.S. algorithm detection.
          </p>
        </div>

        <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-4 max-h-[500px] overflow-y-auto">
          <FieldSelector selectedFields={selectedFields} onChange={setSelectedFields} />
        </div>

        <Button
          onClick={handleTikTokScan}
          disabled={crawling || selectedFields.length === 0}
          className="w-full bg-indigo-600 hover:bg-indigo-700 text-white gap-2"
        >
          {crawling ? <><Loader2 className="w-4 h-4 animate-spin" /> Running TikTok API Scan…</> : <><Globe className="w-4 h-4" /> Run TikTok API Assessment</>}
        </Button>

        {assessment.algorithm_detection_report && (
          <div className="flex items-center gap-2 p-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl text-sm text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4" /> A TikTok scan report has been saved to this assessment. View it in the Algorithm Scan tab.
          </div>
        )}

        <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-800 dark:text-amber-300 font-medium">
          ⚠ All outputs are automated signals only. Final determination requires accredited human review.
        </div>
      </div>
    );
  }

  // Website crawl mode
  return (
    <div className="space-y-5">
      {/* Depth Mode Selector */}
      <div className="space-y-2">
        <Label className="text-sm font-semibold text-slate-700 dark:text-slate-300">Crawl Depth</Label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {DEPTH_OPTIONS.map(opt => (
            <button
              key={opt.value}
              onClick={() => setDepthMode(opt.value)}
              className={`p-3 rounded-xl border text-left transition-all ${
                depthMode === opt.value
                  ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:border-indigo-300'
              }`}
            >
              <p className="text-sm font-semibold">{opt.label}</p>
              <p className="text-xs mt-0.5 opacity-70">{opt.desc}</p>
            </button>
          ))}
        </div>
        {depthMode === 'unlimited' && (
          <p className="text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2">
            ⚠ Full Site crawl may take a long time and visit many pages. Use with care.
          </p>
        )}
      </div>

      {/* Login Credentials Toggle */}
      <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
        <button
          onClick={() => setShowLoginFields(v => !v)}
          className="w-full flex items-center justify-between px-4 py-3 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700/60 transition-colors text-sm font-semibold text-slate-700 dark:text-slate-300"
        >
          <span className="flex items-center gap-2"><Lock className="w-4 h-4" /> Login Credentials (optional)</span>
          {showLoginFields ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
        {showLoginFields && (
          <div className="p-4 space-y-3 bg-white dark:bg-slate-900">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Login Page URL</Label>
                <Input placeholder="https://example.com/login" value={loginUrl} onChange={e => setLoginUrl(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Username / Email</Label>
                <Input placeholder="user@example.com" value={username} onChange={e => setUsername(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Password</Label>
                <div className="relative">
                  <Input type={showPassword ? 'text' : 'password'} placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} />
                  <button onClick={() => setShowPassword(v => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Username Field Name <span className="text-slate-400">(optional)</span></Label>
                <Input placeholder="e.g. email, username" value={usernameField} onChange={e => setUsernameField(e.target.value)} />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs">Password Field Name <span className="text-slate-400">(optional)</span></Label>
                <Input placeholder="e.g. password, pass" value={passwordField} onChange={e => setPasswordField(e.target.value)} />
              </div>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Credentials are used only for this crawl session and are not stored.
            </p>
          </div>
        )}
      </div>

      {/* Crawl trigger */}
      <div className="flex items-center justify-between gap-4 p-4 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl">
        <div className="flex items-center gap-3">
          <Globe className="w-5 h-5 text-indigo-600" />
          <div>
            <p className="font-semibold text-slate-800 dark:text-slate-100 text-sm">Website Crawler</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {crawlerData
                ? `Last crawl: ${crawlerData.pages_crawled} pages · ${crawlerData.depth_mode || 'limited'} depth`
                : "No crawl performed yet"}
            </p>
          </div>
        </div>
        <Button onClick={handleCrawl} disabled={crawling} size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white">
          {crawling ? (
            <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Crawling…</>
          ) : crawlerData ? (
            <><RefreshCw className="w-4 h-4 mr-2" /> Re-Crawl</>
          ) : (
            <><Globe className="w-4 h-4 mr-2" /> Start Crawl</>
          )}
        </Button>
      </div>

      {/* Crawl summary */}
      {crawlerData && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
          {[
            { label: "Pages Scanned", value: crawlerData.pages_crawled, icon: <Link2 className="w-4 h-4" /> },
            { label: "robots.txt", value: crawlerData.has_robots_txt ? "Found" : "Not found", icon: <FileText className="w-4 h-4" /> },
            { label: "sitemap.xml", value: crawlerData.has_sitemap ? "Found" : "Not found", icon: <FileText className="w-4 h-4" /> },
            { label: "Signals Detected", value: signals?.total ?? 0, icon: <AlertTriangle className="w-4 h-4" /> },
          ].map(({ label, value, icon }) => (
            <div key={label} className="p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-center">
              <div className="flex items-center justify-center text-slate-400 dark:text-slate-500 mb-1">{icon}</div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">{label}</p>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100 mt-0.5">{value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Page content browser */}
      {crawlerData?.pages?.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
            <Globe className="w-4 h-4" /> Crawled Pages ({crawlerData.pages.length})
          </h4>
          <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
            {crawlerData.pages.map((page, i) => (
              <div key={i} className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden bg-white dark:bg-slate-800">
                <button
                  onClick={() => setExpandedPage(expandedPage === i ? null : i)}
                  className="w-full flex items-center justify-between px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-700/60 transition-colors text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Badge variant="outline" className="text-xs shrink-0">D{page.depth}</Badge>
                    <span className="text-sm text-slate-700 dark:text-slate-300 truncate font-mono">{page.url}</span>
                    <Badge className="text-xs shrink-0 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">{page.status}</Badge>
                  </div>
                  {expandedPage === i ? <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" /> : <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />}
                </button>

                {expandedPage === i && (
                  <div className="border-t border-slate-200 dark:border-slate-700 p-3">
                    <pre className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900 rounded-lg p-3 overflow-x-auto whitespace-pre-wrap break-all max-h-60">
                      {page.extracted_text || 'No text extracted'}
                    </pre>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Signals by domain */}
      {signals && (
        <div className="space-y-4">
          {signals.aea?.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-sm font-bold text-amber-700 dark:text-amber-400 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" /> Attention Exposure Signals (AEA)
              </h4>
              {signals.aea.map((s, i) => <SignalRow key={i} item={s} />)}
            </div>
          )}
          {signals.ais?.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-sm font-bold text-violet-700 dark:text-violet-400 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" /> Attention Equity Signals (AIS)
              </h4>
              {signals.ais.map((s, i) => <SignalRow key={i} item={s} />)}
            </div>
          )}
          {signals.spi?.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-sm font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" /> Safeguard Signals (SPI)
              </h4>
              {signals.spi.map((s, i) => <SignalRow key={i} item={s} />)}
            </div>
          )}
          {signals.aea?.length === 0 && signals.ais?.length === 0 && signals.spi?.length === 0 && (
            <div className="flex items-center gap-2 p-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl text-sm text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4" /> No automated signals detected. Human review still required.
            </div>
          )}
        </div>
      )}

      {/* Ethics notice */}
      <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-800 dark:text-amber-300 font-medium">
        ⚠ All outputs above are automated signals only. They do not constitute C.A.S. scores or certification. Final determination requires accredited human review.
      </div>
    </div>
  );
}