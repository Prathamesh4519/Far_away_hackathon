import { getModel } from '../dbManager.js';

const PayloadSchemaFields = {
  missionId: { type: String, required: true },
  name: { type: String },
  purpose: { type: String },
  mass: { type: Number },
  power: { type: Number },
  dataRate: { type: Number },
  resolution: { type: String },
  accuracy: { type: String },
  confidence: { type: Number },
  rationale: { type: String }
};

export const Payload = getModel('Payload', PayloadSchemaFields);
