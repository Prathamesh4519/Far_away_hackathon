import { getModel } from '../dbManager.js';

const MissionSuccessScoreSchemaFields = {
  missionId: { type: String, required: true },
  overallScore: { type: Number },
  breakdown: { type: Object }
};

export const MissionSuccessScore = getModel('MissionSuccessScore', MissionSuccessScoreSchemaFields);
