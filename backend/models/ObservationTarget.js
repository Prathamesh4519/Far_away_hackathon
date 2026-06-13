import { getModel } from '../dbManager.js';

const ObservationTargetSchemaFields = {
  missionId: { type: String, required: true },
  name: { type: String },
  lat: { type: Number },
  lon: { type: Number },
  priority: { type: String },
  freq: { type: String }
};

export const ObservationTarget = getModel('ObservationTarget', ObservationTargetSchemaFields);
