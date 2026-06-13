import * as satellite from 'satellite.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const cacheDir = path.join(__dirname, '..', 'data_cache');
const cacheFilePath = path.join(cacheDir, 'tles.json');

// Ensure cache directory exists
if (!fs.existsSync(cacheDir)) {
  fs.mkdirSync(cacheDir, { recursive: true });
}

// Seed TLEs for offline fallback
const SEED_TLES = {
  "ISS (ZARYA)": {
    name: "ISS (ZARYA)",
    norad_id: "25544",
    tle_line1: "1 25544U 98067A   26159.57638889  .00016717  00000-0  30280-3 0  9995",
    tle_line2: "2 25544  51.6418  24.8430 0005322  93.4561 266.7583 15.49842838571239",
    category: "International Space Station (ISS)",
    country: "US/International",
    orbitType: "LEO",
    missionType: "Scientific"
  },
  "STARLINK-32012": {
    name: "STARLINK-32012",
    norad_id: "54201",
    tle_line1: "1 54201U 22135A   26159.25000000  .00005234  00000-0  23145-3 0  9991",
    tle_line2: "2 54201  53.2145  85.4321 0001421 112.4356 247.9823 15.02342312154321",
    category: "Starlink Constellation",
    country: "US",
    orbitType: "LEO",
    missionType: "Communication"
  },
  "STARLINK-1007": {
    name: "STARLINK-1007",
    norad_id: "44713",
    tle_line1: "1 44713U 19074A   26159.12345678  .00005121  00000-0  21021-3 0  9992",
    tle_line2: "2 44713  53.0012  90.1234 0001452 110.2312 250.2132 15.05123412098234",
    category: "Starlink Constellation",
    country: "US",
    orbitType: "LEO",
    missionType: "Communication"
  },
  "HUBBLE SPACE TELESCOPE": {
    name: "HUBBLE SPACE TELESCOPE",
    norad_id: "20580",
    tle_line1: "1 20580U 90037B   26159.42152778  .00000351  00000-0  11812-4 0  9998",
    tle_line2: "2 20580  28.4687 114.5612 0002871  45.1232 315.1123 14.99234213192312",
    category: "Scientific Missions",
    country: "US",
    orbitType: "LEO",
    missionType: "Scientific"
  },
  "NOAA-19": {
    name: "NOAA-19",
    norad_id: "33591",
    tle_line1: "1 33591U 09005A   26159.61041667  .00000121  00000-0  48212-4 0  9999",
    tle_line2: "2 33591  98.7102 321.4321 0013402 180.2312 179.8923 14.12034231892312",
    category: "Weather Satellites",
    country: "US",
    orbitType: "SSO",
    missionType: "Weather"
  },
  "SENTINEL-3A": {
    name: "SENTINEL-3A",
    norad_id: "41335",
    tle_line1: "1 41335U 16011A   26159.51041667  .00000015  00000-0  12042-4 0  9997",
    tle_line2: "2 41335  98.6512  42.1234 0001150  90.4321 269.8234 14.18021345601234",
    category: "Earth Observation",
    country: "ESA",
    orbitType: "LEO",
    missionType: "Earth Observation"
  },
  "LANDSAT 8": {
    name: "LANDSAT 8",
    norad_id: "39084",
    tle_line1: "1 39084U 13008A   26159.22154321  .00000054  00000-0  34123-4 0  9994",
    tle_line2: "2 39084  98.2014  45.2132 0001151  85.2312 274.9123 14.57102341298451",
    category: "Earth Observation",
    country: "US",
    orbitType: "LEO",
    missionType: "Earth Observation"
  },
  "GOES 16": {
    name: "GOES 16",
    norad_id: "41866",
    tle_line1: "1 41866U 16071A   26159.81023412  .00000012  00000-0  00000-0 0  9993",
    tle_line2: "2 41866   0.0821  80.2312 0001045  95.4213 264.9123  1.00271023014231",
    category: "Weather Satellites",
    country: "US",
    orbitType: "GEO",
    missionType: "Weather"
  },
  "GPS BIIF-1": {
    name: "GPS BIIF-1",
    norad_id: "36585",
    tle_line1: "1 36585U 10022A   26159.41209341  .00000041  00000-0  10000-4 0  9996",
    tle_line2: "2 36585  55.1232 274.2132 0012431 150.2312 210.4321  2.00561234190823",
    category: "Navigation Satellites",
    country: "US",
    orbitType: "MEO",
    missionType: "Navigation"
  },
  "GALILEO-FM1": {
    name: "GALILEO-FM1",
    norad_id: "37846",
    tle_line1: "1 37846U 11060A   26159.35102948  .00000018  00000-0  00000-0 0  9997",
    tle_line2: "2 37846  56.0432 120.4532 0002143  40.2134 320.1234  2.03102341087453",
    category: "Navigation Satellites",
    country: "EU",
    orbitType: "MEO",
    missionType: "Navigation"
  },
  "SENTINEL-2A": {
    name: "SENTINEL-2A",
    norad_id: "40697",
    tle_line1: "1 40697U 15028A   26159.31041667  .00000054  00000-0  10432-4 0  9992",
    tle_line2: "2 40697  98.5612  54.2134 0001140  90.1234 269.9123 14.38021345601234",
    category: "Earth Observation",
    country: "ESA",
    orbitType: "LEO",
    missionType: "Earth Observation"
  },
  "INMARSAT-5 F1": {
    name: "INMARSAT-5 F1",
    norad_id: "39476",
    tle_line1: "1 39476U 13073A   26159.51023192  .00000008  00000-0  00000-0 0  9999",
    tle_line2: "2 39476   0.0341 120.4321 0001041 180.2132 179.9123  1.00273412098234",
    category: "Communication Satellites",
    country: "UK",
    orbitType: "GEO",
    missionType: "Communication"
  }
};

let cachedTLEs = { ...SEED_TLES };

// Initialize by loading cache file if it exists
try {
  if (fs.existsSync(cacheFilePath)) {
    const data = JSON.parse(fs.readFileSync(cacheFilePath, 'utf8'));
    cachedTLEs = { ...SEED_TLES, ...data };
    console.log(`>>> TLE cache loaded. ${Object.keys(cachedTLEs).length} satellites ready.`);
  } else {
    fs.writeFileSync(cacheFilePath, JSON.stringify(SEED_TLES, null, 2), 'utf8');
  }
} catch (err) {
  console.error("Error loading cached TLEs:", err);
}

// Category mapping for CelesTrak groups
const CATEGORY_URLS = {
  "Starlink Constellation": "https://celestrak.org/NORAD/elements/gp.php?GROUP=starlink&FORMAT=tle",
  "Weather Satellites": "https://celestrak.org/NORAD/elements/gp.php?GROUP=weather&FORMAT=tle",
  "Navigation Satellites": "https://celestrak.org/NORAD/elements/gp.php?GROUP=gps-ops&FORMAT=tle",
  "International Space Station (ISS)": "https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=tle",
  "Earth Observation": "https://celestrak.org/NORAD/elements/gp.php?GROUP=resource&FORMAT=tle",
  "Communication Satellites": "https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=tle" // active lists geo/comm elements
};

/**
 * Fetches latest TLE data from CelesTrak for a given category
 */
export async function updateTlesFromCelesTrak() {
  console.log(">>> Fetching latest TLE data from CelesTrak...");
  let updatedCount = 0;

  for (const [category, url] of Object.entries(CATEGORY_URLS)) {
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
      });
      if (!response.ok) {
        console.warn(`Failed to fetch TLEs for ${category} from ${url}. Status: ${response.status} ${response.statusText}`);
        continue;
      }
      
      const text = await response.text();
      const lines = text.split('\n');
      
      for (let i = 0; i < lines.length - 2; i += 3) {
        const name = lines[i].trim();
        const tle1 = lines[i + 1].trim();
        const tle2 = lines[i + 2].trim();

        if (name && tle1.startsWith('1') && tle2.startsWith('2')) {
          const norad_id = tle1.substring(2, 7).trim();
          
          let orbitType = 'LEO';
          const meanMotion = parseFloat(tle2.substring(52, 63).trim());
          if (meanMotion < 1.05) {
            orbitType = 'GEO';
          } else if (meanMotion < 11.0) {
            orbitType = 'MEO';
          }
          
          let missionType = 'Communication';
          if (category.includes("Weather")) missionType = 'Weather';
          else if (category.includes("Observation") || name.includes("SENTINEL") || name.includes("LANDSAT")) missionType = 'Earth Observation';
          else if (category.includes("Navigation") || name.includes("GPS") || name.includes("GSAT")) missionType = 'Navigation';
          else if (category.includes("Station") || name.includes("ISS") || name.includes("CSS")) missionType = 'Scientific';

          let country = 'Global';
          if (name.includes("STARLINK")) country = 'US';
          else if (name.includes("SENTINEL") || name.includes("METEOR")) country = 'EU';
          else if (name.includes("GPS") || name.includes("NOAA")) country = 'US';

          cachedTLEs[name] = {
            name,
            norad_id,
            tle_line1: tle1,
            tle_line2: tle2,
            category,
            country,
            orbitType,
            missionType
          };
          updatedCount++;
        }
      }
    } catch (err) {
      console.warn(`Error updating category ${category}:`, err.message);
    }
  }

  if (updatedCount > 0) {
    try {
      fs.writeFileSync(cacheFilePath, JSON.stringify(cachedTLEs, null, 2), 'utf8');
      console.log(`>>> CelesTrak cache updated successfully: ${updatedCount} satellites added/refreshed.`);
    } catch (e) {
      console.error("Error writing TLE cache file:", e);
    }
  }
}

// Auto update from CelesTrak on boot asynchronously to not block server start
setTimeout(() => {
  updateTlesFromCelesTrak().catch(e => console.error("Error fetching live TLEs on boot:", e));
}, 5000);

/**
 * Propagates all cached TLEs using SGP4 math
 * Returns a list of active satellites with current position coordinates and velocity
 */
export function propagateAllSatellites(currentTime = new Date()) {
  const list = [];
  
  for (const [name, info] of Object.entries(cachedTLEs)) {
    try {
      const satrec = satellite.twoline2satrec(info.tle_line1, info.tle_line2);
      const positionAndVelocity = satellite.propagate(satrec, currentTime);
      
      if (positionAndVelocity.position && positionAndVelocity.velocity) {
        const positionEci = positionAndVelocity.position;
        const velocityEci = positionAndVelocity.velocity;
        
        const gmst = satellite.gstime(currentTime);
        const positionGd = satellite.eciToGeodetic(positionEci, gmst);
        
        const longitude = satellite.degreesLong(positionGd.longitude);
        const latitude = satellite.degreesLat(positionGd.latitude);
        const altitude = positionGd.height; // altitude in km
        
        // Velocity magnitude in km/s
        const velocity = Math.sqrt(
          Math.pow(velocityEci.x, 2) + 
          Math.pow(velocityEci.y, 2) + 
          Math.pow(velocityEci.z, 2)
        ).toFixed(2);

        // Parse launch year and construct launch date string
        const tle1 = info.tle_line1;
        const launchYearPart = tle1.substring(9, 11).trim();
        const launchYearNum = parseInt(launchYearPart);
        const launchYear = isNaN(launchYearNum) ? 'N/A' : (launchYearNum > 50 ? 1900 + launchYearNum : 2000 + launchYearNum);
        const launchDayPart = tle1.substring(11, 14).trim();
        const launchDate = isNaN(launchYearNum) ? 'Unknown' : `${launchYear} (Designator: ${launchYearPart}-${launchDayPart})`;

        // Convert standard ECI relative coordinates to a 3D position vector scaled for the globe (Earth radius is ~6371km, we scale coordinates)
        list.push({
          name: info.name,
          norad_id: info.norad_id,
          category: info.category,
          country: info.country,
          orbitType: info.orbitType,
          missionType: info.missionType,
          tle_line1: info.tle_line1,
          tle_line2: info.tle_line2,
          launchDate: launchDate,
          position: {
            x: positionEci.x,
            y: positionEci.y,
            z: positionEci.z,
            lat: parseFloat(latitude.toFixed(4)),
            lon: parseFloat(longitude.toFixed(4)),
            alt: parseFloat(altitude.toFixed(2))
          },
          velocity: parseFloat(velocity)
        });
      }
    } catch (err) {
      // Propagator error (decayed satellite or malformed lines), skip silently
    }
  }

  return list;
}

/**
 * Computes 100 orbital path points representing one complete orbit
 */
export function getSatelliteOrbitPath(tle1, tle2, steps = 100) {
  const path = [];
  try {
    const satrec = satellite.twoline2satrec(tle1, tle2);
    // Average LEO period is ~90 minutes (5400s)
    const periodMin = 2 * Math.PI / (satrec.no * 24 * 60) * 1440; // in minutes
    const periodMs = periodMin * 60 * 1000;
    const now = Date.now();

    for (let i = 0; i <= steps; i++) {
      const checkTime = new Date(now + (i / steps) * periodMs);
      const posVel = satellite.propagate(satrec, checkTime);
      if (posVel.position) {
        path.push([posVel.position.x, posVel.position.y, posVel.position.z]);
      }
    }
  } catch (err) {
    console.error("Error calculating orbit path:", err);
  }
  return path;
}
