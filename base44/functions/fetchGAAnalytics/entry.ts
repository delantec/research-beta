import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('google_analytics');
    
    // Get measurement ID from ResearchSetting
    const settings = await base44.asServiceRole.entities.ResearchSetting.filter({ setting_key: 'ga4_measurement_id' });
    const measurementId = settings.length > 0 ? JSON.parse(settings[0].setting_value) : null;
    
    if (!measurementId) {
      return Response.json({ 
        pageTraffic: [], 
        countries: [], 
        locations: [], 
        osBreakdown: [], 
        referrers: [] 
      });
    }

    // Convert measurement ID to property ID (GA4 uses numeric property ID)
    // For GA4 Data API, we need the numeric property ID, typically derived from the account
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    
    const startDate = sevenDaysAgo.toISOString().split('T')[0];
    const endDate = now.toISOString().split('T')[0];

    // Query GA4 Data API using the measurement ID to get property ID
    const metadataRes = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${measurementId}:getMetadata`, {
      headers: { 'Authorization': `Bearer ${accessToken}` }
    });
    
    if (!metadataRes.ok) {
      return Response.json({ 
        pageTraffic: [], 
        countries: [], 
        locations: [], 
        osBreakdown: [], 
        referrers: [] 
      });
    }

    const propertyId = measurementId;

    // Fetch data from GA4 Data API
    const gaDataRes = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        dateRanges: [{ startDate, endDate }],
        metrics: [{ name: 'activeUsers' }, { name: 'screenPageViews' }],
        dimensions: [{ name: 'pagePath' }, { name: 'country' }, { name: 'region' }, { name: 'city' }, { name: 'deviceCategory' }, { name: 'source' }]
      })
    });

    const gaData = await gaDataRes.json();
    
    if (!gaData.rows || gaData.rows.length === 0) {
      return Response.json({ 
        pageTraffic: [], 
        countries: [], 
        locations: [], 
        osBreakdown: [], 
        referrers: [] 
      });
    }

    // Process GA data
    const pageMap = {};
    const countryMap = {};
    const stateMap = {};
    const cityMap = {};
    const deviceMap = {};
    const sourceMap = {};

    gaData.rows.forEach(row => {
      const [pagePath, country, region, city, device, source] = row.dimensionValues.map(d => d.value);
      const views = parseInt(row.metricValues[1].value) || 0;

      if (pagePath && views > 0) pageMap[pagePath] = (pageMap[pagePath] || 0) + views;
      if (country && views > 0) countryMap[country] = (countryMap[country] || 0) + views;
      if (region && views > 0) stateMap[region] = (stateMap[region] || 0) + views;
      if (city && views > 0) cityMap[city] = (cityMap[city] || 0) + views;
      if (device && views > 0) deviceMap[device] = (deviceMap[device] || 0) + views;
      if (source && views > 0) sourceMap[source] = (sourceMap[source] || 0) + views;
    });

    const pageTraffic = Object.entries(pageMap)
      .map(([page, count]) => ({ page: page.replace(/^\//, ''), count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    const countries = Object.entries(countryMap)
      .map(([country, count]) => ({ country, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // Merge cities with their states
    const locationPairs = {};
    gaData.rows.forEach(row => {
      const [, country, region, city] = row.dimensionValues.map(d => d.value);
      const views = parseInt(row.metricValues[1].value) || 0;
      if (city && region && views > 0) {
        const key = `${city}, ${region}`;
        locationPairs[key] = (locationPairs[key] || 0) + views;
      }
    });

    const locations = Object.entries(locationPairs)
      .map(([location, count]) => ({ location, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const osBreakdown = Object.entries(deviceMap)
      .map(([device, count]) => ({ os: device, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    const referrers = Object.entries(sourceMap)
      .map(([source, count]) => ({ source, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return Response.json({
      pageTraffic,
      countries,
      locations,
      osBreakdown,
      referrers
    });
  } catch (error) {
    console.error('GA Analytics error:', error);
    return Response.json({ 
      error: error.message,
      pageTraffic: [], 
      countries: [], 
      locations: [], 
      osBreakdown: [], 
      referrers: [] 
    }, { status: 500 });
  }
});