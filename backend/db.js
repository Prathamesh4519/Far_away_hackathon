import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_FILE = path.join(__dirname, 'data.json');

const INITIAL_SATELLITES = [
  {
    id: "sat-1",
    name: "ISS (ZARYA)",
    norad_id: "25544",
    tle_line1: "1 25544U 98067A   26159.57638889  .00016717  00000-0  30280-3 0  9995",
    tle_line2: "2 25544  51.6418  24.8430 0005322  93.4561 266.7583 15.49842838571239",
    fuel_budget: 450.0, // delta-V in m/s
    current_position: { x: 0, y: 0, z: 0, lat: 0, lon: 0, alt: 420 },
    risk_status: "safe"
  },
  {
    id: "sat-2",
    name: "STARLINK-32012",
    norad_id: "54201",
    tle_line1: "1 54201U 22135A   26159.25000000  .00005234  00000-0  23145-3 0  9991",
    tle_line2: "2 54201  53.2145  85.4321 0001421 112.4356 247.9823 15.02342312154321",
    fuel_budget: 120.0,
    current_position: { x: 0, y: 0, z: 0, lat: 0, lon: 0, alt: 540 },
    risk_status: "safe"
  },
  {
    id: "sat-3",
    name: "HUBBLE SPACE TELESCOPE",
    norad_id: "20580",
    tle_line1: "1 20580U 90037B   26159.42152778  .00000351  00000-0  11812-4 0  9998",
    tle_line2: "2 20580  28.4687 114.5612 0002871  45.1232 315.1123 14.99234213192312",
    fuel_budget: 310.0,
    current_position: { x: 0, y: 0, z: 0, lat: 0, lon: 0, alt: 535 },
    risk_status: "safe"
  },
  {
    id: "sat-4",
    name: "NOAA-19",
    norad_id: "33591",
    tle_line1: "1 33591U 09005A   26159.61041667  .00000121  00000-0  48212-4 0  9999",
    tle_line2: "2 33591  98.7102 321.4321 0013402 180.2312 179.8923 14.12034231892312",
    fuel_budget: 180.0,
    current_position: { x: 0, y: 0, z: 0, lat: 0, lon: 0, alt: 850 },
    risk_status: "safe"
  },
  {
    id: "sat-5",
    name: "SENTINEL-3A",
    norad_id: "41335",
    tle_line1: "1 41335U 16011A   26159.51041667  .00000015  00000-0  12042-4 0  9997",
    tle_line2: "2 41335  98.6512  42.1234 0001150  90.4321 269.8234 14.18021345601234",
    fuel_budget: 290.0,
    current_position: { x: 0, y: 0, z: 0, lat: 0, lon: 0, alt: 810 },
    risk_status: "safe"
  },
  {
    id: "sat-6",
    name: "ONEWEB-0042",
    norad_id: "45115",
    tle_line1: "1 45115U 20008E   26159.12345678  .00000054  00000-0  10423-4 0  9992",
    tle_line2: "2 45115  87.9012 190.2312 0001021 220.4532 139.8123 12.87102341254321",
    fuel_budget: 95.0,
    current_position: { x: 0, y: 0, z: 0, lat: 0, lon: 0, alt: 1200 },
    risk_status: "safe"
  }
];

const INITIAL_TASKS = [
  {
    id: "task-1",
    satellite_id: "sat-1",
    task_name: "Atmospheric Density Science Scan",
    window_start: 2, // hour offset from now
    window_end: 4,
    priority: 3, // 1 (low) - 5 (critical)
    fuel_cost: 0,
    risk_level: "low",
    status: "scheduled"
  },
  {
    id: "task-2",
    satellite_id: "sat-1",
    task_name: "ESA Telemetry Ground Station Pass",
    window_start: 5,
    window_end: 6,
    priority: 5,
    fuel_cost: 0,
    risk_level: "low",
    status: "scheduled"
  },
  {
    id: "task-3",
    satellite_id: "sat-2",
    task_name: "Broadband Grid Traffic Optimization",
    window_start: 1,
    window_end: 4,
    priority: 2,
    fuel_cost: 5,
    risk_level: "low",
    status: "scheduled"
  },
  {
    id: "task-4",
    satellite_id: "sat-3",
    task_name: "Deep Field Galaxy Spectrometry",
    window_start: 3,
    window_end: 8,
    priority: 4,
    fuel_cost: 0,
    risk_level: "low",
    status: "scheduled"
  },
  {
    id: "task-5",
    satellite_id: "sat-3",
    task_name: "Antenna Gyroscope Re-calibration",
    window_start: 9,
    window_end: 10,
    priority: 3,
    fuel_cost: 2,
    risk_level: "low",
    status: "scheduled"
  },
  {
    id: "task-6",
    satellite_id: "sat-4",
    task_name: "Hurricane Tracker Thermal Imaging",
    window_start: 6,
    window_end: 8,
    priority: 5,
    fuel_cost: 0,
    risk_level: "low",
    status: "scheduled"
  },
  {
    id: "task-7",
    satellite_id: "sat-5",
    task_name: "Oceanic Algae Bloom Mapping",
    window_start: 12,
    window_end: 15,
    priority: 3,
    fuel_cost: 5,
    risk_level: "low",
    status: "scheduled"
  },
  {
    id: "task-8",
    satellite_id: "sat-6",
    task_name: "Polar Ground Station Uplink",
    window_start: 4,
    window_end: 5,
    priority: 4,
    fuel_cost: 8,
    risk_level: "low",
    status: "scheduled"
  }
];

export function readDB() {
  try {
    if (!fs.existsSync(DB_FILE)) {
      resetDB();
    }
    const data = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(data);
  } catch (err) {
    console.error("Error reading database:", err);
    return { satellites: INITIAL_SATELLITES, tasks: INITIAL_TASKS, conjunctions: [], debates: [], whatIfSimulations: [] };
  }
}

export function writeDB(data) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error("Error writing database:", err);
  }
}

export function resetDB() {
  const data = {
    satellites: JSON.parse(JSON.stringify(INITIAL_SATELLITES)),
    tasks: JSON.parse(JSON.stringify(INITIAL_TASKS)),
    conjunctions: [],
    debates: [],
    whatIfSimulations: []
  };
  writeDB(data);
  return data;
}
