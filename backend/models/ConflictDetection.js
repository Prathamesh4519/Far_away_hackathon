import { getModel } from '../dbManager.js';

const ConflictDetectionSchemaFields = {
  missionId: { type: String, required: true },
  conflicts: { type: Array, default: [] }
};

export const ConflictDetection = getModel('ConflictDetection', ConflictDetectionSchemaFields);
