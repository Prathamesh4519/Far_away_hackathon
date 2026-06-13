import { getModel } from '../dbManager.js';

const TradeOffOptionSchemaFields = {
  missionId: { type: String, required: true },
  tier: { type: String }, // 'Budget' | 'Balanced' | 'Premium'
  costLevel: { type: String },
  orbit: { type: String },
  payload: { type: String },
  revisitFrequency: { type: String },
  missionLifetime: { type: String },
  riskLevel: { type: String },
  dataVolume: { type: String },
  groundStationRequirement: { type: String },
  successProbability: { type: Number },
  recommended: { type: Boolean, default: false }
};

export const TradeOffOption = getModel('TradeOffOption', TradeOffOptionSchemaFields);
