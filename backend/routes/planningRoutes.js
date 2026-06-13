import express from 'express';
import { Mission } from '../models/Mission.js';
import { ProjectInfo } from '../models/ProjectInfo.js';
import { OrbitDesign } from '../models/OrbitDesign.js';
import { Payload } from '../models/Payload.js';
import { ObservationTarget } from '../models/ObservationTarget.js';
import { GroundStation } from '../models/GroundStation.js';
import { CommunicationPlan } from '../models/CommunicationPlan.js';
import { TradeOffOption } from '../models/TradeOffOption.js';
import { WhatIfSimulation } from '../models/WhatIfSimulation.js';
import { ConflictDetection } from '../models/ConflictDetection.js';
import { MissionSuccessScore } from '../models/MissionSuccessScore.js';
import { ConstellationPlan } from '../models/ConstellationPlan.js';
import { RiskAssessment } from '../models/RiskAssessment.js';
import { ScheduleEvent } from '../models/ScheduleEvent.js';

const router = express.Router();

// Helper to calculate orbital period in minutes
const calculateOrbitalPeriod = (altitude) => {
  const R_earth = 6371.0; // km
  const mu = 398600.44; // km^3/s^2
  const semiMajorAxis = R_earth + altitude;
  const periodSeconds = 2 * Math.PI * Math.sqrt(Math.pow(semiMajorAxis, 3) / mu);
  return Math.round((periodSeconds / 60.0) * 10) / 10;
};

// Helper to estimate success score based on parameters
const estimateSuccessScore = (fuel, power, stations, altitude, riskTolerance) => {
  let score = 80;
  if (fuel > 80) score += 5;
  if (power > 1000) score += 5;
  score += Math.min(stations * 3, 10);
  if (altitude > 500 && altitude < 800) score += 5;
  if (riskTolerance === 'LOW') score += 5;
  if (riskTolerance === 'HIGH') score -= 10;
  return Math.min(Math.max(score, 30), 99);
};

// Helper to estimate fuel margin percentage
const estimateFuelMargin = (dryMass, propMass, allocations) => {
  const totalAllocated = Object.values(allocations).reduce((a, b) => a + b, 0);
  const wetMass = dryMass + propMass;
  const remaining = propMass - (totalAllocated * propMass / 300); // mock allocation
  return Math.round(Math.max((remaining / propMass) * 100, 5));
};

// 1. GET /api/planning/missions
router.get('/missions', async (req, res) => {
  try {
    const list = await Mission.find({});
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/planning/missions/by-name/:name
router.get('/missions/by-name/:name', async (req, res) => {
  try {
    const searchName = req.params.name.trim().toLowerCase();
    const list = await Mission.find({});
    const mission = list.find(m => m.missionName && m.missionName.toLowerCase() === searchName);
    if (!mission) {
      return res.status(404).json({ error: `Mission "${req.params.name}" not found.` });
    }

    const missionId = mission._id;
    // Fetch related records
    const projectInfo = await ProjectInfo.findOne({ missionId });
    const orbitDesign = await OrbitDesign.findOne({ missionId });
    const payloads = await Payload.find({ missionId });
    const targets = await ObservationTarget.find({ missionId });
    const groundStations = await GroundStation.find({ missionId });
    const commPlan = await CommunicationPlan.findOne({ missionId });
    const tradeOffs = await TradeOffOption.find({ missionId });
    const conflicts = await ConflictDetection.findOne({ missionId });
    const successScore = await MissionSuccessScore.findOne({ missionId });
    const constellationPlan = await ConstellationPlan.findOne({ missionId });
    const risks = await RiskAssessment.findOne({ missionId });

    res.json({
      mission,
      projectInfo,
      orbitDesign,
      payloads,
      targets,
      groundStations,
      commPlan,
      tradeOffs,
      conflicts: conflicts?.conflicts || [],
      successScore,
      constellationPlan,
      risks: risks?.risks || []
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. GET /api/planning/missions/:id
router.get('/missions/:id', async (req, res) => {
  try {
    const mission = await Mission.findById(req.params.id);
    if (!mission) return res.status(404).json({ error: "Mission not found" });

    // Fetch related records
    const projectInfo = await ProjectInfo.findOne({ missionId: mission._id });
    const orbitDesign = await OrbitDesign.findOne({ missionId: mission._id });
    const payloads = await Payload.find({ missionId: mission._id });
    const targets = await ObservationTarget.find({ missionId: mission._id });
    const groundStations = await GroundStation.find({ missionId: mission._id });
    const commPlan = await CommunicationPlan.findOne({ missionId: mission._id });
    const tradeOffs = await TradeOffOption.find({ missionId: mission._id });
    const conflicts = await ConflictDetection.findOne({ missionId: mission._id });
    const successScore = await MissionSuccessScore.findOne({ missionId: mission._id });
    const constellationPlan = await ConstellationPlan.findOne({ missionId: mission._id });
    const risks = await RiskAssessment.findOne({ missionId: mission._id });

    res.json({
      mission,
      projectInfo,
      orbitDesign,
      payloads,
      targets,
      groundStations,
      commPlan,
      tradeOffs,
      conflicts: conflicts?.conflicts || [],
      successScore,
      constellationPlan,
      risks: risks?.risks || []
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. DELETE /api/planning/missions/:id
router.delete('/missions/:id', async (req, res) => {
  try {
    const id = req.params.id;
    await Mission.deleteOne({ _id: id });
    await ProjectInfo.deleteMany({ missionId: id });
    await OrbitDesign.deleteMany({ missionId: id });
    await Payload.deleteMany({ missionId: id });
    await ObservationTarget.deleteMany({ missionId: id });
    await GroundStation.deleteMany({ missionId: id });
    await CommunicationPlan.deleteMany({ missionId: id });
    await TradeOffOption.deleteMany({ missionId: id });
    await WhatIfSimulation.deleteMany({ missionId: id });
    await ConflictDetection.deleteMany({ missionId: id });
    await MissionSuccessScore.deleteMany({ missionId: id });
    await ConstellationPlan.deleteMany({ missionId: id });
    await RiskAssessment.deleteMany({ missionId: id });
    await ScheduleEvent.deleteMany({ missionId: id });

    res.json({ success: true, message: "Mission and all aerospace plans deleted." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. POST /api/planning/generate
// Dynamic aerospace calculations helpers
const getCategoryDetails = (objective, projectInputs) => {
  const obj = objective.toLowerCase();
  let category = "Earth Observation";
  let missionType = "Earth Observation";
  let name = projectInputs.projectName || "TerraScan Climate Observer";
  let durationVal = projectInputs.preferredDuration ? parseInt(projectInputs.preferredDuration) : 5;
  let durationUnit = "Years";
  let budgetTier = projectInputs.budgetLevel || "BALANCED";

  // Orbital parameters defaults
  let orbitType = "Sun-Synchronous Orbit (SSO)";
  let altitude = 680;
  let inclination = 98.15;
  let eccentricity = 0.00012;
  let groundTrackCycle = 14; 

  // Payloads
  let payloads = [];
  // Targets
  let targets = [];
  // Ground Stations
  let stations = [];
  // Comm Plan
  let freqBand = "Ka-Band";
  let downlinkCap = "250 Mbps";
  let uplinkCap = "2 Mbps";
  let linkMargin = "4.2 dB";

  // Subsystems / specs
  let dryMass = 240;
  let propMass = 80;
  let solarPeak = 1800;
  let batCap = 110;
  let launchVehicle = projectInputs.launchPreference || "Falcon 9 Block 5";
  let launchSite = "Vandenberg Space Force Base, SLC-4E";

  if (obj.includes("fire") || obj.includes("forest") || obj.includes("burn") || obj.includes("wildfire") || obj.includes("bushfire")) {
    category = "Disaster Monitoring";
    missionType = "Disaster Monitoring";
    if (!projectInputs.projectName) name = "IgnisGuard LEO Tracker";
    altitude = 650;
    inclination = 97.98;
    payloads = [
      { name: "Infrared Optical Scanner (MWIR/LWIR)", purpose: "Thermal anomaly detection", mass: 45, power: 120, dataRate: 150, resolution: "2.0m", accuracy: "0.2K", confidence: 95, rationale: "High thermal sensitivity required to spot forest hot-spots through smoke covers." },
      { name: "Multispectral Camera Array", purpose: "Canopy destruction assessment", mass: 35, power: 80, dataRate: 200, resolution: "0.5m", accuracy: "95%", confidence: 93, rationale: "Visible spectrum mapping helps calculate vegetation index (NDVI) decay." },
      { name: "Atmospheric Radiometer", purpose: "Aerosol emissions tracking", mass: 22, power: 40, dataRate: 50, resolution: "15km", accuracy: "0.01 ppm", confidence: 89, rationale: "Measures greenhouse carbon and monoxide plumes released by forest fires." }
    ];
    targets = [
      { name: "Amazon Rainforest Basin", lat: -3.46, lon: -62.21, priority: "CRITICAL", freq: "3 passes/day", reason: "Active fire zones detection", lighting: "Daylight Optimal", weather: "High sensitivity to cloudcover", dataVolume: 220 },
      { name: "Australian Eucalypt Woodlands", lat: -25.27, lon: 133.77, priority: "HIGH", freq: "2 passes/day", reason: "Seasonal brushfire surveillance", lighting: "High Sun Angle", weather: "Moderate sensitivity", dataVolume: 180 },
      { name: "Siberian Taiga Zone", lat: 61.38, lon: 98.85, priority: "MEDIUM", freq: "1 pass/day", reason: "Boreal forest heat trace", lighting: "Low Sun Angle", weather: "High sensitivity", dataVolume: 120 }
    ];
    stations = [
      { name: "Svalbard Satellite Station", country: "Norway", lat: "78.23", lon: "15.40", visibilityWindow: "14 passes/day", contactDuration: "9.5 min", downlinkCapacity: "450 Mbps", priority: "CRITICAL", coverageScore: 92 },
      { name: "ISRO Bengaluru Station", country: "India", lat: "13.03", lon: "77.51", visibilityWindow: "5 passes/day", contactDuration: "7.2 min", downlinkCapacity: "150 Mbps", priority: "HIGH", coverageScore: 78 }
    ];
  } else if (obj.includes("fish") || obj.includes("fishing") || obj.includes("illegal") || obj.includes("vessel") || obj.includes("maritime") || obj.includes("ship") || obj.includes("ocean") || obj.includes("sea")) {
    category = "Maritime Surveillance";
    missionType = "Maritime Surveillance";
    if (!projectInputs.projectName) name = "OceanGuard Patrol-1";
    altitude = 710;
    inclination = 98.32;
    dryMass = 350;
    propMass = 120;
    solarPeak = 2400;
    batCap = 140;
    launchVehicle = projectInputs.launchPreference || "PSLV-XL (ISRO)";
    launchSite = "Satish Dhawan Space Centre (SHAR), Sriharikota, India";
    payloads = [
      { name: "SAR Radar (Synthetic Aperture)", purpose: "All-weather ship hull detection", mass: 120, power: 480, dataRate: 400, resolution: "1.0m", accuracy: "98%", confidence: 96, rationale: "Active microwave imaging operates day/night and penetrates heavy marine cloud overlays." },
      { name: "Automatic Identification System (AIS) Receiver", purpose: "Vessel transponder logging", mass: 8, power: 15, dataRate: 2, resolution: "N/A", accuracy: "100%", confidence: 98, rationale: "Cross-checks radio-reported vessel coordinates against actual radar detections." },
      { name: "Optical Spot Imager", purpose: "Flag identification", mass: 28, power: 55, dataRate: 180, resolution: "0.3m", accuracy: "92%", confidence: 91, rationale: "Gives ultra-high resolution closeups to identify ship registration markings." }
    ];
    targets = [
      { name: "Indian Ocean EEZ Buffer Zone", lat: -4.56, lon: 80.45, priority: "CRITICAL", freq: "4 passes/day", reason: "Illegal fishing monitoring", lighting: "All Weather (Active SAR)", weather: "Low weather sensitivity", dataVolume: 350 },
      { name: "Strait of Malacca Checkpoint", lat: 1.45, lon: 102.82, priority: "HIGH", freq: "3 passes/day", reason: "Traffic flow & collision avoidance", lighting: "Optimal Daylight", weather: "Moderate optical sensitivity", dataVolume: 280 },
      { name: "Somali Basin Transit Corridor", lat: 5.12, lon: 48.9, priority: "HIGH", freq: "2 passes/day", reason: "Anti-piracy dark vessel tracking", lighting: "Dual Radar/Optical", weather: "Low sensitivity", dataVolume: 240 }
    ];
    stations = [
      { name: "ISRO Port Blair Station", country: "India", lat: "11.62", lon: "92.72", visibilityWindow: "7 passes/day", contactDuration: "8.1 min", downlinkCapacity: "250 Mbps", priority: "CRITICAL", coverageScore: 88 },
      { name: "Svalbard Satellite Station", country: "Norway", lat: "78.23", lon: "15.40", visibilityWindow: "12 passes/day", contactDuration: "9.2 min", downlinkCapacity: "450 Mbps", priority: "HIGH", coverageScore: 85 },
      { name: "Mauritius Ground Station", country: "Mauritius", lat: "-20.24", lon: "57.48", visibilityWindow: "4 passes/day", contactDuration: "6.8 min", downlinkCapacity: "150 Mbps", priority: "MEDIUM", coverageScore: 72 }
    ];
  } else if (obj.includes("comms") || obj.includes("communication") || obj.includes("rural") || obj.includes("internet") || obj.includes("broadband") || obj.includes("india")) {
    category = "Communication";
    missionType = "Communication";
    if (!projectInputs.projectName) name = "GraminLink GEO Relay";
    orbitType = "Geostationary Orbit (GEO)";
    altitude = 35786;
    inclination = 0.02;
    eccentricity = 0.00004;
    groundTrackCycle = 1;
    dryMass = 1200;
    propMass = 850;
    solarPeak = 6800;
    batCap = 250;
    launchVehicle = projectInputs.launchPreference || "GSLV Mk III (ISRO)";
    launchSite = "SDSC, Sriharikota, Second Launch Pad";
    freqBand = "Ku/Ka Band Transponders";
    downlinkCap = "4.5 Gbps";
    uplinkCap = "150 Mbps";
    linkMargin = "6.5 dB";
    payloads = [
      { name: "High-Throughput Ka-Band Transponder Array", purpose: "Broadband data relay", mass: 350, power: 2200, dataRate: 4500, resolution: "N/A", accuracy: "99.99%", confidence: 95, rationale: "Multiple spot beams cover rural geographical zones simultaneously." },
      { name: "C-Band Regional Broadcast Antenna", purpose: "Emergency weather relays", mass: 120, power: 650, dataRate: 150, resolution: "N/A", accuracy: "99.9%", confidence: 97, rationale: "Lower frequency ensures atmospheric penetration during monsoon rains." }
    ];
    targets = [
      { name: "Northeast India Remote Terrains", lat: 26.2, lon: 92.5, priority: "CRITICAL", freq: "Continuous (GEO)", reason: "Broadband deployment", lighting: "N/A", weather: "Monsoon attenuation impact", dataVolume: 1500 },
      { name: "Himalayan Foothills", lat: 31.1, lon: 77.2, priority: "HIGH", freq: "Continuous (GEO)", reason: "Strategic border area comms", lighting: "N/A", weather: "Low sensitivity", dataVolume: 1200 },
      { name: "Lakshadweep Islands", lat: 10.56, lon: 72.64, priority: "MEDIUM", freq: "Continuous (GEO)", reason: "Oceanic rural backhaul", lighting: "N/A", weather: "High humidity impact", dataVolume: 800 }
    ];
    stations = [
      { name: "ISRO MCF Hassan", country: "India", lat: "13.01", lon: "76.10", visibilityWindow: "Continuous (GEO)", contactDuration: "24 hours", downlinkCapacity: "4.5 Gbps", priority: "CRITICAL", coverageScore: 99 },
      { name: "SDSC Sriharikota Earth Station", country: "India", lat: "13.72", lon: "80.22", visibilityWindow: "Continuous (GEO)", contactDuration: "24 hours", downlinkCapacity: "2.5 Gbps", priority: "HIGH", coverageScore: 95 }
    ];
  } else if (obj.includes("glacier") || obj.includes("antarctica") || obj.includes("ice") || obj.includes("snow") || obj.includes("polar")) {
    category = "Climate Monitoring";
    missionType = "Climate Monitoring";
    if (!projectInputs.projectName) name = "CryoScan Polar Orbiter";
    orbitType = "Polar Low Earth Orbit";
    altitude = 750;
    inclination = 89.9;
    dryMass = 290;
    propMass = 95;
    solarPeak = 2100;
    batCap = 120;
    launchVehicle = projectInputs.launchPreference || "Falcon 9 Block 5";
    launchSite = "Vandenberg Space Force Base, SLC-4E";
    payloads = [
      { name: "Radar Altimeter (Poseidon-Class)", purpose: "Ice sheet elevation measurements", mass: 85, power: 190, dataRate: 85, resolution: "0.05m (z)", accuracy: "1.2cm", confidence: 94, rationale: "Dual frequency radar detects millimeter level ice shelf height variations." },
      { name: "Cryo-Imaging Thermal Camera", purpose: "Glacial melt boundary tracking", mass: 42, power: 90, dataRate: 250, resolution: "1.0m", accuracy: "94%", confidence: 92, rationale: "Identifies minor water flows indicating deep thermal ice decay." }
    ];
    targets = [
      { name: "Pine Island Glacier", lat: -75.1, lon: -102.4, priority: "CRITICAL", freq: "2 passes/day", reason: "Ice shelf disintegration tracking", lighting: "Polar Twilight", weather: "Low radar sensitivity", dataVolume: 190 },
      { name: "Larsen C Ice Shelf", lat: -67.5, lon: -62.5, priority: "HIGH", freq: "2 passes/day", reason: "Rift propagation monitoring", lighting: "Low Angle Optical", weather: "High optical sensitivity", dataVolume: 160 },
      { name: "McMurdo Sound Shelf", lat: -77.8, lon: 166.6, priority: "MEDIUM", freq: "1 pass/day", reason: "Base height calibration", lighting: "High reflectivity", weather: "Moderate sensitivity", dataVolume: 100 }
    ];
    stations = [
      { name: "Troll Antarctica Station", country: "Norway/Antarctica", lat: "-72.01", lon: "2.53", visibilityWindow: "11 passes/day", contactDuration: "8.5 min", downlinkCapacity: "300 Mbps", priority: "CRITICAL", coverageScore: 90 },
      { name: "Svalbard Satellite Station", country: "Norway", lat: "78.23", lon: "15.40", visibilityWindow: "12 passes/day", contactDuration: "9.2 min", downlinkCapacity: "450 Mbps", priority: "HIGH", coverageScore: 89 }
    ];
  } else if (obj.includes("mars") || obj.includes("atmosphere") || obj.includes("orbit") || obj.includes("deep space") || obj.includes("planet") || obj.includes("scientific")) {
    category = "Scientific Research";
    missionType = "Scientific Research";
    if (!projectInputs.projectName) name = "AreoClimate Mars Orbiter";
    orbitType = "Areocentric Orbit (Elliptical)";
    altitude = 420;
    inclination = 86.4;
    dryMass = 680;
    propMass = 520;
    solarPeak = 4500;
    batCap = 200;
    launchVehicle = projectInputs.launchPreference || "Ariane 6 / Vulcan";
    launchSite = "Kourou, French Guiana";
    freqBand = "X/Ka-Band Deep Space";
    downlinkCap = "2.2 Mbps";
    uplinkCap = "50 Kbps";
    linkMargin = "3.8 dB";
    payloads = [
      { name: "UV Spectrometer (AreoSense)", purpose: "Atmospheric escape profiling", mass: 55, power: 90, dataRate: 1.2, resolution: "10km", accuracy: "0.02 ppm", confidence: 93, rationale: "Traces oxygen and hydrogen release velocities to evaluate Mars water loss history." },
      { name: "Trace Gas Methane Mapper", purpose: "Trace biosignatures hunt", mass: 85, power: 160, dataRate: 4.8, resolution: "2.5km", accuracy: "0.1 ppb", confidence: 91, rationale: "Spectroscopic identification of atmospheric methane plumes." }
    ];
    targets = [
      { name: "Gale Crater Outcrop", lat: -5.4, lon: 137.8, priority: "CRITICAL", freq: "1 pass/week", reason: "Methane sensor mapping", lighting: "Daylight optimal", weather: "Dust storm sensitive", dataVolume: 240 },
      { name: "Olympus Mons Plumes", lat: 18.6, lon: 226.2, priority: "HIGH", freq: "1 pass/week", reason: "Topographic wind shears", lighting: "High altitude sun", weather: "Moderate sensitivity", dataVolume: 180 },
      { name: "Hellas Planitia Basin", lat: -42.4, lon: 70.5, priority: "MEDIUM", freq: "2 passes/month", reason: "Low elevation pressure tests", lighting: "High reflectivity", weather: "High dust storm sensitivity", dataVolume: 120 }
    ];
    stations = [
      { name: "Goldstone DSN Station (NASA)", country: "USA", lat: "35.42", lon: "-116.89", visibilityWindow: "8 hours/day", contactDuration: "8 hours", downlinkCapacity: "4.0 Mbps", priority: "CRITICAL", coverageScore: 98 },
      { name: "Madrid Deep Space Complex (ESA)", country: "Spain", lat: "40.43", lon: "-4.25", visibilityWindow: "8 hours/day", contactDuration: "8 hours", downlinkCapacity: "4.0 Mbps", priority: "CRITICAL", coverageScore: 96 },
      { name: "Canberra DSN Station", country: "Australia", lat: "-35.40", lon: "148.98", visibilityWindow: "8 hours/day", contactDuration: "8 hours", downlinkCapacity: "4.0 Mbps", priority: "CRITICAL", coverageScore: 97 }
    ];
  } else {
    // Parser fallback
    const capitalizedWords = objective.split(' ').filter(w => w && w[0] === w[0].toUpperCase() && w.toLowerCase() !== 'i' && w.toLowerCase() !== 'the');
    const mainKeyword = capitalizedWords.length > 0 ? capitalizedWords.join(' ') : "Global Earth Observer";
    name = projectInputs.projectName || `${mainKeyword} Satellite`;
    
    if (obj.includes("equator") || obj.includes("tropic")) {
      inclination = 6.0;
      altitude = 600;
    } else if (obj.includes("polar") || obj.includes("climate") || obj.includes("ice") || obj.includes("north") || obj.includes("south")) {
      inclination = 89.0;
      altitude = 720;
    } else {
      inclination = 98.15; // SSO default
    }

    payloads = [
      { name: "Multispectral Panchromatic Imager", purpose: "Surface mapping", mass: 40, power: 90, dataRate: 200, resolution: "0.6m", accuracy: "94%", confidence: 93, rationale: "Visible light band sensor for high-contrast topology observations." }
    ];
    targets = [
      { name: "Sub-Saharan Agricultural Buffer", lat: 12.5, lon: 15.2, priority: "HIGH", freq: "1 pass/day", reason: "Desertification profiling", lighting: "Optimal Zenith", weather: "High cloud sensitivity", dataVolume: 150 }
    ];
    stations = [
      { name: "Svalbard Satellite Station", country: "Norway", lat: "78.23", lon: "15.40", visibilityWindow: "14 passes/day", contactDuration: "9.5 min", downlinkCapacity: "450 Mbps", priority: "CRITICAL", coverageScore: 92 }
    ];
  }

  return {
    category,
    missionType,
    name,
    durationVal,
    durationUnit,
    budgetTier,
    orbitType,
    altitude,
    inclination,
    eccentricity,
    groundTrackCycle,
    payloads,
    targets,
    stations,
    freqBand,
    downlinkCap,
    uplinkCap,
    linkMargin,
    dryMass,
    propMass,
    solarPeak,
    batCap,
    launchVehicle,
    launchSite
  };
};

const computeSSOInclination = (altitude) => {
  const R_earth = 6371.0;
  const mu = 398600.44;
  const J2 = 1.08263e-3;
  const a = R_earth + altitude;
  const omega_dot = 1.991e-7; // rad/s
  const val = - (2.0 / 3.0) * (omega_dot / J2) * Math.pow(a / R_earth, 2) * Math.sqrt(Math.pow(a, 3) / mu);
  if (val < -1 || val > 1) return 98.15; // default fallback
  const incRad = Math.acos(val);
  return Math.round((incRad * 180.0 / Math.PI) * 100) / 100;
};

const computeInsertionBurns = (altitude, isMars, wetMass, propMass) => {
  const R_earth = 6371.0;
  const mu_earth = 398600.44;
  const R_mars = 3389.5;
  const mu_mars = 42828.0;
  const g0 = 9.80665;
  const isp = isMars ? 310 : 220;

  let burns = [];

  if (isMars) {
    const r_peri = R_mars + altitude;
    const r_apo = R_mars + 6000; 
    const a_cap = (r_peri + r_apo) / 2;
    
    const v_esc = Math.sqrt(2 * mu_mars / r_peri);
    const v_approach = Math.sqrt(Math.pow(5.2, 2) + Math.pow(v_esc, 2)); 
    const v_cap = Math.sqrt(mu_mars * (2 / r_peri - 1 / a_cap)); 
    
    const deltaV = Math.abs(v_approach - v_cap) * 1000; 
    const duration = Math.round(deltaV / 5.0); 
    const fuelUsed = Math.round(wetMass * (1 - Math.exp(-deltaV / (g0 * isp))));

    burns.push({
      phase: "Mars Capture Burn (MOI)",
      time: "T+184 Days",
      deltaV: `${Math.round(deltaV)} m/s`,
      duration: `${duration}s`,
      fuelUsed: `${fuelUsed} kg`,
      velocityBefore: `${v_approach.toFixed(3)} km/s`,
      velocityAfter: `${v_cap.toFixed(3)} km/s`
    });

    const v_apo_cap = Math.sqrt(mu_mars * (2 / r_apo - 1 / a_cap));
    const v_apo_circ = Math.sqrt(mu_mars / r_apo);
    const deltaV2 = Math.abs(v_apo_circ - v_apo_cap) * 1000;
    const duration2 = Math.round(deltaV2 / 5.0);
    const fuelUsed2 = Math.round((wetMass - fuelUsed) * (1 - Math.exp(-deltaV2 / (g0 * isp))));

    burns.push({
      phase: "Orbit Circularization (Apoapsis)",
      time: "T+185 Days",
      deltaV: `${Math.round(deltaV2)} m/s`,
      duration: `${duration2}s`,
      fuelUsed: `${fuelUsed2} kg`,
      velocityBefore: `${v_apo_cap.toFixed(3)} km/s`,
      velocityAfter: `${v_apo_circ.toFixed(3)} km/s`
    });
  } else if (altitude > 30000) {
    const v_gto_apo = 1.597;
    const v_geo = 3.075;
    const dV = Math.sqrt(Math.pow(v_gto_apo, 2) + Math.pow(v_geo, 2) - 2 * v_gto_apo * v_geo * Math.cos(28.5 * Math.PI / 180.0));
    const deltaV = dV * 1000; 
    const duration = Math.round(deltaV / 3.0);
    const fuelUsed = Math.round(wetMass * (1 - Math.exp(-deltaV / (g0 * isp))));

    burns.push({
      phase: "GEO Apogee Kick Burn",
      time: "T+5.2h",
      deltaV: `${Math.round(deltaV)} m/s`,
      duration: `${duration}s`,
      fuelUsed: `${fuelUsed} kg`,
      velocityBefore: `${v_gto_apo.toFixed(3)} km/s`,
      velocityAfter: `${v_geo.toFixed(3)} km/s`
    });
  } else {
    const r1 = R_earth + 200.0;
    const r2 = R_earth + altitude;
    if (altitude <= 210) {
      burns.push({
        phase: "LEO Orbit Circularization",
        time: "T+45m",
        deltaV: "15 m/s",
        duration: "18s",
        fuelUsed: `${Math.round(wetMass * (1 - Math.exp(-15 / (g0 * isp))))} kg`,
        velocityBefore: "7.784 km/s",
        velocityAfter: "7.799 km/s"
      });
    } else {
      const a_tx = (r1 + r2) / 2.0;
      const v1 = Math.sqrt(mu_earth / r1);
      const v_tx1 = Math.sqrt(mu_earth * (2.0 / r1 - 1.0 / a_tx));
      const deltaV1 = Math.abs(v_tx1 - v1) * 1000;
      const fuelUsed1 = Math.round(wetMass * (1 - Math.exp(-deltaV1 / (g0 * isp))));

      burns.push({
        phase: "LEO Injection Burn (Perigee)",
        time: "T+15m",
        deltaV: `${Math.round(deltaV1)} m/s`,
        duration: `${Math.round(deltaV1 / 4.0)}s`,
        fuelUsed: `${fuelUsed1} kg`,
        velocityBefore: `${v1.toFixed(3)} km/s`,
        velocityAfter: `${v_tx1.toFixed(3)} km/s`
      });

      const v_tx2 = Math.sqrt(mu_earth * (2.0 / r2 - 1.0 / a_tx));
      const v2 = Math.sqrt(mu_earth / r2);
      const deltaV2 = Math.abs(v2 - v_tx2) * 1000;
      const fuelUsed2 = Math.round((wetMass - fuelUsed1) * (1 - Math.exp(-deltaV2 / (g0 * isp))));

      const r_mean_period = Math.round((2 * Math.PI * Math.sqrt(Math.pow(a_tx, 3) / mu_earth) / 60.0) / 2.0);
      burns.push({
        phase: "Orbit Circularization Burn (Apogee)",
        time: `T+${r_mean_period}m`,
        deltaV: `${Math.round(deltaV2)} m/s`,
        duration: `${Math.round(deltaV2 / 4.0)}s`,
        fuelUsed: `${fuelUsed2} kg`,
        velocityBefore: `${v_tx2.toFixed(3)} km/s`,
        velocityAfter: `${v2.toFixed(3)} km/s`
      });
    }
  }
  return burns;
};

const computeSolarArraySize = (peakPower, isMars) => {
  const flux = isMars ? 589 : 1361;
  const efficiency = 0.295;
  const degradation = 0.75;
  const area = peakPower / (flux * efficiency * degradation);
  return Math.round(area * 10) / 10;
};

const computeEclipseDuration = (altitude, orbitalPeriod, isMars) => {
  const R = isMars ? 3389.5 : 6371.0;
  const a = R + altitude;
  if (altitude > 30000) {
    return { durationMin: 72, fraction: 0.05 };
  }
  const arg = R / a;
  const val = Math.asin(arg);
  const fraction = val / Math.PI;
  const durationMin = orbitalPeriod * fraction;
  return { durationMin: Math.round(durationMin * 10) / 10, fraction };
};

router.post('/generate', async (req, res) => {
  try {
    const { objective, projectInputs = {} } = req.body;
    if (!objective) return res.status(400).json({ error: "Mission objective is required." });

    const obj = objective.toLowerCase();
    const isMars = obj.includes("mars") || obj.includes("atmosphere") || obj.includes("deep space") || obj.includes("planet") || obj.includes("scientific");
    const isp = isMars ? 310 : 220;

    // Dynamic Sizing calculations
    const config = getCategoryDetails(objective, projectInputs);
    let altitude = config.altitude;
    let inclination = config.inclination;
    if (config.orbitType.includes("SSO")) {
      inclination = computeSSOInclination(altitude);
    }

    const orbitalPeriod = calculateOrbitalPeriod(altitude);
    const eclipse = computeEclipseDuration(altitude, orbitalPeriod, isMars);

    const dryMass = config.dryMass;
    const propMass = config.propMass;
    const wetMass = dryMass + propMass;

    // Fuel allocation
    const fuelAlloc = {
      injection: Math.round(propMass * 0.45),
      raising: Math.round(propMass * 0.15),
      keeping: Math.round(propMass * 0.25),
      avoidance: Math.round(propMass * 0.08),
      disposal: Math.round(propMass * 0.07)
    };

    // Burns calculation
    const burnsList = computeInsertionBurns(altitude, isMars, wetMass, propMass);

    // Solar array sizing
    const solarPeak = config.solarPeak;
    const arraySize = computeSolarArraySize(solarPeak, isMars);
    const batCap = config.batCap;

    // Success and risk scoring
    const overallRiskScore = config.budgetTier === "PREMIUM" ? 18 : config.budgetTier === "BUDGET" ? 64 : 38;
    const finalSuccess = estimateSuccessScore(propMass, solarPeak, config.stations.length, altitude, projectInputs.riskTolerance || "MEDIUM");

    // Eclipse periods
    const eclipsePeriods = [
      { start: "T+15m", end: `T+${Math.round(15 + eclipse.durationMin)}m`, dropAh: `${(batCap * 0.12).toFixed(1)} Ah`, status: "STABLE" },
      { start: `T+${Math.round(orbitalPeriod + 15)}m`, end: `T+${Math.round(orbitalPeriod + 15 + eclipse.durationMin)}m`, dropAh: `${(batCap * 0.12).toFixed(1)} Ah`, status: "STABLE" }
    ];

    // Data Budget (in Gigabytes per orbit)
    const generatedPerOrbit = Math.round(config.payloads.reduce((a, b) => a + (b.dataRate || 0), 0) * 1.2 * (orbitalPeriod * 60) / 8e3);
    const storageLimit = 512; // GB space grade storage
    const downlinkedPerOrbit = Math.min(generatedPerOrbit, 128);

    // Weather risk simulation
    const rainVal = isMars ? "0.0 mm/hr (NONE)" : "1.2 mm/hr (LOW RISK)";
    const cloudVal = isMars ? "12% (LOW RISK)" : "35% (MODERATE RISK)";
    const weatherAssessments = {
      windLimit: "35 knots",
      rain: rainVal,
      cloudCover: cloudVal,
      lightning: "No active ionization cells detected",
      temperature: isMars ? "-12°C" : "18°C"
    };

    // Ground stations and Observation targets
    const stations = config.stations;
    const targets = config.targets;
    const payloads = config.payloads;
    const freqBand = config.freqBand;
    const downlinkCap = config.downlinkCap;
    const uplinkCap = config.uplinkCap;
    const linkMargin = config.linkMargin;

    // Create Mission in DB
    const newMission = await Mission.create({
      missionName: config.name,
      objective: objective,
      status: 'PLANNING',
      healthScore: 100,
      confidenceScore: finalSuccess,
      missionType: config.category,
      duration: { value: config.durationVal, unit: config.durationUnit },
      orbit: {
        orbitType: config.orbitType,
        altitude,
        inclination,
        eccentricity: config.eccentricity,
        raan: 120.45,
        orbitalPeriod,
        repeatCycle: config.groundTrackCycle,
        explanations: {
          selection: `Orbital parameters optimized for ${config.category} missions.`,
          altitude: `Altitude of ${altitude} km balances atmospheric drag decay and imaging resolution requirements.`,
          inclination: `Inclination of ${inclination}° satisfies the ground track sweep requirements.`
        }
      },
      payloads,
      observationPlan: {
        targets,
        revisitFrequency: `${Math.round(24 / Math.max(stations.length, 1))} hours`,
        lightingConditions: "Daylight optimal, low solar angle filters active",
        solarElevation: "10-50 degrees",
        seasonalEffects: "Monsoon cloudcovers and polar shadow filters applied",
        schedule: []
      },
      launchPlan: {
        launchVehicle: config.launchVehicle,
        launchSite: config.launchSite,
        launchReadinessDate: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        windows: { primary: "06:00 UTC", backup: "T+24h", emergency: "T+72h" }
      },
      weatherRisk: {
        weatherAssessments,
        riskLevel: overallRiskScore > 50 ? 'High' : 'Low',
        bufferDays: overallRiskScore > 50 ? 5 : 2,
        updatedLaunchDate: new Date(Date.now() + 185 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      },
      groundSegment: { groundStations: stations },
      communicationPlan: {
        frequencyBand: freqBand,
        downlinkCapacity: downlinkCap,
        uplinkCapacity: uplinkCap,
        modulationMethod: "QPSK/8PSK coherent demodulation",
        signalStrength: "-110 dBm nominal",
        linkMargin: linkMargin,
        availability: "99.8%",
        coverageDescription: "Optimized downlink link budget."
      },
      orbitInsertion: {
        burns: burnsList
      },
      fuelBudget: { allocations: fuelAlloc, totalFuelMargin: estimateFuelMargin(dryMass, propMass, fuelAlloc) },
      powerBudget: {
        solarPower: { arraySize, peak: solarPeak, average: Math.round(solarPeak * 0.45) },
        battery: { capacity: batCap, chargingTime: 65, dod: 45 },
        powerBudget: [
          { mode: "Survival Mode", load: 120 },
          { mode: "Observational Target Mode", load: Math.round(solarPeak * 0.7) },
          { mode: "Downlink Mode", load: Math.round(solarPeak * 0.5) }
        ]
      },
      eclipseSchedule: {
        eclipsePeriods,
        remainingPowerMargin: "28.5%"
      },
      dataBudget: {
        generatedPerOrbit,
        stored: storageLimit,
        downlinked: downlinkedPerOrbit,
        storageRemaining: storageLimit - downlinkedPerOrbit
      },
      altitudeProfile: {
        altitudes: {
          initial: 200,
          transfer: `${altitude} km (Hohmann Transfer)`,
          operational: altitude,
          disposal: altitude > 1000 ? altitude + 300 : 180,
          decayRate: "0.2 km/month",
          stationKeepingTrigger: `${altitude - 15} km`
        }
      },
      riskAnalysis: {
        risks: [
          { risk: "Debris Track Conjunction Hazard", prob: "Medium (8%)", impact: "CRITICAL", mitigation: "CORTEX collision avoidance radial maneuvers" },
          { risk: "Downlink Multipath Interference", prob: "Low (2%)", impact: "MEDIUM", mitigation: "Deploy high-gain active tracking feeds" },
          { risk: "Solar Storm Radiation Exposure", prob: "Low (4%)", impact: "HIGH", mitigation: "Instrument safe-mode shutoffs" }
        ],
        overallRiskScore
      },
      satelliteSpecs: {
        busType: `${config.category === "Communication" ? 'GEO' : 'LEO'}-Class Platform`,
        dryMass,
        propellantMass: propMass,
        wetMass: dryMass + propMass,
        dimensions: "1.4m x 1.1m x 1.7m",
        adcs: "3-axis reaction wheels, star trackers, and magnetometers",
        propulsion: "Monopropellant chemical hydrazine thruster array",
        obc: "Radiation-hardened OBC with 512GB NAND flash storage",
        thermal: "Passive multi-layer thermal insulation with active heater strips"
      },
      engineeringAssumptions: {
        dragCoeff: "Cd = 2.2",
        isp: `Isp = ${isp}s`,
        gsElevationMask: "10 degrees minimum elevation",
        solarEfficiency: "29.5% GaAs Multi-Junction",
        batteryChemistry: "Lithium-Ion space-qualified chemistry",
        atmosphericDensityModel: "MSISE-90 atmospheric model"
      },
      confidenceScores: {
        orbitDesign: 95,
        payloadPlanning: 94,
        powerAnalysis: 92,
        fuelSizing: 93,
        commLink: 91,
        scheduleFeasibility: 90,
        launchMatch: 95
      }
    });

    // Save related sub-documents to fulfill the database models requirements
    const savedProjectInfo = await ProjectInfo.create({
      missionId: newMission._id,
      projectName: config.name,
      missionGoal: objective,
      category: config.category,
      duration: `${config.durationVal} ${config.durationUnit}`,
      targetUsers: config.category === "Communication" ? "Rural telecom, regional operators" : "Aerospace research, climate analysts, emergency response groups",
      targetRegion: targets.map(t => t.name).join(', ') || "Global Latitudes",
      constraints: ["Launch dry mass max: 1500 kg", "Power solar peak > 1200 W", "Ground footprint accuracy < 1.0m"],
      outcome: config.category === "Communication" ? "Broadband data services established" : "Real-time observational footprint coverage & anomaly telemetry delivery",
      confidenceScore: newMission.confidenceScore
    });

    const savedOrbitDesign = await OrbitDesign.create({
      missionId: newMission._id,
      orbitType: config.orbitType,
      altitude,
      inclination,
      eccentricity: config.eccentricity,
      orbitalPeriod,
      repeatCycle: config.groundTrackCycle,
      revisitFrequency: `${Math.round(24 / Math.max(stations.length, 1))} hours`,
      explanations: newMission.orbit.explanations
    });

    for (const p of payloads) {
      await Payload.create({
        missionId: newMission._id,
        ...p
      });
    }

    for (const t of targets) {
      await ObservationTarget.create({
        missionId: newMission._id,
        name: t.name,
        lat: t.lat,
        lon: t.lon,
        priority: t.priority,
        freq: t.freq
      });
    }

    for (const s of stations) {
      await GroundStation.create({
        missionId: newMission._id,
        name: s.name,
        lat: s.lat,
        lon: s.lon,
        visibilityWindow: s.visibilityWindow,
        contactStart: "T+12.4m",
        contactEnd: "T+21.9m",
        blackout: "2.1%"
      });
    }

    await CommunicationPlan.create({
      missionId: newMission._id,
      frequencyBand: freqBand,
      downlinkCapacity: downlinkCap,
      uplinkCapacity: uplinkCap,
      modulationMethod: "QPSK/8PSK coherent demodulation",
      signalStrength: "-110 dBm nominal",
      linkMargin: linkMargin,
      availability: "99.8%",
      coverageDescription: "Optimized downlink link budget."
    });

    // TradeOff Options Generation
    const budgetTradeoff = await TradeOffOption.create({
      missionId: newMission._id,
      tier: "Budget",
      costLevel: "$45M - $60M",
      orbit: `LEO Circular @ ${altitude - 100}km`,
      payload: payloads.length > 0 ? payloads[0].name : "Single Band Optical Imager",
      revisitFrequency: "48 hours",
      missionLifetime: "2 Years",
      riskLevel: "HIGH",
      dataVolume: "50 GB/day",
      groundStationRequirement: "1 Station Only",
      successProbability: 62,
      recommended: false
    });

    const balancedTradeoff = await TradeOffOption.create({
      missionId: newMission._id,
      tier: "Balanced",
      costLevel: "$85M - $110M",
      orbit: `${config.orbitType} @ ${altitude}km`,
      payload: payloads.map(p => p.name.slice(0, 15)).join(', '),
      revisitFrequency: `${Math.round(24 / Math.max(stations.length, 1))} hours`,
      missionLifetime: `${config.durationVal} Years`,
      riskLevel: "MEDIUM",
      dataVolume: "250 GB/day",
      groundStationRequirement: `${stations.length} Dedicated Stations`,
      successProbability: 88,
      recommended: true
    });

    const premiumTradeoff = await TradeOffOption.create({
      missionId: newMission._id,
      tier: "Premium",
      costLevel: "$180M - $230M",
      orbit: `3x LEO Constellation Plane @ ${altitude}km`,
      payload: "Active SAR + Hyper-spectral Array",
      revisitFrequency: "Real-time (<1 hour)",
      missionLifetime: `${config.durationVal + 3} Years`,
      riskLevel: "LOW",
      dataVolume: "1.2 TB/day",
      groundStationRequirement: "Deep Space / Global Uplink Web",
      successProbability: 95,
      recommended: false
    });

    // What-If Simulation baseline
    await WhatIfSimulation.create({
      missionId: newMission._id,
      inputs: {
        budget: config.budgetTier === "PREMIUM" ? 200 : config.budgetTier === "BUDGET" ? 50 : 100,
        duration: config.durationVal,
        revisit: Math.round(24 / Math.max(stations.length, 1)),
        payloadMass: dryMass * 0.2,
        powerLimit: solarPeak,
        stations: stations.length,
        riskTolerance: projectInputs.riskTolerance || "MEDIUM",
        launchDelay: 0,
        orbitAltitude: altitude
      },
      outputs: {
        orbitSuitability: 94,
        payloadFeasibility: 92,
        fuelBudget: newMission.fuelBudget.totalFuelMargin,
        powerBudget: 90,
        groundStationAvailability: 85,
        scheduleConflicts: 1,
        successScore: finalSuccess,
        costImpact: 0
      }
    });

    // Introduce 2 initial schedule conflicts for the Conflict Detector to highlight and solve
    const conflictsList = [
      {
        id: "conf-1",
        type: "Observation Overlap",
        time: "T+04:12 UTC",
        severity: "CRITICAL",
        affectedEvent: `Observational scan at ${targets[0]?.name || 'Target ROI'}`,
        reason: "Active payloads eclipse window overlap. Observing during shadow drop causes battery degradation.",
        recommendation: "Move observation window forward by 42 minutes to coordinate with solar charge peaks.",
        fixed: false
      },
      {
        id: "conf-2",
        type: "Downlink Bottleneck",
        time: "T+09:45 UTC",
        severity: "WARNING",
        affectedEvent: "Ka-Band Telemetry Downlink Pass",
        reason: "Payload generated data overflow (128GB) exceeds Svalbard station capacity (96GB) in this orbit.",
        recommendation: "Switch transmission stream to Bengaluru gateway backup link, adding 18% capacity.",
        fixed: false
      }
    ];

    await ConflictDetection.create({
      missionId: newMission._id,
      conflicts: conflictsList
    });

    // Mission Success Score Model
    await MissionSuccessScore.create({
      missionId: newMission._id,
      overallScore: finalSuccess,
      breakdown: {
        launchReadiness: 94,
        orbitSuitability: 96,
        payloadReliability: 90,
        fuelMargin: newMission.fuelBudget.totalFuelMargin,
        powerMargin: 88,
        commAvailability: 92,
        gsCoverage: 84,
        scheduleRobustness: 90,
        riskExposure: 86
      }
    });

    // Constellation Growth Plan
    const savedConstellationPlan = await ConstellationPlan.create({
      missionId: newMission._id,
      currentSatellites: 1,
      recommendedSatellites: 6,
      planes: 3,
      satsPerPlane: 2,
      coverageImprovement: "88% Revisit Delay Reduction",
      costIncrease: "+$120M Deployment Cost",
      riskReduction: "System-level redundancy active",
      timeline: [
        { phase: "Initial Deployment", sats: 1, revisit: "24-hour revisit", duration: "M1-M3" },
        { phase: "Tranche-1 Growth", sats: 3, revisit: "8-hour revisit", duration: "M4-M12" },
        { phase: "Target Constellation", sats: 6, revisit: "3-hour revisit", duration: "M13-M24" },
        { phase: "Full global coverage", sats: 12, revisit: "Near-real-time", duration: "M25-M36" }
      ],
      growthScenarios: [
        { sats: 1, revisit: "24-hour", planes: 1, coverage: "Global Day-Passes Only", cost: "Base Sizing" },
        { sats: 3, revisit: "8-hour", planes: 1, coverage: "High-Latitude Focus", cost: "+$40M" },
        { sats: 6, revisit: "3-hour", planes: 3, coverage: "Continuous Latitude Coverage", cost: "+$120M" },
        { sats: 12, revisit: "Near-real-time", planes: 4, coverage: "100% Target Revisit cover", cost: "+$240M" }
      ]
    });

    // Create dynamic schedule events list
    const scheduleEvents = [
      { missionId: newMission._id, time: "T-24h", activity: "Final Launch Readiness Check", fuelCost: 0, powerCost: 5, gsVisibility: "Nominal" },
      { missionId: newMission._id, time: "T-0h", activity: "Rocket Liftoff & Flight Propagation", fuelCost: 0, powerCost: 10, gsVisibility: "Continuous Tracking" },
      { missionId: newMission._id, time: "T+15m", activity: "Spacecraft Injection & Fairing Separation", fuelCost: 35, powerCost: 15, gsVisibility: "Bengaluru Gateway" },
      { missionId: newMission._id, time: "T+45m", activity: "Solar Arrays Deploy & Charge Check", fuelCost: 5, powerCost: -800, gsVisibility: "Mauritius station" },
      { missionId: newMission._id, time: "T+1.5h", activity: "Orbit Alignment Insertion Burn", fuelCost: 15, powerCost: 200, gsVisibility: "ISRO Bengaluru" },
      { missionId: newMission._id, time: "T+3h", activity: "Payload Subsystems Power Activation", fuelCost: 0, powerCost: 150, gsVisibility: "Svalbard Network" },
      { missionId: newMission._id, time: "T+5h", activity: "Calibration Target Spot Scan Checks", fuelCost: 2, powerCost: 120, gsVisibility: "Nominal" },
      { missionId: newMission._id, time: "T+8h", activity: `Active Target Observation: ${targets[0]?.name || 'ROI-1'}`, fuelCost: 0, powerCost: payloads.reduce((a, b) => a + (b.power || 0), 0), gsVisibility: "In-Sight" },
      { missionId: newMission._id, time: "T+10h", activity: "Ka-Band High-Rate Telemetry Downlink", fuelCost: 0, powerCost: 180, gsVisibility: "Svalbard Station" },
      { missionId: newMission._id, time: "T+12h", activity: "Payload Instrument Safe-mode & Health Check", fuelCost: 0, powerCost: 40, gsVisibility: "Autonomous MCF" }
    ];

    for (const ev of scheduleEvents) {
      await ScheduleEvent.create(ev);
    }

    // Set generated mission schedule list in Mission record
    newMission.schedule = scheduleEvents;
    await newMission.save();

    res.json({
      success: true,
      mission: newMission,
      projectInfo: savedProjectInfo,
      orbitDesign: savedOrbitDesign,
      payloads,
      targets,
      groundStations: stations,
      tradeOffs: [budgetTradeoff, balancedTradeoff, premiumTradeoff],
      conflicts: conflictsList,
      successScore: { overallScore: finalSuccess, breakdown: { launchReadiness: 94, orbitSuitability: 96, payloadReliability: 90, fuelMargin: newMission.fuelBudget.totalFuelMargin, powerMargin: 88, commAvailability: 92, gsCoverage: 84, scheduleRobustness: 90, riskExposure: 86 } },
      constellationPlan: savedConstellationPlan
    });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update PUT /api/planning/missions/:id to support interactive editing
router.put('/missions/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      mission,
      projectInfo,
      orbitDesign,
      payloads,
      targets,
      groundStations,
      commPlan,
      constellationPlan
    } = req.body;

    // 1. Update Mission
    if (mission) {
      if (mission.satelliteSpecs) {
        const specs = mission.satelliteSpecs;
        specs.wetMass = (specs.dryMass || 0) + (specs.propellantMass || 0);
        mission.satelliteSpecs = specs;
      }
      await Mission.findByIdAndUpdate(id, mission, { new: true });
    }

    // 2. Update ProjectInfo
    if (projectInfo) {
      await ProjectInfo.findOneAndUpdate({ missionId: id }, projectInfo, { new: true, upsert: true });
    }

    // 3. Update OrbitDesign
    if (orbitDesign) {
      if (orbitDesign.altitude) {
        orbitDesign.orbitalPeriod = calculateOrbitalPeriod(orbitDesign.altitude);
      }
      await OrbitDesign.findOneAndUpdate({ missionId: id }, orbitDesign, { new: true, upsert: true });
    }

    // 4. Update Payloads
    if (payloads) {
      await Payload.deleteMany({ missionId: id });
      for (const p of payloads) {
        await Payload.create({ missionId: id, ...p });
      }
    }

    // 5. Update Targets
    if (targets) {
      await ObservationTarget.deleteMany({ missionId: id });
      for (const t of targets) {
        await ObservationTarget.create({ missionId: id, ...t });
      }
    }

    // 6. Update Ground Stations
    if (groundStations) {
      await GroundStation.deleteMany({ missionId: id });
      for (const s of groundStations) {
        await GroundStation.create({ missionId: id, ...s });
      }
    }

    // 7. Update Communication Plan
    if (commPlan) {
      await CommunicationPlan.findOneAndUpdate({ missionId: id }, commPlan, { new: true, upsert: true });
    }

    // 8. Update Constellation Plan
    if (constellationPlan) {
      await ConstellationPlan.findOneAndUpdate({ missionId: id }, constellationPlan, { new: true, upsert: true });
    }

    res.json({ success: true, message: "Mission plan updated successfully." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5. POST /api/planning/project-info
router.post('/project-info', async (req, res) => {
  try {
    const { missionId, projectName, missionGoal, category, duration, targetUsers, targetRegion, constraints, outcome } = req.body;
    let proj = await ProjectInfo.findOne({ missionId });
    if (!proj) {
      proj = await ProjectInfo.create({
        missionId,
        projectName,
        missionGoal,
        category,
        duration,
        targetUsers,
        targetRegion,
        constraints,
        outcome,
        confidenceScore: 92
      });
    } else {
      proj = await ProjectInfo.findOneAndUpdate(
        { missionId },
        { projectName, missionGoal, category, duration, targetUsers, targetRegion, constraints, outcome },
        { new: true }
      );
    }
    res.json(proj);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 6. POST /api/planning/tradeoffs
router.post('/tradeoffs', async (req, res) => {
  try {
    const { missionId } = req.body;
    const options = await TradeOffOption.find({ missionId });
    res.json(options);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 7. POST /api/planning/what-if
router.post('/what-if', async (req, res) => {
  try {
    const { missionId, budget, duration, revisit, payloadMass, powerLimit, stations, riskTolerance, launchDelay, orbitAltitude } = req.body;

    // Simulate recalculating values
    const orbitSuitability = orbitAltitude > 400 && orbitAltitude < 900 ? 95 : 60;
    const payloadFeasibility = powerLimit > payloadMass * 10 ? 92 : 55;
    const fuelBudget = Math.max(Math.round(100 - (orbitAltitude / 100) - (duration * 6)), 5);
    const powerBudget = Math.round(Math.min((powerLimit / 3000) * 100, 98));
    const groundStationAvailability = Math.min(stations * 33, 99);
    const scheduleConflicts = budget < 70 ? 3 : 0;

    const successScore = estimateSuccessScore(fuelBudget * 2, powerLimit, stations, orbitAltitude, riskTolerance);
    const costImpact = Math.round(((budget - 100) + (duration - 5) * 10 + (stations - 2) * 8) * 10) / 10;

    const sim = {
      orbitSuitability,
      payloadFeasibility,
      fuelBudget,
      powerBudget,
      groundStationAvailability,
      scheduleConflicts,
      successScore,
      costImpact: costImpact >= 0 ? `+$${costImpact}M` : `-$${Math.abs(costImpact)}M`
    };

    // Save simulation record
    await WhatIfSimulation.create({
      missionId,
      inputs: { budget, duration, revisit, payloadMass, powerLimit, stations, riskTolerance, launchDelay, orbitAltitude },
      outputs: sim
    });

    // Dynamically update overall mission success score & fuelBudget in the Mission document to showcase real-time changes
    const mission = await Mission.findById(missionId);
    if (mission) {
      mission.confidenceScore = successScore;
      if (mission.fuelBudget) {
        mission.fuelBudget.totalFuelMargin = fuelBudget;
      }
      await mission.save();
    }

    res.json(sim);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 8. POST /api/planning/detect-conflicts
router.post('/detect-conflicts', async (req, res) => {
  try {
    const { missionId } = req.body;
    const report = await ConflictDetection.findOne({ missionId });
    res.json(report ? report.conflicts : []);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Auto-fix conflict endpoint
router.post('/detect-conflicts/fix', async (req, res) => {
  try {
    const { missionId, conflictId } = req.body;
    const report = await ConflictDetection.findOne({ missionId });
    if (!report) return res.status(404).json({ error: "No conflicts found for this mission" });

    // Mark as fixed
    const list = report.conflicts.map(c => {
      if (c.id === conflictId) {
        return { ...c, fixed: true, recommendation: "Auto-Fix applied: Observation slot shifted dynamically." };
      }
      return c;
    });

    report.conflicts = list;
    await report.save();

    // Also update mission schedule events
    const mission = await Mission.findById(missionId);
    if (mission && mission.schedule) {
      const updatedSchedule = mission.schedule.map(ev => {
        if (conflictId === 'conf-1' && ev.activity.includes("Active Target Observation")) {
          return { ...ev, time: "T+8h 42m", activity: `${ev.activity} (Shifted - Fix Active)` };
        }
        if (conflictId === 'conf-2' && ev.activity.includes("Downlink")) {
          return { ...ev, gsVisibility: "Bengaluru Gateway Backup" };
        }
        return ev;
      });
      mission.schedule = updatedSchedule;
      await mission.save();
    }

    res.json({ success: true, conflicts: list });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 9. POST /api/planning/ground-stations
router.post('/ground-stations', async (req, res) => {
  try {
    const { missionId } = req.body;
    const stationsList = await GroundStation.find({ missionId });
    res.json({
      stations: stationsList,
      improvements: [
        "Adding Singapore Ground Station improves downlink tracking coverage by 18%.",
        "Replacing Svalbard Polar gateway with Troll Antarctica reducer reduces blackout times by 12.4%."
      ]
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 10. POST /api/planning/observation-priority
router.post('/observation-priority', async (req, res) => {
  try {
    const { missionId } = req.body;
    const targetList = await ObservationTarget.find({ missionId });
    res.json(targetList);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 11. POST /api/planning/orbit-design
router.post('/orbit-design', async (req, res) => {
  try {
    const { missionId } = req.body;
    const design = await OrbitDesign.findOne({ missionId });
    res.json(design);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 12. POST /api/planning/constellation-growth
router.post('/constellation-growth', async (req, res) => {
  try {
    const { missionId } = req.body;
    const plan = await ConstellationPlan.findOne({ missionId });
    res.json(plan);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
