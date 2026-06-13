import { getModel } from '../dbManager.js';

const ReplanningScenarioSchemaFields = {
  missionId: { type: String, required: true },
  anomalyType: { type: String },
  replanLog: { type: Array },
  status: { type: String }
};

export const ReplanningScenario = getModel('ReplanningScenario', ReplanningScenarioSchemaFields);
