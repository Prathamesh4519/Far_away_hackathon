import { getModel } from '../dbManager.js';

const ProjectInfoSchemaFields = {
  missionId: { type: String, required: true },
  projectName: { type: String },
  missionGoal: { type: String },
  category: { type: String },
  duration: { type: String },
  targetUsers: { type: String },
  targetRegion: { type: String },
  constraints: { type: Array, default: [] },
  outcome: { type: String },
  confidenceScore: { type: Number }
};

export const ProjectInfo = getModel('ProjectInfo', ProjectInfoSchemaFields);
