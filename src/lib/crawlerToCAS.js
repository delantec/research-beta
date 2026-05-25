/**
 * Maps website crawler data → CAS pressure parameters.
 * Uses structural signals from crawled pages to derive equivalent
 * CAS subsystem metrics (same parameters as social media platforms).
 */

/**
 * Given crawlerData and detected signals, derive CAS pressure parameters.
 * @param {object} crawlerData - { pages_crawled, has_robots_txt, has_sitemap, pages }
 * @param {object} signals - { aea: [], ais: [], spi: [], total }
 * @returns {object} CAS parameters matching SocialPressureInput fields
 */
export function mapCrawlerDataToCAS(crawlerData, signals) {
  const pageCount = crawlerData?.pages_crawled ?? 0;
  const pages = crawlerData?.pages ?? [];
  const totalSignals = signals?.total ?? 0;
  const aeaCount = signals?.aea?.length ?? 0;
  const aisCount = signals?.ais?.length ?? 0;
  const spiCount = signals?.spi?.length ?? 0;

  // content_frequency: derived from page count (0-100)
  // More pages = more content exposure pressure
  const content_frequency = Math.min(100, Math.round(pageCount * 4));

  // algorithmic_amplification: derived from lack of safeguards (robots.txt, sitemap)
  // Missing safeguards → higher amplification risk (0-10)
  let algBase = 5;
  if (!crawlerData?.has_robots_txt) algBase += 1.5;
  if (!crawlerData?.has_sitemap) algBase += 0.5;
  // More AEA signals = higher algorithmic amplification
  algBase += Math.min(3, aeaCount * 0.5);
  const algorithmic_amplification = Math.min(10, Math.round(algBase * 10) / 10);

  // emotional_salience: derived from AEA signals (attention/emotional manipulation patterns)
  const emotional_salience = Math.min(10, Math.round((2 + aeaCount * 0.8) * 10) / 10);

  // engagement_velocity: derived from AIS signals (interaction/equity patterns)
  const engagement_velocity = Math.min(10, Math.round((2 + aisCount * 0.9) * 10) / 10);

  // feedback_intensity: derived from total signal density across all domains
  const signalDensity = pageCount > 0 ? totalSignals / pageCount : 0;
  const feedback_intensity = Math.min(10, Math.round((2 + signalDensity * 2 + spiCount * 0.4) * 10) / 10);

  // Store raw metrics for display on the card
  const crawler_metrics = JSON.stringify({
    pages_crawled: pageCount,
    has_robots_txt: crawlerData?.has_robots_txt,
    has_sitemap: crawlerData?.has_sitemap,
    total_signals: totalSignals,
    aea_signals: aeaCount,
    ais_signals: aisCount,
    spi_signals: spiCount,
  });

  return {
    content_frequency,
    algorithmic_amplification,
    emotional_salience,
    engagement_velocity,
    feedback_intensity,
    crawler_metrics,
  };
}