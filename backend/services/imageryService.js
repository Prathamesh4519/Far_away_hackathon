// Earth Observation Landsat/Sentinel Imagery Database & AI intelligence Service

const MOCK_OBSERVATIONS = [
  {
    locationName: "Mediterranean Sea Coastline",
    lat: 35.12,
    lon: -120.45,
    history: [
      {
        id: "img-med-1",
        timestamp: new Date(Date.now() - 3 * 3600 * 1000).toISOString(), // 3 hours ago
        imageUrl: "/images/earth_observation_1.jpg",
        source: "Sentinel-2A",
        resolution: "10m / px",
        cloudCoverage: 4.8,
        observationType: "Multispectral Coastline Sweep",
        aiSummary: "Coastal observation nominal. High-density agricultural structures verified. Cloud coverage 4.8%. Wave pattern dispersion indicates calm sea conditions.",
        anomalies: "None detected."
      },
      {
        id: "img-med-2",
        timestamp: new Date(Date.now() - 5 * 24 * 3600 * 1000).toISOString(), // 5 days ago
        imageUrl: "/images/earth_observation_3.jpg",
        source: "Sentinel-2B",
        resolution: "10m / px",
        cloudCoverage: 14.2,
        observationType: "Multispectral Coastline Sweep",
        aiSummary: "Observation complete. Identified minor sediment runoff from local river output. Cloud coverage 14.2%.",
        anomalies: "Slight localized turbidity near shorelines."
      },
      {
        id: "img-med-3",
        timestamp: new Date(Date.now() - 22 * 24 * 3600 * 1000).toISOString(), // 22 days ago
        imageUrl: "/images/earth_observation_2.jpg",
        source: "Landsat 8",
        resolution: "30m / px",
        cloudCoverage: 38.5,
        observationType: "Thermal Infrared Sensor (TIRS)",
        aiSummary: "Infrared thermal scan. Normal sea surface temperature gradients observed. Dense cloud deck blocking Eastern quadrants.",
        anomalies: "Localized coastal heat plumes from power stations within standard thermal limit (+1.2°C)."
      }
    ]
  },
  {
    locationName: "London Urban Heat Sector",
    lat: 51.50,
    lon: -0.12,
    history: [
      {
        id: "img-lon-1",
        timestamp: new Date(Date.now() - 6 * 3600 * 1000).toISOString(), // 6 hours ago
        imageUrl: "/images/earth_observation_3.jpg",
        source: "Sentinel-2B",
        resolution: "10m / px",
        cloudCoverage: 1.2,
        observationType: "Shortwave Infrared (SWIR) Moisture Scan",
        aiSummary: "High-resolution SWIR capture of urban center. Building thermal reflection indicates standard heat island distribution. Cloud cover exceptionally low.",
        anomalies: "Significant concrete thermal retention detected in central finance district."
      },
      {
        id: "img-lon-2",
        timestamp: new Date(Date.now() - 4 * 24 * 3600 * 1000).toISOString(), // 4 days ago
        imageUrl: "/images/earth_observation_1.jpg",
        source: "Sentinel-2A",
        resolution: "10m / px",
        cloudCoverage: 28.6,
        observationType: "Visible RGB Vegetation Scan",
        aiSummary: "Visible light capture. Metropolitan green spaces show optimal chlorophyll absorption profile. Cloud cover 28.6%.",
        anomalies: "Slight vegetation stress identified in outer park systems due to low weekly precipitation."
      },
      {
        id: "img-lon-3",
        timestamp: new Date(Date.now() - 25 * 24 * 3600 * 1000).toISOString(), // 25 days ago
        imageUrl: "/images/earth_observation_2.jpg",
        source: "Landsat 9",
        resolution: "30m / px",
        cloudCoverage: 55.4,
        observationType: "Multispectral OLI Sensor",
        aiSummary: "Standard optical imagery. Broad cloud ceiling covering 55% of the frame. Agricultural limits around city perimeter remain nominal.",
        anomalies: "None detected."
      }
    ]
  },
  {
    locationName: "Arabian Sea Cyclone Vector",
    lat: 15.42,
    lon: 65.23,
    history: [
      {
        id: "img-ara-1",
        timestamp: new Date(Date.now() - 1 * 3600 * 1000).toISOString(), // 1 hour ago
        imageUrl: "/images/earth_observation_2.jpg",
        source: "Landsat 8",
        resolution: "30m / px",
        cloudCoverage: 92.4,
        observationType: "Meteorological Cloud Structure Scan",
        aiSummary: "High-density cyclone eye formation verified over central coordinates. Spiral wind structure extending outwards with extreme pressure gradients.",
        anomalies: "CRITICAL: Torrential cloud density patterns indicate imminent cyclonic drift towards coastal shipping channels."
      },
      {
        id: "img-ara-2",
        timestamp: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(), // 3 days ago
        imageUrl: "/images/earth_observation_3.jpg",
        source: "Sentinel-2A",
        resolution: "10m / px",
        cloudCoverage: 45.0,
        observationType: "Meteorological Cloud Structure Scan",
        aiSummary: "Developing low-pressure convective cells detected. Early stage rotation visible in vapor profiles. Cloud coverage 45%.",
        anomalies: "Low-pressure anomaly tracking north-northwest."
      },
      {
        id: "img-ara-3",
        timestamp: new Date(Date.now() - 15 * 24 * 3600 * 1000).toISOString(), // 15 days ago
        imageUrl: "/images/earth_observation_1.jpg",
        source: "Sentinel-2B",
        resolution: "10m / px",
        cloudCoverage: 8.5,
        observationType: "Visible RGB Ocean Sweep",
        aiSummary: "Clear sky sea sweep. Surface ocean winds normal, no cloud formations. Water temperature constant at 28.5°C.",
        anomalies: "None detected."
      }
    ]
  }
];

/**
 * Returns latest observations matching target coordinates
 */
export function getImageryByCoordinates(lat, lon, timeRange = 'all') {
  // Find closest location by distance
  let bestMatch = MOCK_OBSERVATIONS[0];
  let minDistance = Infinity;

  for (const obs of MOCK_OBSERVATIONS) {
    const dist = Math.sqrt(Math.pow(obs.lat - lat, 2) + Math.pow(obs.lon - lon, 2));
    if (dist < minDistance) {
      minDistance = dist;
      bestMatch = obs;
    }
  }

  // Filter history by time parameter
  const cutoffTime = new Date();
  if (timeRange === '24h') {
    cutoffTime.setHours(cutoffTime.getHours() - 24);
  } else if (timeRange === 'week') {
    cutoffTime.setDate(cutoffTime.getDate() - 7);
  } else if (timeRange === 'month') {
    cutoffTime.setDate(cutoffTime.getDate() - 30);
  }

  const filteredHistory = bestMatch.history.filter(item => {
    if (timeRange === 'all') return true;
    return new Date(item.timestamp) >= cutoffTime;
  });

  return {
    locationName: bestMatch.locationName,
    lat: bestMatch.lat,
    lon: bestMatch.lon,
    history: filteredHistory
  };
}

/**
 * Generates an AI analyst summary for a given satellite image
 */
export function generateImageIntelligenceReport(imageId) {
  let matchedImage = null;
  for (const obs of MOCK_OBSERVATIONS) {
    const found = obs.history.find(img => img.id === imageId);
    if (found) {
      matchedImage = found;
      break;
    }
  }

  if (!matchedImage) {
    return {
      description: "Generic Earth surface observation scan.",
      anomalies: "None detected in local quadrants.",
      suggestion: "Maintain standard telemetry tracking schedules.",
      freshnessIndex: "nominal"
    };
  }

  // Base suggestions on anomaly flags
  let suggestion = "Constellation sensors nominal. Schedule regular passes.";
  if (matchedImage.cloudCoverage > 80) {
    suggestion = "WARNING: Heavy cloud ceiling blocks visible spectrum. Schedule synthetic aperture radar (SAR) or microwave sensors for next passes.";
  } else if (matchedImage.anomalies.includes("CRITICAL")) {
    suggestion = "URGENT: Dispatch atmospheric sounding payloads to monitor cyclonic rotation vectors. Alert maritime shipping channels.";
  } else if (matchedImage.anomalies.includes("stress")) {
    suggestion = "RECOMMENDED: Focus multispectral agricultural scanning over rural zones to assess moisture depletion rates.";
  }

  return {
    description: matchedImage.aiSummary,
    anomalies: matchedImage.anomalies,
    suggestion: suggestion,
    freshnessIndex: matchedImage.cloudCoverage < 10 ? "excellent" : (matchedImage.cloudCoverage < 50 ? "good" : "restricted")
  };
}
