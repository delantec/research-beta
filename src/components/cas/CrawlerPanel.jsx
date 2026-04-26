import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Globe, Loader2, CheckCircle2, FileText, Link2, AlertTriangle, RefreshCw } from "lucide-react";
import { runSignalDetection } from "@/lib/signalDetection";
import { useToast } from "@/components/ui/use-toast";
import { mapCrawlerDataToCAS } from "@/lib/crawlerToCAS";
import { calculateAPI } from "@/lib/casASM";

const SIGNAL_COLORS = { AEA: "bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300", AIS: "bg-violet-100 dark:bg-violet-900/40 text-violet-800 dark:text-violet-300", SPI: "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300" };

export default function CrawlerPanel({ assessment, onRefresh }) {
  const [crawling, setCrawling] = useState(false);
  const { toast } = useToast();

  const [crawlerData, setCrawlerData] = useState(null);
  const [signals, setSignals] = useState(null);

  useEffect(() => {
    if (assessment.crawler_data) {
      if (assessment.crawler_data.startsWith('http')) {
        fetch(assessment.crawler_data)
          .then((res) => res.json())
          .then(setCrawlerData)
          .catch(console.error);
      } else {
        try {
          setCrawlerData(JSON.parse(assessment.crawler_data));
        } catch {
          console.error('Failed to parse crawler_data');
        }
      }
    }
  }, [assessment.crawler_data]);

  useEffect(() => {
    if (assessment.detected_signals) {
      if (assessment.detected_signals.startsWith('http')) {
        fetch(assessment.detected_signals)
          .then((res) => res.json())
          .then(setSignals)
          .catch(console.error);
      } else {
        try {
          setSignals(JSON.parse(assessment.detected_signals));
        } catch {
          console.error('Failed to parse detected_signals');
        }
      }
    }
  }, [assessment.detected_signals]);

  const handleCrawl = async () => {
    setCrawling(true);
    try {
      const res = await base44.functions.invoke("crawlWebsite", { url: assessment.primary_url });
      const crawlResult = res.data;

      // Run signal detection on crawled pages
      const detectedSignals = runSignalDetection(crawlResult.pages || []);

      // Upload large crawler data as file
      const crawlerDataJson = JSON.stringify({
        origin: crawlResult.origin,
        pages_crawled: crawlResult.pages_crawled,
        has_robots_txt: !!crawlResult.robots_txt,
        has_sitemap: !!crawlResult.sitemap_xml,
        pages: crawlResult.pages,
      });
      
      const crawlerDataBlob = new Blob([crawlerDataJson], { type: 'application/json' });
      const crawlerDataFile = new File([crawlerDataBlob], 'crawler_data.json');
      
      // Upload signals as file
      const signalsJson = JSON.stringify(detectedSignals);
      const signalsBlob = new Blob([signalsJson], { type: 'application/json' });
      const signalsFile = new File([signalsBlob], 'detected_signals.json');

      const [crawlerRes, signalsRes] = await Promise.all([
        base44.integrations.Core.UploadFile({ file: crawlerDataFile }),
        base44.integrations.Core.UploadFile({ file: signalsFile }),
      ]);

      // Save URL references to the assessment
      await base44.entities.Assessment.update(assessment.id, {
        crawler_data: crawlerRes.file_url,
        detected_signals: signalsRes.file_url,
      });

      // Map crawler data → CAS parameters and push to SocialPressureInput
      const casParams = mapCrawlerDataToCAS(
        {
          pages_crawled: crawlResult.pages_crawled,
          has_robots_txt: !!crawlResult.robots_txt,
          has_sitemap: !!crawlResult.sitemap_xml,
          pages: crawlResult.pages,
        },
        detectedSignals
      );
      const api = calculateAPI(casParams);

      // Upsert: check if a record for this assessment already exists
      const existing = await base44.entities.SocialPressureInput.filter({ assessment_id: assessment.id, platform: "Website" });
      if (existing && existing.length > 0) {
        await base44.entities.SocialPressureInput.update(existing[0].id, {
          ...casParams,
          attention_pressure_index: api,
          website_url: assessment.primary_url,
          website_label: assessment.system_product_name || assessment.organization_name,
          platform: "Website",
        });
      } else {
        await base44.entities.SocialPressureInput.create({
          ...casParams,
          attention_pressure_index: api,
          website_url: assessment.primary_url,
          website_label: assessment.system_product_name || assessment.organization_name,
          assessment_id: assessment.id,
          platform: "Website",
        });
      }

      toast({ title: "Crawl complete", description: `Scanned ${crawlResult.pages_crawled} pages. ${detectedSignals.total} signals detected. Social Pressure card updated.` });
      onRefresh?.();
    } catch (err) {
      toast({ title: "Crawl failed", description: err.message, variant: "destructive" });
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

  return (
    <div className="space-y-5">
      {/* Crawl trigger */}
      <div className="flex items-center justify-between gap-4 p-4 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl">
        <div className="flex items-center gap-3">
          <Globe className="w-5 h-5 text-indigo-600" />
          <div>
            <p className="font-semibold text-slate-800 dark:text-slate-100 text-sm">Website Crawler</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {crawlerData
                ? `Last crawl: ${crawlerData.pages_crawled} pages scanned`
                : "No crawl performed yet"}
            </p>
          </div>
        </div>
        <Button
          onClick={handleCrawl}
          disabled={crawling}
          size="sm"
          className="bg-indigo-600 hover:bg-indigo-700 text-white"
        >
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
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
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
        ⚠ All outputs above are automated signals only. They do not constitute CAS scores or certification. Final determination requires accredited human review.
      </div>
    </div>
  );
}