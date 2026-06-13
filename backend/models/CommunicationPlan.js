import { getModel } from '../dbManager.js';

const CommunicationPlanSchemaFields = {
  missionId: { type: String, required: true },
  frequencyBand: { type: String },
  downlinkCapacity: { type: String },
  uplinkCapacity: { type: String },
  modulationMethod: { type: String },
  signalStrength: { type: String },
  linkMargin: { type: String },
  availability: { type: String },
  coverageDescription: { type: String }
};

export const CommunicationPlan = getModel('CommunicationPlan', CommunicationPlanSchemaFields);
