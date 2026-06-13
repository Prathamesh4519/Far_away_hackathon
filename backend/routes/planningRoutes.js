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
router.post('/generate', async (req, res) => {
  try {
    const { objective, projectInputs = {} } = req.body;
    if (!objective) return res.status(400).json({ error: "Mission objective is required." });

    const obj = objective.toLowerCase();

    // Default configuration (Earth Observation / Environment template)
    let category = "Earth Observation";
    let missionType = "Earth Observation";
    let name = projectInputs.projectName || "TerraScan Climate Observer";
    let durationVal = projectInputs.preferredDuration ? parseInt(projectInputs.preferredDuration) : 5;
    let durationUnit = "Years";
    let budgetTier = projectInputs.budgetLevel || "BALANCED";

    // Orbital defaults
    let orbitType = "Sun-Synchronous Orbit (SSO)";
    let altitude = 680;
    let inclination = 98.15;
    let eccentricity = 0.00012;
    let groundTrackCycle = 14; // days

    // Payloads defaults
    let payloads = [];
    // Targets defaults
    let targets = [];
    // Ground Stations
    let stations = [];
    // Comm Plan
    let freqBand = "Ka-Band";
    let downlinkCap = "250 Mbps";
    let uplinkCap = "2 Mbps";
    let linkMargin = "4.2 dB";

    // Subsystems
    let dryMass = 240;
    let propMass = 80;
    let solarPeak = 1800;
    let batCap = 110;
    let launchVehicle = projectInputs.launchPreference || "Falcon 9 Block 5";
    let launchSite = "Vandenberg Space Force Base, SLC-4E";

    // 17 Stages and custom parameters mapping
    if (obj.includes("fire") || obj.includes("forest") || obj.includes("burn") || obj.includes("wildfire")) {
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
    } else if (obj.includes("fish") || obj.includes("fishing") || obj.includes("illegal") || obj.includes("vessel") || obj.includes("maritime") || obj.includes("ship")) {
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
        { name: "ISRO Master Control Facility (MCF) Hassan", country: "India", lat: "13.01", lon: "76.10", visibilityWindow: "Continuous (GEO)", contactDuration: "24 hours", downlinkCapacity: "4.5 Gbps", priority: "CRITICAL", coverageScore: 99 },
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
    } else if (obj.includes("mars") || obj.includes("atmosphere") || obj.includes("orbit") || obj.includes("deep space") || obj.includes("planet")) {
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
      // General Fallback
      category = "Earth Observation";
      missionType = "Earth Observation";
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

    const orbitalPeriod = calculateOrbitalPeriod(altitude);

    // Build Project Info Card
    const targetUsers = projectInputs.targetUsers || (category === "Communication" ? "Rural telecom, regional operators" : "Aerospace research, climate analysts, emergency response groups");
    const expectedOutcome = projectInputs.expectedOutcome || (category === "Communication" ? "Broadband data services established" : "Real-time observational footprint coverage & anomaly telemetry delivery");

    // 17-Stage calculations
    const fuelAlloc = {
      injection: Math.round(propMass * 0.45),
      raising: Math.round(propMass * 0.15),
      keeping: Math.round(propMass * 0.25),
      avoidance: Math.round(propMass * 0.08),
      disposal: Math.round(propMass * 0.07)
    };
    const overallRiskScore = budgetTier === "PREMIUM" ? 18 : budgetTier === "BUDGET" ? 64 : 38;
    const finalSuccess = estimateSuccessScore(propMass, solarPeak, stations.length, altitude, projectInputs.riskTolerance || "MEDIUM");

    // Create Mission in DB
    const newMission = await Mission.create({
      missionName: name,
      objective: objective,
      status: 'PLANNING',
      healthScore: 100,
      confidenceScore: estimateSuccessScore(propMass, solarPeak, stations.length, altitude, "MEDIUM") - 2,
      missionType: category,
      duration: { value: durationVal, unit: durationUnit },
      orbit: {
        orbitType,
        altitude,
        inclination,
        eccentricity,
        raan: 120.45,
        orbitalPeriod,
        repeatCycle: groundTrackCycle,
        explanations: {
          selection: `Orbital parameters optimized for ${category} missions.`,
          altitude: `Altitude of ${altitude} km balances atmospheric drag decay and imaging resolution.`,
          inclination: `Inclination of ${inclination}° satisfies the ground track requirements.`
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
        launchVehicle,
        launchSite,
        launchReadinessDate: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        windows: { windowStart: "06:00 UTC", windowEnd: "08:30 UTC" }
      },
      weatherRisk: {
        weatherAssessments: { windLimit: "35 knots", rainProbability: "20% limit" },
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
        burns: [
          { phase: "LEO Injection", duration: "180s", deltaV: "120 m/s", thrust: "4 x 10N" },
          { phase: "Orbit Raising", duration: "45s", deltaV: "25 m/s", thrust: "2 x 10N" }
        ]
      },
      fuelBudget: { allocations: fuelAlloc, totalFuelMargin: estimateFuelMargin(dryMass, propMass, fuelAlloc) },
      powerBudget: {
        solarPower: { arraySize: Math.round((solarPeak / 300) * 10) / 10, peak: solarPeak, average: Math.round(solarPeak * 0.45) },
        battery: { capacity: batCap, chargingTime: 65, dod: 45 },
        powerBudget: [
          { mode: "Survival Mode", load: 120 },
          { mode: "Observational Target Mode", load: Math.round(solarPeak * 0.7) },
          { mode: "Downlink Mode", load: Math.round(solarPeak * 0.5) }
        ]
      },
      eclipseSchedule: {
        eclipsePeriods: [
          { start: "T+15m", end: "T+48m", dropAh: "12.5 Ah", status: "STABLE" },
          { start: "T+113m", end: "T+146m", dropAh: "12.8 Ah", status: "STABLE" }
        ],
        remainingPowerMargin: "28.5%"
      },
      dataBudget: {
        generatedPerOrbit: payloads.reduce((a, b) => a + (b.dataRate || 0), 0) * 12,
        stored: 128,
        downlinked: 96,
        storageRemaining: 128
      },
      altitudeProfile: {
        altitudes: { initial: altitude, decayRate: "0.2 km/month", stationKeepingTrigger: `${altitude - 15} km` }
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
        busType: `${category === "Communication" ? 'GEO' : 'LEO'}-Class Platform`,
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
        isp: "Isp = 220s (Monopropellant)",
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
      projectName: name,
      missionGoal: objective,
      category: category,
      duration: `${durationVal} ${durationUnit}`,
      targetUsers,
      targetRegion: targets.map(t => t.name).join(', ') || "Global Latitudes",
      constraints: ["Launch dry mass max: 1500 kg", "Power solar peak > 1200 W", "Ground footprint accuracy < 1.0m"],
      outcome: expectedOutcome,
      confidenceScore: newMission.confidenceScore
    });

    const savedOrbitDesign = await OrbitDesign.create({
      missionId: newMission._id,
      orbitType,
      altitude,
      inclination,
      eccentricity,
      orbitalPeriod,
      repeatCycle: groundTrackCycle,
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
      orbit: `${orbitType} @ ${altitude}km`,
      payload: payloads.map(p => p.name.slice(0, 15)).join(', '),
      revisitFrequency: `${Math.round(24 / Math.max(stations.length, 1))} hours`,
      missionLifetime: `${durationVal} Years`,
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
      missionLifetime: `${durationVal + 3} Years`,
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
        budget: budgetTier === "PREMIUM" ? 200 : budgetTier === "BUDGET" ? 50 : 100,
        duration: durationVal,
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

    // AI Schedule Conflict Detector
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

    const savedConflicts = await ConflictDetection.create({
      missionId: newMission._id,
      conflicts: conflictsList
    });

    // Mission Success Score Model
    const savedSuccessScore = await MissionSuccessScore.create({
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
      { missionId: newMission._id, time: "T+1.5h", activity: "LEO Orbit Alignment Insertion Burn", fuelCost: 15, powerCost: 200, gsVisibility: "ISRO Bengaluru" },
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
      successScore: savedSuccessScore,
      constellationPlan: savedConstellationPlan
    });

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
