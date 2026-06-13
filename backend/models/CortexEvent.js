import { getModel } from '../dbManager.js';

const CortexEventSchemaFields = {
  threatLevel: { type: String, default: 'low' }, // 'low' | 'medium' | 'critical'
  collisionProbability: { type: Number, default: 0 },
  maneuverDecision: { type: String },
  deltaV: { type: Number, default: 0 },
  fuelConsumption: { type: Number, default: 0 },
  affectedTasks: { type: Array, default: [] },
  replannedTasks: { type: Array, default: [] },
  status: { type: String, default: 'active' }, // 'active' | 'mitigated'
  satellite_a: { type: String },
  satellite_b: { type: String },
  satellite_id: { type: String },
  satellite_name: { type: String },
  threat_object_id: { type: String },
  threat_object_name: { type: String },
  closest_approach_time: { type: String },
  timeOffsetSeconds: { type: Number },
  distance_km: { type: Number },
  probability: { type: Number },
  urgency: { type: String }
};

export const CortexEvent = getModel('CortexEvent', CortexEventSchemaFields);
