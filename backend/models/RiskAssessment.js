import { getModel } from '../dbManager.js';

const RiskAssessmentSchemaFields = {
  missionId: { type: String, required: true },
  risks: { type: Array },
  overallRiskScore: { type: Number }
};

export const RiskAssessment = getModel('RiskAssessment', RiskAssessmentSchemaFields);
