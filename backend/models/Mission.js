import { getModel } from '../dbManager.js';

const MissionSchemaFields = {
  missionName: { type: String, required: true },
  objective: { type: String, required: true },
  status: { type: String, default: 'PLANNING' }, // 'PLANNING' | 'SCHEDULED' | 'READY FOR REVIEW' | 'EXECUTING' | 'REPLANNING'
  healthScore: { type: Number, default: 100 },
  confidenceScore: { type: Number, default: 95 },
  missionType: { type: String, default: 'Earth Observation' },
  duration: {
    value: { type: Number, default: 5 },
    unit: { type: String, default: 'Years' }
  },
  orbit: {
    orbitType: { type: String },
    altitude: { type: Number },
    inclination: { type: Number },
    eccentricity: { type: Number },
    raan: { type: Number },
    orbitalPeriod: { type: Number },
    repeatCycle: { type: Number },
    explanations: { type: Object }
  },
  payloads: { type: Array, default: [] },
  observationPlan: {
    targets: { type: Array, default: [] },
    revisitFrequency: { type: String },
    lightingConditions: { type: String },
    solarElevation: { type: String },
    seasonalEffects: { type: String },
    schedule: { type: Array, default: [] }
  },
  launchPlan: {
    launchVehicle: { type: String },
    launchSite: { type: String },
    launchReadinessDate: { type: String },
    windows: { type: Object }
  },
  schedule: { type: Array, default: [] },
  weatherRisk: {
    weatherAssessments: { type: Object },
    riskLevel: { type: String },
    bufferDays: { type: Number },
    updatedLaunchDate: { type: String }
  },
  groundSegment: {
    groundStations: { type: Array, default: [] }
  },
  communicationPlan: {
    frequencyBand: { type: String },
    downlinkCapacity: { type: String },
    uplinkCapacity: { type: String },
    modulationMethod: { type: String },
    signalStrength: { type: String },
    linkMargin: { type: String },
    availability: { type: String },
    coverageDescription: { type: String }
  },
  orbitInsertion: {
    burns: { type: Array, default: [] }
  },
  fuelBudget: {
    allocations: { type: Object },
    totalFuelMargin: { type: Number }
  },
  powerBudget: {
    solarPower: { type: Object },
    battery: { type: Object },
    powerBudget: { type: Array, default: [] }
  },
  eclipseSchedule: {
    eclipsePeriods: { type: Array, default: [] },
    remainingPowerMargin: { type: String }
  },
  dataBudget: {
    generatedPerOrbit: { type: Number },
    stored: { type: Number },
    downlinked: { type: Number },
    storageRemaining: { type: Number }
  },
  altitudeProfile: {
    altitudes: { type: Object }
  },
  riskAnalysis: {
    risks: { type: Array, default: [] },
    overallRiskScore: { type: Number }
  },
  satelliteSpecs: { type: Object },
  engineeringAssumptions: { type: Object },
  confidenceScores: { type: Object }
};

export const Mission = getModel('Mission', MissionSchemaFields);
