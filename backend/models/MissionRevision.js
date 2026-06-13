import { getModel } from '../dbManager.js';

const MissionRevisionSchemaFields = {
  missionId: { type: String, required: true },
  revisionNumber: { type: Number, required: true },
  changedAt: { type: String, required: true },
  changedBy: { type: String },
  changeSummary: { type: String },
  missionData: { type: Object, required: true }
};

export const MissionRevision = getModel('MissionRevision', MissionRevisionSchemaFields);
