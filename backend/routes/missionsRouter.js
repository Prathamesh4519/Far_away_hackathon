import express from 'express';
import { Mission } from '../models/Mission.js';
import { MissionRevision } from '../models/MissionRevision.js';
import { Orbit } from '../models/Orbit.js';
import { Payload } from '../models/Payload.js';
import { ObservationTarget } from '../models/ObservationTarget.js';
import { ScheduleEvent } from '../models/ScheduleEvent.js';
import { GroundStation } from '../models/GroundStation.js';
import { CommunicationPlan } from '../models/CommunicationPlan.js';
import { FuelBudget } from '../models/FuelBudget.js';
import { PowerBudget } from '../models/PowerBudget.js';
import { RiskAssessment } from '../models/RiskAssessment.js';
import { ReplanningScenario } from '../models/ReplanningScenario.js';

const router = express.Router();

const getConfidence = () => Math.round(85 + Math.random() * 12);

// 1. POST /missions/generate
router.post('/generate', async (req, res) => {
  const { objective } = req.body;
  if (!objective) {
    return res.status(400).json({ error: "Mission objective is required." });
  }

  const obj = objective.toLowerCase();
  
  // Default values
  let name = "TerraExplore Climate Monitor";
  let category = ["Earth Observation", "Climate Monitoring"];
  let duration = { value: 5, unit: "Years" };
  let orbitType = "Sun-Synchronous Orbit (SSO)";
  let altitude = 680;
  let inclination = 98.15;
  let eccentricity = 0.00012;
  let raan = 120.45;
  let orbitalPeriod = 98.3;
  let repeatCycle = 14;
  let payloadList = [];
  let targets = [];
  let groundStationsList = [
    { name: "Svalbard Satellite Station", lat: "78.23", lon: "15.40" },
    { name: "ISRO Bengaluru Station", lat: "13.03", lon: "77.51" }
  ];
  let launchVehicle = "Falcon 9 Block 5";
  let launchSite = "Vandenberg Space Force Base, SLC-4E";
  let fuelAllocation = {
    injection: 45,
    raising: 20,
    keeping: 120,
    avoidance: 15,
    disposal: 30
  };
  let solarPower = { arraySize: 8.5, peak: 2200, average: 950 };
  let battery = { capacity: 120, chargingTime: 55, dod: 35 };

  let satelliteSpecs = {
    busType: "LEO-StandardClass-300 Earth Observation Platform",
    dryMass: 220,
    propellantMass: 80,
    wetMass: 300,
    dimensions: "1.4m x 1.0m x 1.6m",
    adcs: "3-axis reaction wheels, sun sensors, magnetometers, and GPS receiver",
    propulsion: "Monopropellant hydrazine (4 x 1N)",
    obc: "Rad-tolerant ARM Cortex dual-core, 256GB NAND recorder",
    thermal: "Passive thermal design with louvers and heaters"
  };

  let engineeringAssumptions = {
    dragCoeff: "Cd = 2.2",
    isp: "Isp = 220s (Monopropellant)",
    gsElevationMask: "10 degrees minimum elevation",
    solarEfficiency: "29.5% High-Efficiency Triple-Junction GaAs Cells",
    batteryChemistry: "Lithium-Ion (LiFePO4) space-qualified chemistry",
    atmosphericDensityModel: "MSISE-90 atmospheric model"
  };

  let confidenceScores = {
    orbitDesign: 95,
    payloadPlanning: 93,
    powerAnalysis: 90,
    fuelSizing: 92,
    commLink: 91,
    scheduleFeasibility: 89,
    launchMatch: 96
  };

  // Parse objectives
  if (obj.includes("fire") || obj.includes("forest") || obj.includes("burn")) {
    name = "IgnisGuard LEO Tracker";
    category = ["Earth Observation", "Disaster Monitoring", "Surveillance"];
    duration = { value: 3, unit: "Years" };
    orbitType = "Sun-Synchronous Orbit (SSO)";
    altitude = 650;
    inclination = 97.98;
    payloadList = [
      { name: "Infrared Optical Scanner (MWIR/LWIR)", purpose: "Thermal anomaly detection", mass: 45, power: 120, dataRate: 150, resolution: "2.0m", accuracy: "0.2K", confidence: getConfidence(), rationale: "High thermal sensitivity required to spot forest hot-spots through smoke covers." },
      { name: "Multispectral Camera Array", purpose: "Canopy destruction assessment", mass: 35, power: 80, dataRate: 200, resolution: "0.5m", accuracy: "95%", confidence: getConfidence(), rationale: "Visible spectrum mapping helps calculate vegetation index (NDVI) decay." },
      { name: "Atmospheric Radiometer", purpose: "Aerosol emissions tracking", mass: 22, power: 40, dataRate: 50, resolution: "15km", accuracy: "0.01 ppm", confidence: getConfidence(), rationale: "Measures greenhouse carbon and monoxide plumes released by forest fires." }
    ];
    targets = [
      { name: "Amazon Rainforest Basin", lat: "-3.46", lon: "-62.21", priority: "CRITICAL", freq: "3 passes/day" },
      { name: "Australian Eucalypt Woodlands", lat: "-25.27", lon: "133.77", priority: "HIGH", freq: "2 passes/day" },
      { name: "Siberian Taiga Zone", lat: "61.38", lon: "98.85", priority: "MEDIUM", freq: "1 pass/day" }
    ];
    fuelAllocation = { injection: 35, raising: 15, keeping: 90, avoidance: 25, disposal: 25 };
    satelliteSpecs = {
      busType: "LEO-MicroClass-250 Observation Platform",
      dryMass: 185,
      propellantMass: 65,
      wetMass: 250,
      dimensions: "1.2m x 0.9m x 1.4m",
      adcs: "Active 3-axis control using reaction wheels & magnetic torquers, star tracker feedback",
      propulsion: "Cold gas thruster system for precision attitude holding",
      obc: "High-reliability ARM Cortex-M7 with dual redundancy, 256GB Flash recorder",
      thermal: "Passive MLI blankets, aluminum radiator panels, and active heater loops"
    };
    engineeringAssumptions = {
      dragCoeff: "Cd = 2.2",
      isp: "Isp = 72s (Cold Gas)",
      gsElevationMask: "10 degrees minimum elevation",
      solarEfficiency: "30.1% High-Efficiency GaAs Cells",
      batteryChemistry: "Lithium-Ion (LiFePO4) chemistry",
      atmosphericDensityModel: "MSISE-90 atmospheric model"
    };
    confidenceScores = {
      orbitDesign: 96,
      payloadPlanning: 94,
      powerAnalysis: 91,
      fuelSizing: 93,
      commLink: 92,
      scheduleFeasibility: 90,
      launchMatch: 95
    };
  } 
  else if (obj.includes("fish") || obj.includes("fishing") || obj.includes("illegal") || obj.includes("vessel") || obj.includes("maritime")) {
    name = "OceanGuard Maritime Patrol";
    category = ["Maritime Surveillance", "Defense & Surveillance", "Earth Observation"];
    duration = { value: 4, unit: "Years" };
    orbitType = "Polar Low Earth Orbit";
    altitude = 710;
    inclination = 98.32;
    payloadList = [
      { name: "SAR Radar (Synthetic Aperture)", purpose: "All-weather ship hull detection", mass: 110, power: 450, dataRate: 480, resolution: "1.0m", accuracy: "98%", confidence: getConfidence(), rationale: "Active microwave imaging operates day/night and penetrates heavy marine cloud overlays." },
      { name: "Automatic Identification System (AIS) Receiver", purpose: "Vessel transponder logging", mass: 8, power: 15, dataRate: 2, resolution: "N/A", accuracy: "100%", confidence: getConfidence(), rationale: "Cross-checks radio-reported vessel coordinates against actual radar detections." },
      { name: "Optical Spot Imager", purpose: "Flag identification", mass: 28, power: 50, dataRate: 180, resolution: "0.3m", accuracy: "92%", confidence: getConfidence(), rationale: "Gives ultra-high resolution closeups to identify ship registration markings." }
    ];
    targets = [
      { name: "Indian Ocean EEZ Buffer Zone", lat: "-4.56", lon: "80.45", priority: "CRITICAL", freq: "4 passes/day" },
      { name: "Strait of Malacca Checkpoint", lat: "1.45", lon: "102.82", priority: "HIGH", freq: "3 passes/day" },
      { name: "Somali Basin Transit Corridor", lat: "5.12", lon: "48.90", priority: "HIGH", freq: "2 passes/day" }
    ];
    groundStationsList = [
      { name: "ISRO Port Blair Station", lat: "11.62", lon: "92.72" },
      { name: "Svalbard Satellite Station", lat: "78.23", lon: "15.40" },
      { name: "Mauritius Tracking Ground Station", lat: "-20.24", lon: "57.48" }
    ];
    launchVehicle = "PSLV-XL (ISRO)";
    launchSite = "Satish Dhawan Space Centre (SHAR), Sriharikota, India";
    fuelAllocation = { injection: 55, raising: 25, keeping: 110, avoidance: 30, disposal: 30 };
    solarPower = { arraySize: 10.2, peak: 2500, average: 1100 };
    satelliteSpecs = {
      busType: "LEO-SARClass-450 Radar Platform",
      dryMass: 340,
      propellantMass: 110,
      wetMass: 450,
      dimensions: "2.1m x 1.4m x 2.2m (excluding 5m deployable SAR antenna)",
      adcs: "High-torque reaction wheels (4x), dual star trackers, magnetic torque rods",
      propulsion: "Hydrazine monopropellant thrusters (4 x 5N)",
      obc: "Rad-Hardened LEON3 processor, 512GB SpaceWire solid state recorder",
      thermal: "Dedicated active thermal cooling loops for high-power SAR radar pulse loads"
    };
    engineeringAssumptions = {
      dragCoeff: "Cd = 2.3",
      isp: "Isp = 225s (Hydrazine)",
      gsElevationMask: "5 degrees minimum elevation (radar tracking)",
      solarEfficiency: "29.8% GaAs cells",
      batteryChemistry: "Lithium-Ion space-qualified chemistry",
      atmosphericDensityModel: "US Standard Atmosphere 1976"
    };
    confidenceScores = {
      orbitDesign: 94,
      payloadPlanning: 96,
      powerAnalysis: 92,
      fuelSizing: 94,
      commLink: 93,
      scheduleFeasibility: 91,
      launchMatch: 94
    };
  }
  else if (obj.includes("comms") || obj.includes("communication") || obj.includes("rural") || obj.includes("internet") || obj.includes("broadband")) {
    name = "GraminLink GEO Relay";
    category = ["Communication", "Disaster Monitoring"];
    duration = { value: 12, unit: "Years" };
    orbitType = "Geostationary Orbit (GEO)";
    altitude = 35786;
    inclination = 0.02;
    eccentricity = 0.00004;
    raan = 35.12;
    orbitalPeriod = 1436.1;
    repeatCycle = 1;
    payloadList = [
      { name: "Ka-Band Transponders (16 Channels)", purpose: "Broadband terminal connections", mass: 180, power: 1200, dataRate: 10000, resolution: "N/A", accuracy: "99.999%", confidence: getConfidence(), rationale: "High frequency transponders sustain gigabit-class connections to rural ground nodes." },
      { name: "Dynamic Multi-Spot Beam Antenna", purpose: "Targeted regional signal routing", mass: 95, power: 250, dataRate: 5000, resolution: "N/A", accuracy: "0.005° targeting", confidence: getConfidence(), rationale: "Electronically steers radio footprint to high-demand clusters dynamically." }
    ];
    targets = [
      { name: "Central Rural India Grid", lat: "22.59", lon: "78.96", priority: "CRITICAL", freq: "Continuous (GEO)" },
      { name: "Northeast Himalayan Terrains", lat: "27.53", lon: "92.20", priority: "HIGH", freq: "Continuous (GEO)" },
      { name: "Andaman & Nicobar Islands Area", lat: "11.74", lon: "92.73", priority: "HIGH", freq: "Continuous (GEO)" }
    ];
    groundStationsList = [
      { name: "ISRO Master Control Facility (Hassan)", lat: "13.01", lon: "76.10" },
      { name: "MCF Bhopal Ground Station", lat: "23.25", lon: "77.40" }
    ];
    launchVehicle = "LVM3-M4 (ISRO)";
    launchSite = "Second Launch Pad, SDSC SHAR, Sriharikota";
    fuelAllocation = { injection: 250, raising: 180, keeping: 190, avoidance: 10, disposal: 50 };
    solarPower = { arraySize: 22.4, peak: 6800, average: 3200 };
    battery = { capacity: 480, chargingTime: 120, dod: 25 };
    satelliteSpecs = {
      busType: "GEO-HeavyRelay-3500 Telecomm Platform",
      dryMass: 1850,
      propellantMass: 1650,
      wetMass: 3500,
      dimensions: "4.5m x 3.2m x 5.8m (with 28m solar wing span)",
      adcs: "GEO momentum bias wheels, star trackers, coarse sun sensors, and gyro package",
      propulsion: "Bi-propellant apogee engine (400N) + arcjet electric thrusters for station keeping",
      obc: "Triple-modular redundant (TMR) Rad-Hard processors, 1TB flash storage",
      thermal: "Heat pipes, optical solar reflectors (OSR), loop heat pipes, and electric heaters"
    };
    engineeringAssumptions = {
      dragCoeff: "N/A (Geostationary)",
      isp: "Isp = 310s (Apogee engine) / Isp = 600s (Arcjet)",
      gsElevationMask: "15 degrees elevation threshold",
      solarEfficiency: "30.5% GaAs Multi-Junction cells",
      batteryChemistry: "Lithium-Ion (high life-cycle space qualified)",
      atmosphericDensityModel: "N/A (Exosphere)"
    };
    confidenceScores = {
      orbitDesign: 98,
      payloadPlanning: 92,
      powerAnalysis: 95,
      fuelSizing: 91,
      commLink: 96,
      scheduleFeasibility: 93,
      launchMatch: 95
    };
  }
  else if (obj.includes("glacier") || obj.includes("ice") || obj.includes("arctic") || obj.includes("polar") || obj.includes("antarctica")) {
    name = "CryoWatch Polar Alt-Surveyor";
    category = ["Earth Observation", "Climate Monitoring", "Scientific Research"];
    duration = { value: 5, unit: "Years" };
    orbitType = "Polar Low Earth Orbit";
    altitude = 690;
    inclination = 98.25;
    payloadList = [
      { name: "Laser Altimeter (Lidar)", purpose: "Ice sheet elevation measurements", mass: 85, power: 220, dataRate: 90, resolution: "0.02m vertical", accuracy: "2cm drift", confidence: getConfidence(), rationale: "Precision pulse-return time measures glacier thickness depletion rates." },
      { name: "Multispectral Polarimetric Camera", purpose: "Glacial fracture and meltwater tracking", mass: 40, power: 75, dataRate: 150, resolution: "1.0m", accuracy: "94%", confidence: getConfidence(), rationale: "Filters surface glare to isolate open water crevasses on moving shelf ice." }
    ];
    targets = [
      { name: "Amundsen Sea Ice Shelf", lat: "-75.00", lon: "-115.00", priority: "CRITICAL", freq: "2 passes/day" },
      { name: "Jakobshavn Glacier, Greenland", lat: "69.16", lon: "-49.81", priority: "CRITICAL", freq: "2 passes/day" },
      { name: "Ross Ice Shelf Base", lat: "-81.50", lon: "175.00", priority: "HIGH", freq: "1 pass/day" }
    ];
    groundStationsList = [
      { name: "Svalbard Satellite Station (Spi)", lat: "78.23", lon: "15.40" },
      { name: "Troll Station (Antarctica)", lat: "-72.01", lon: "2.53" }
    ];
    launchVehicle = "Soyuz-2.1b / Fregat";
    launchSite = "Vostochny Cosmodrome, Russia";
    fuelAllocation = { injection: 40, raising: 20, keeping: 95, avoidance: 20, disposal: 30 };
    solarPower = { arraySize: 9.0, peak: 2300, average: 900 };
    satelliteSpecs = {
      busType: "LEO-PolarSurveyor-350 Alt-Platform",
      dryMass: 270,
      propellantMass: 80,
      wetMass: 350,
      dimensions: "1.6m x 1.1m x 1.9m",
      adcs: "Precision star trackers, reaction wheels, and GPS-linked orbital determination",
      propulsion: "Nitrogen gas thrusters for minor delta-V adjustments",
      obc: "Dual-redundant PowerPC processor, 256GB secure flash buffer",
      thermal: "MLI insulation optimized for cryogenic laser sensor stabilization"
    };
    engineeringAssumptions = {
      dragCoeff: "Cd = 2.2",
      isp: "Isp = 68s (Nitrogen Gas)",
      gsElevationMask: "10 degrees minimum elevation",
      solarEfficiency: "29.5% GaAs cells",
      batteryChemistry: "Lithium-Ion chemistry",
      atmosphericDensityModel: "MSISE-90 model"
    };
    confidenceScores = {
      orbitDesign: 95,
      payloadPlanning: 95,
      powerAnalysis: 91,
      fuelSizing: 92,
      commLink: 94,
      scheduleFeasibility: 92,
      launchMatch: 96
    };
  }
  else {
    // Default Earth Observation template
    payloadList = [
      { name: "High-Resolution Optical Camera", purpose: "Detail land observation", mass: 35, power: 70, dataRate: 150, resolution: "0.5m", accuracy: "92%", confidence: getConfidence(), rationale: "Captures panchromatic and multispectral details of surface target locations." },
      { name: "Hyperspectral Sensor", purpose: "Surface material analysis", mass: 40, power: 110, dataRate: 180, resolution: "5.0m", accuracy: "95%", confidence: getConfidence(), rationale: "Divides reflected solar spectra to evaluate vegetation health and crop anomalies." }
    ];
    targets = [
      { name: "Regional Scan Zone A", lat: "12.97", lon: "77.59", priority: "HIGH", freq: "1 pass/day" },
      { name: "Regional Scan Zone B", lat: "28.61", lon: "77.20", priority: "MEDIUM", freq: "1 pass/2 days" }
    ];
  }

  // Precalculate values
  raan = Number((100 + Math.random() * 80).toFixed(2));
  orbitalPeriod = Number((1.65 * Math.pow((6371 + altitude) / 6371, 1.5) * 84.4).toFixed(1));
  
  const baseLaunchDate = new Date();
  baseLaunchDate.setDate(baseLaunchDate.getDate() + 90);
  const launchReadinessDate = baseLaunchDate.toISOString().split('T')[0];

  const primaryWindowStart = new Date(baseLaunchDate);
  primaryWindowStart.setHours(6, 30, 0);
  const primaryWindowEnd = new Date(primaryWindowStart);
  primaryWindowEnd.setHours(primaryWindowEnd.getHours() + 2);

  const backupWindowStart = new Date(primaryWindowStart);
  backupWindowStart.setDate(backupWindowStart.getDate() + 1);
  const backupWindowEnd = new Date(backupWindowStart);
  backupWindowEnd.setHours(backupWindowEnd.getHours() + 2);

  const emergencyWindowStart = new Date(primaryWindowStart);
  emergencyWindowStart.setDate(emergencyWindowStart.getDate() + 14);
  const emergencyWindowEnd = new Date(emergencyWindowStart);
  emergencyWindowEnd.setHours(emergencyWindowEnd.getHours() + 2);

  const formatWindow = (start, end) => {
    return `${start.toISOString().split('T')[0]} ${start.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} - ${end.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} UTC`;
  };

  const timelineEvents = [
    { time: "00:00 - 02:30", activity: "Payload Calibration & Gyro Self-Check", fuelCost: 0, powerCost: 150, gsVisibility: "None" },
    { time: "02:30 - 02:44", activity: `Target Acquisition: ${targets[0]?.name || "Primary Target"}`, fuelCost: 0, powerCost: 380, gsVisibility: "None" },
    { time: "02:44 - 03:00", activity: "Optical Sensor Activation & Image Capture", fuelCost: 0, powerCost: 450, gsVisibility: "None" },
    { time: "04:12 - 04:26", activity: `Uplink Command Buffer & GS Contact: ${groundStationsList[0]?.name || "Svalbard"}`, fuelCost: 0, powerCost: 280, gsVisibility: groundStationsList[0]?.name || "Svalbard" },
    { time: "06:20 - 06:35", activity: `Target Acquisition: ${targets[1]?.name || "Secondary Target"}`, fuelCost: 0, powerCost: 380, gsVisibility: "None" },
    { time: "08:15 - 08:30", activity: "Atmospheric Sensor Health Check", fuelCost: 0, powerCost: 100, gsVisibility: "None" },
    { time: "10:05 - 10:20", activity: "Station Keeping Maneuver (Orbit Raising)", fuelCost: 0.15, powerCost: 650, gsVisibility: "None" },
    { time: "11:50 - 12:05", activity: `Data Downlink Session: ${groundStationsList[1]?.name || "Bengaluru"}`, fuelCost: 0, powerCost: 310, gsVisibility: groundStationsList[1]?.name || "Bengaluru" },
    { time: "16:00 - 18:00", activity: "Payload Standby / Battery Charging Cycle", fuelCost: 0, powerCost: -950, gsVisibility: "None" },
    { time: "22:10 - 22:25", activity: "Reaction Wheel Desaturation", fuelCost: 0.05, powerCost: 200, gsVisibility: "None" }
  ];

  try {
    const newMission = await Mission.create({
      missionName: name,
      objective: objective,
      status: 'PLANNING',
      healthScore: 100,
      confidenceScore: getConfidence(),
      missionType: category[0],
      duration: duration,
      orbit: {
        orbitType,
        altitude,
        inclination,
        eccentricity,
        raan,
        orbitalPeriod,
        repeatCycle,
        explanations: {
          orbitType: `Orbit selection tailored to maintain constant relative angle to the sun/ground and repeat passes over target regions.`,
          altitude: `${altitude} km altitude represents the optimal LEO trade-off balancing high spatial resolution with minimal drag.`,
          inclination: `${inclination}° inclination delivers global repeat-track coverage over all defined coordinates.`,
          eccentricity: `Nearly circular orbit (${eccentricity}) ensures uniform ground track resolution.`,
          orbitalPeriod: `${orbitalPeriod} minutes allows approximately ${Math.round(1440 / orbitalPeriod)} orbits per day.`,
          repeatCycle: `Ground track repeat cycle of ${repeatCycle} days ensures targeted revisits.`
        }
      },
      payloads: payloadList,
      observationPlan: {
        targets,
        revisitFrequency: "12 - 24 hours depending on orbit track overlaps",
        lightingConditions: "Daylight passes optimized for 10:30 AM local time (Descending node)",
        solarElevation: "45° - 60° optimal window to avoid shadowing and specular glare",
        seasonalEffects: "Winter snow cover flags filters; summer scan rates optimized for clear atmosphere",
        schedule: targets.map((t, idx) => ({
          target: t.name,
          lat: t.lat,
          lon: t.lon,
          priority: t.priority,
          bestTime: `Pass #${idx + 1}: ${new Date(Date.now() + (idx * 4 + 2) * 3600000).toISOString().replace('T', ' ').substring(0, 16)} UTC`,
          solarElevation: "52°",
          revisit: t.freq
        }))
      },
      launchPlan: {
        launchVehicle,
        launchSite,
        launchReadinessDate,
        windows: {
          primary: formatWindow(primaryWindowStart, primaryWindowEnd),
          backup: formatWindow(backupWindowStart, backupWindowEnd),
          emergency: formatWindow(emergencyWindowStart, emergencyWindowEnd)
        }
      },
      schedule: timelineEvents,
      weatherRisk: {
        weatherAssessments: {
          rain: "0.2 mm/hr (LOW RISK)",
          wind: "14 knots (LOW RISK)",
          lightning: "0% probability (SAFE)",
          temperature: "18.5°C (SAFE)",
          cloudCover: "12% (SAFE)"
        },
        riskLevel: "Low",
        bufferDays: 2,
        updatedLaunchDate: new Date(baseLaunchDate.getTime() + 2 * 24 * 3600 * 1000).toISOString().split('T')[0]
      },
      groundSegment: {
        groundStations: groundStationsList.map((gs, idx) => ({
          ...gs,
          visibilityWindow: "12.4 minutes",
          contactStart: `T+${idx * 95 + 45}m`,
          contactEnd: `T+${idx * 95 + 57.4}m`,
          blackout: "0.2% probability"
        }))
      },
      communicationPlan: {
        frequencyBand: orbitType.includes("GEO") ? "Ka-Band" : "X-Band (Downlink) / S-Band (Uplink)",
        downlinkCapacity: orbitType.includes("GEO") ? "1.2 Gbps" : "450 Mbps",
        uplinkCapacity: "50 Mbps",
        modulationMethod: "OQPSK / 8PSK",
        signalStrength: "-84 dBm",
        linkMargin: "6.2 dB (SAFE)",
        availability: "99.8%",
        coverageDescription: "Continuous signal link over domestic sectors, with polar tracking ground loops every 98 minutes."
      },
      orbitInsertion: {
        burns: [
          { burn: 1, time: "T+12.4m", deltaV: 18.5, duration: "32s", fuelUsed: 12.4, velocityBefore: 0.0, velocityAfter: 18.5 },
          { burn: 2, time: "T+45.2m", deltaV: 22.1, duration: "45s", fuelUsed: 15.2, velocityBefore: 18.5, velocityAfter: 40.6 },
          { burn: 3, time: "T+95.8m", deltaV: 11.2, duration: "20s", fuelUsed: 8.1, velocityBefore: 40.6, velocityAfter: 51.8 },
          { burn: 4, time: "T+142.1m", deltaV: 2.5, duration: "6s", fuelUsed: 1.8, velocityBefore: 51.8, velocityAfter: 54.3 }
        ]
      },
      fuelBudget: {
        allocations: fuelAllocation,
        totalFuelMargin: Object.values(fuelAllocation).reduce((a, b) => a + b, 0) * 0.15
      },
      powerBudget: {
        solarPower,
        battery,
        powerBudget: [
          { component: "Payload Instruments (Active)", consumptionWatts: 450, dutyCycle: "15%", averageWatts: 67.5 },
          { component: "OBC / Command System", consumptionWatts: 60, dutyCycle: "100%", averageWatts: 60.0 },
          { component: "RF Downlink Transceiver", consumptionWatts: 180, dutyCycle: "12%", averageWatts: 21.6 },
          { component: "ADCS Reaction Wheels", consumptionWatts: 85, dutyCycle: "100%", averageWatts: 85.0 },
          { component: "Thermal Heater Control", consumptionWatts: 110, dutyCycle: "40%", averageWatts: 44.0 }
        ]
      },
      eclipseSchedule: {
        eclipsePeriods: [
          { orbit: "Orbit #1", duration: "34.5 minutes", batteryUsed: "18% SoC" },
          { orbit: "Orbit #2", duration: "34.8 minutes", batteryUsed: "18.2% SoC" },
          { orbit: "Orbit #3", duration: "34.2 minutes", batteryUsed: "17.9% SoC" }
        ],
        remainingPowerMargin: "65.8%"
      },
      dataBudget: {
        generatedPerOrbit: 12.4,
        stored: 48.2,
        downlinked: 11.8,
        storageRemaining: 512 - 48.2
      },
      altitudeProfile: {
        altitudes: {
          injection: altitude - 50,
          transfer: altitude - 20,
          operational: altitude,
          disposal: altitude + 150
        }
      },
      riskAnalysis: {
        risks: [
          { risk: "Launch Ascent Engine Misfire", prob: "Low (1.2%)", impact: "CATASTROPHIC", mitigation: "Strict launch abort automation systems & structural shielding" },
          { risk: "Solar Proton Flare Radiation Storm", prob: "Medium (15%)", impact: "HIGH", mitigation: "Radiation hardened processors, Faraday cage shielding, instrument safe mode triggers" },
          { risk: "Eclipse Deep Battery Discharge", prob: "Low (2%)", impact: "MEDIUM", mitigation: "Autonomous load shedding protocols and high-efficiency lithium cells" },
          { risk: "Ground Station Telemetry Frame Drop", prob: "High (35%)", impact: "LOW", mitigation: "Onboard flash solid-state buffer storage with ARQ frame handshakes" },
          { risk: "Debris Track Conjunction Hazard", prob: "Medium (8%)", impact: "CRITICAL", mitigation: "CORTEX collision avoidance planning algorithms & autonomous radial maneuvers" }
        ],
        overallRiskScore: 32
      },
      satelliteSpecs,
      engineeringAssumptions,
      confidenceScores
    });

    // Populate sub-collection models in parallel
    await Orbit.create({
      missionId: newMission._id,
      orbitType: newMission.orbit.orbitType,
      altitude: newMission.orbit.altitude,
      inclination: newMission.orbit.inclination,
      eccentricity: newMission.orbit.eccentricity,
      raan: newMission.orbit.raan,
      orbitalPeriod: newMission.orbit.orbitalPeriod,
      repeatCycle: newMission.orbit.repeatCycle,
      explanations: newMission.orbit.explanations
    });

    for (const p of newMission.payloads) {
      await Payload.create({
        missionId: newMission._id,
        name: p.name,
        purpose: p.purpose,
        mass: p.mass,
        power: p.power,
        dataRate: p.dataRate,
        resolution: p.resolution,
        accuracy: p.accuracy,
        confidence: p.confidence,
        rationale: p.rationale
      });
    }

    for (const t of newMission.observationPlan.targets) {
      await ObservationTarget.create({
        missionId: newMission._id,
        name: t.name,
        lat: parseFloat(t.lat),
        lon: parseFloat(t.lon),
        priority: t.priority,
        freq: t.freq
      });
    }

    for (const s of newMission.schedule) {
      await ScheduleEvent.create({
        missionId: newMission._id,
        time: s.time,
        activity: s.activity,
        fuelCost: s.fuelCost,
        powerCost: s.powerCost,
        gsVisibility: s.gsVisibility
      });
    }

    for (const gs of newMission.groundSegment.groundStations) {
      await GroundStation.create({
        missionId: newMission._id,
        name: gs.name,
        lat: gs.lat,
        lon: gs.lon,
        visibilityWindow: gs.visibilityWindow,
        contactStart: gs.contactStart,
        contactEnd: gs.contactEnd,
        blackout: gs.blackout
      });
    }

    await CommunicationPlan.create({
      missionId: newMission._id,
      frequencyBand: newMission.communicationPlan.frequencyBand,
      downlinkCapacity: newMission.communicationPlan.downlinkCapacity,
      uplinkCapacity: newMission.communicationPlan.uplinkCapacity,
      modulationMethod: newMission.communicationPlan.modulationMethod,
      signalStrength: newMission.communicationPlan.signalStrength,
      linkMargin: newMission.communicationPlan.linkMargin,
      availability: newMission.communicationPlan.availability,
      coverageDescription: newMission.communicationPlan.coverageDescription
    });

    await FuelBudget.create({
      missionId: newMission._id,
      allocations: newMission.fuelBudget.allocations,
      totalFuelMargin: newMission.fuelBudget.totalFuelMargin
    });

    await PowerBudget.create({
      missionId: newMission._id,
      solarPower: newMission.powerBudget.solarPower,
      battery: newMission.powerBudget.battery,
      powerBudget: newMission.powerBudget.powerBudget
    });

    await RiskAssessment.create({
      missionId: newMission._id,
      risks: newMission.riskAnalysis.risks,
      overallRiskScore: newMission.riskAnalysis.overallRiskScore
    });

    // Create initial revision
    await MissionRevision.create({
      missionId: newMission._id,
      revisionNumber: 1,
      changedAt: new Date().toISOString(),
      changedBy: "AI Scheduler Engine",
      changeSummary: "Initial autonomous 17-stage mission plan configuration.",
      missionData: newMission
    });

    res.status(201).json(newMission);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. GET /missions
router.get('/', async (req, res) => {
  try {
    const list = await Mission.find();
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. GET /missions/:id
router.get('/:id', async (req, res) => {
  try {
    const mission = await Mission.findById(req.params.id);
    if (!mission) return res.status(404).json({ error: "Mission not found." });
    res.json(mission);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. DELETE /missions/:id
router.delete('/:id', async (req, res) => {
  try {
    const result = await Mission.deleteOne({ _id: req.params.id });
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: "Mission not found." });
    }
    
    // Clean up related sub-collections
    await MissionRevision.deleteMany({ missionId: req.params.id });
    await Orbit.deleteMany({ missionId: req.params.id });
    await Payload.deleteMany({ missionId: req.params.id });
    await ObservationTarget.deleteMany({ missionId: req.params.id });
    await ScheduleEvent.deleteMany({ missionId: req.params.id });
    await GroundStation.deleteMany({ missionId: req.params.id });
    await CommunicationPlan.deleteMany({ missionId: req.params.id });
    await FuelBudget.deleteMany({ missionId: req.params.id });
    await PowerBudget.deleteMany({ missionId: req.params.id });
    await RiskAssessment.deleteMany({ missionId: req.params.id });
    await ReplanningScenario.deleteMany({ missionId: req.params.id });

    res.json({ success: true, message: "Mission and all associated configurations deleted successfully." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5. POST /missions/:id/simulations (Telemetry incremental update)
router.post('/:id/simulations', async (req, res) => {
  try {
    const mission = await Mission.findById(req.params.id);
    if (!mission) return res.status(404).json({ error: "Mission not found." });

    const updatedData = mission.toObject ? mission.toObject() : mission;
    
    // Simulate telemetry changes
    updatedData.healthScore = Math.max(70, Math.round(updatedData.healthScore - Math.random() * 5));
    updatedData.confidenceScore = Math.max(80, Math.round(updatedData.confidenceScore - Math.random() * 2));
    
    if (updatedData.status === 'PLANNING') {
      updatedData.status = 'SCHEDULED';
    } else if (updatedData.status === 'SCHEDULED') {
      updatedData.status = 'READY FOR REVIEW';
    } else if (updatedData.status === 'READY FOR REVIEW') {
      updatedData.status = 'EXECUTING';
    }

    const saved = await Mission.findByIdAndUpdate(req.params.id, updatedData, { new: true });
    res.json(saved);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 6. POST /missions/:id/replan
router.post('/:id/replan', async (req, res) => {
  const { anomalyType } = req.body;
  try {
    const mission = await Mission.findById(req.params.id);
    if (!mission) return res.status(404).json({ error: "Mission not found." });

    const updatedPlan = JSON.parse(JSON.stringify(mission.toObject ? mission.toObject() : mission));
    let replanLog = [];

    if (anomalyType === "solar_flare") {
      updatedPlan.weatherRisk.riskLevel = "High";
      updatedPlan.weatherRisk.bufferDays += 4;
      updatedPlan.riskAnalysis.overallRiskScore = 68;
      updatedPlan.status = "REPLANNING";
      
      replanLog = [
        { what: "Solar flare ionization warning triggered", why: "Increased coronal mass ejection detected in SOHO satellite tracking data", impact: "Uplink/downlink noise margin drops by -8dB. Space Weather risk category adjusted to HIGH." },
        { what: "Buffer days adjusted from 2 to 6", why: "Launch readiness date postponed to avoid ionosphere scintillation window", impact: "Target Launch Readiness Date shifted to: " + new Date(new Date(updatedPlan.weatherRisk.updatedLaunchDate).getTime() + 4 * 24 * 3600000).toISOString().split('T')[0] },
        { what: "Observation Schedule modified", why: "Payload sensors scheduled for standby mode during peak solar proton arrival", impact: "Secondary scan pass deactivated on Day 1. Scheduled activities shifted to calibration safe mode." }
      ];
    } 
    else if (anomalyType === "weather_hold") {
      updatedPlan.weatherRisk.weatherAssessments.rain = "12.5 mm/hr (HIGH RISK)";
      updatedPlan.weatherRisk.weatherAssessments.cloudCover = "98% (HIGH RISK)";
      updatedPlan.weatherRisk.riskLevel = "High";
      updatedPlan.weatherRisk.bufferDays += 3;
      updatedPlan.status = "REPLANNING";
      updatedPlan.weatherRisk.updatedLaunchDate = new Date(new Date(updatedPlan.weatherRisk.updatedLaunchDate).getTime() + 3 * 24 * 3600000).toISOString().split('T')[0];

      replanLog = [
        { what: "Launch weather hold warning", why: "Heavy precipitation and ceiling clouds (>95%) violate launch vehicle abort constraints", impact: "Recommended buffer days increased. Launch readiness date delayed by 72 hours." },
        { what: "Ground station visibility blackouts increased", why: "Tropospheric attenuation of Ka-Band downlink transmission frames", impact: "Signal availability estimation reduced to 82% over Svalbard Station." }
      ];
    } 
    else if (anomalyType === "gs_outage") {
      updatedPlan.groundSegment.groundStations[0].blackout = "100% (OUTAGE)";
      updatedPlan.status = "REPLANNING";
      
      updatedPlan.schedule = updatedPlan.schedule.map(item => {
        if (item.gsVisibility === "Svalbard Satellite Station") {
          return {
            ...item,
            activity: "Uplink Command Buffer & GS Contact: ISRO Bengaluru Station (Rerouted)",
            gsVisibility: "ISRO Bengaluru Station",
            powerCost: 320
          };
        }
        return item;
      });

      replanLog = [
        { what: "Svalbard Satellite Ground Outage", why: "Local fiber connectivity blackout in Svalbard network loops", impact: "Ground visibility slot disabled. Visibility duration drops to 0." },
        { what: "Timeline tasks dynamically rerouted", why: "Avoids payload telemetry loss by booking secondary downlink orbits at ISRO Bengaluru", impact: "Uplink contact successfully shifted to Bengaluru ground sector on orbit 2." }
      ];
    }

    // Save changes to database
    const saved = await Mission.findByIdAndUpdate(req.params.id, updatedPlan, { new: true });

    // Track in ReplanningScenario collection
    await ReplanningScenario.create({
      missionId: req.params.id,
      anomalyType,
      replanLog,
      status: 're-planned'
    });

    // Save a new revision
    const count = await MissionRevision.countDocuments({ missionId: req.params.id });
    await MissionRevision.create({
      missionId: req.params.id,
      revisionNumber: count + 1,
      changedAt: new Date().toISOString(),
      changedBy: "Operations Controller",
      changeSummary: `Re-calculated schedule for anomaly: ${anomalyType}`,
      missionData: saved
    });

    res.json({
      plan: saved,
      replanLog,
      activeAnomaly: anomalyType
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 7. GET /missions/:id/timeline
router.get('/:id/timeline', async (req, res) => {
  try {
    const list = await ScheduleEvent.find({ missionId: req.params.id });
    if (list && list.length > 0) {
      return res.json(list);
    }
    const mission = await Mission.findById(req.params.id);
    if (!mission) return res.status(404).json({ error: "Mission not found." });
    res.json(mission.schedule || []);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 8. GET /missions/:id/orbit
router.get('/:id/orbit', async (req, res) => {
  try {
    const data = await Orbit.findOne({ missionId: req.params.id });
    if (data) {
      return res.json(data);
    }
    const mission = await Mission.findById(req.params.id);
    if (!mission) return res.status(404).json({ error: "Mission not found." });
    res.json(mission.orbit || {});
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 9. GET /missions/:id/fuel
router.get('/:id/fuel', async (req, res) => {
  try {
    const data = await FuelBudget.findOne({ missionId: req.params.id });
    if (data) {
      return res.json(data);
    }
    const mission = await Mission.findById(req.params.id);
    if (!mission) return res.status(404).json({ error: "Mission not found." });
    res.json(mission.fuelBudget || {});
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 10. GET /missions/:id/power
router.get('/:id/power', async (req, res) => {
  try {
    const data = await PowerBudget.findOne({ missionId: req.params.id });
    if (data) {
      return res.json(data);
    }
    const mission = await Mission.findById(req.params.id);
    if (!mission) return res.status(404).json({ error: "Mission not found." });
    res.json(mission.powerBudget || {});
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 11. GET /missions/:id/risk
router.get('/:id/risk', async (req, res) => {
  try {
    const data = await RiskAssessment.findOne({ missionId: req.params.id });
    if (data) {
      return res.json(data);
    }
    const mission = await Mission.findById(req.params.id);
    if (!mission) return res.status(404).json({ error: "Mission not found." });
    res.json(mission.riskAnalysis || {});
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 12. GET /missions/:id/report
router.get('/:id/report', async (req, res) => {
  try {
    const mission = await Mission.findById(req.params.id);
    if (!mission) return res.status(404).json({ error: "Mission not found." });

    const r = mission;
    const reportText = `
============================================================
AEROSPACE MISSION MASTER REPORT: ${r.missionName.toUpperCase()}
Generated At: ${new Date().toISOString()}
============================================================

1. MISSION OVERVIEW
------------------------------------------------------------
Objective: ${r.objective}
Mission Type: ${r.missionType}
Life Period: ${r.duration.value} ${r.duration.unit}
Current Status: ${r.status}
Overall Health: ${r.healthScore}%
Confidence Index: ${r.confidenceScore}%

2. ORBIT SPECIFICATIONS
------------------------------------------------------------
Orbit Class: ${r.orbit.orbitType}
Altitude: ${r.orbit.altitude} km
Inclination: ${r.orbit.inclination}°
Eccentricity: ${r.orbit.eccentricity}
Orbital Period: ${r.orbit.orbitalPeriod} minutes
Repeat Cycle: ${r.orbit.repeatCycle} days

3. INSTRUMENTATION PAYLOAD
------------------------------------------------------------
${r.payloads.map((p, idx) => `
Payload #${idx + 1}: ${p.name}
- Purpose: ${p.purpose}
- Dry Mass: ${p.mass} kg
- Peak Power: ${p.power} W
- Data Rate: ${p.dataRate} Mbps
- Spatial Resolution: ${p.resolution}
- Accuracy: ${p.accuracy}
`).join('\n')}

4. LAUNCH CONFIGURATION
------------------------------------------------------------
Launch Vehicle: ${r.launchPlan.launchVehicle}
Launch Site: ${r.launchPlan.launchSite}
Readiness Target: ${r.launchPlan.launchReadinessDate}
Primary Window: ${r.launchPlan.windows.primary}
Backup Window: ${r.launchPlan.windows.backup}
Emergency Window: ${r.launchPlan.windows.emergency}

5. CRITICAL RISKS AND MITIGATION ACTIONS
------------------------------------------------------------
Overall Risk Index: ${r.riskAnalysis.overallRiskScore} / 100
${r.riskAnalysis.risks.map((k, idx) => `
Hazard #${idx + 1}: ${k.risk}
- Probability: ${k.prob}
- Impact Level: ${k.impact}
- Mitigation Action: ${k.mitigation}
`).join('\n')}

============================================================
END OF MISSION OPERATIONS CENTER TRANSMISSION
============================================================
`;
    
    const csvHeader = "Time,Activity,FuelCost,PowerCost,GroundStationVisibility\n";
    const csvRows = r.schedule.map(s => `"${s.time}","${s.activity.replace(/"/g, '""')}",${s.fuelCost},${s.powerCost},"${s.gsVisibility}"`).join("\n");
    const csvContent = csvHeader + csvRows;

    res.json({
      reportMarkdown: reportText,
      timelineCSV: csvContent,
      missionData: r
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
