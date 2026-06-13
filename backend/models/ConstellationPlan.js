import { getModel } from '../dbManager.js';

const ConstellationPlanSchemaFields = {
  missionId: { type: String, required: true },
  currentSatellites: { type: Number },
  recommendedSatellites: { type: Number },
  planes: { type: Number },
  satsPerPlane: { type: Number },
  coverageImprovement: { type: String },
  costIncrease: { type: String },
  riskReduction: { type: String },
  timeline: { type: Array, default: [] },
  growthScenarios: { type: Array, default: [] }
};

export const ConstellationPlan = getModel('ConstellationPlan', ConstellationPlanSchemaFields);
