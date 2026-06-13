import { getModel } from '../dbManager.js';

const ConjunctionEventSchemaFields = {
  satellite_id: { type: String, required: true },
  satellite_name: { type: String, required: true },
  threat_object_id: { type: String, required: true },
  threat_object_name: { type: String, required: true },
  threat_object_type: { type: String, default: 'Debris' },
  data_source: { type: String, default: 'CelesTrak' },
  tracking_sources: { type: Array, default: [] },
  cdm_id: { type: String },
  tle_age_hours: { type: Number, default: 0 },
  data_confidence: { type: Number, default: 0 },
  last_updated_minutes_ago: { type: Number, default: 0 },
  confidence_status: { type: String, default: 'GREEN' },
  time_to_closest_approach_minutes: { type: Number, default: 0 },
  closest_approach_time: { type: String, required: true },
  miss_distance_meters: { type: Number, default: 0 },
  collision_probability_ratio: { type: String },
  collision_probability_decimal: { type: Number, default: 0 },
  relative_velocity_kms: { type: Number, default: 0 },
  object_uncertainty: { type: String, default: 'Low' },
  normalized_collision_probability: { type: Number, default: 0 },
  normalized_miss_distance_inverse: { type: Number, default: 0 },
  normalized_relative_velocity: { type: Number, default: 0 },
  normalized_tca_urgency: { type: Number, default: 0 },
  classification_score: { type: Number, default: 0 },
  threat_level: { type: String, default: 'LOW' },
  status: { type: String, default: 'active' }, // 'active' | 'mitigated' | 'resolved'
  loop_cycle: { type: Number, default: 1 },
  created_at: { type: String },
  updated_at: { type: String }
};

export const ConjunctionEvent = getModel('ConjunctionEvent', ConjunctionEventSchemaFields);
