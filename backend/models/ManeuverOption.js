import { getModel } from '../dbManager.js';

const ManeuverOptionSchemaFields = {
  conjunction_id: { type: String, required: true },
  option_code: { type: String, required: true },
  name: { type: String, required: true },
  maneuver_type: { type: String, required: true },
  purpose: { type: String },
  good_for: { type: String },
  delta_v_ms: { type: Number, default: 0 },
  fuel_cost_kg: { type: Number, default: 0 },
  fuel_label: { type: String },
  safety_score: { type: Number, default: 0 },
  new_miss_distance_km: { type: Number, default: 0 },
  mission_delay_minutes: { type: Number, default: 0 },
  tasks_lost: { type: Number, default: 0 },
  tasks_affected: { type: Number, default: 0 },
  battery_impact_percent: { type: Number, default: 0 },
  ground_station_dependency: { type: String },
  risk_after_maneuver: { type: String },
  deorbit_reserve_status: { type: String, default: 'SAFE' },
  fuel_after_maneuver_kg: { type: Number, default: 0 },
  required_deorbit_reserve_kg: { type: Number, default: 0 },
  reserve_margin_kg: { type: Number, default: 0 },
  blocked: { type: Boolean, default: false },
  blocked_reason: { type: String },
  regulatory_status: { type: String, default: 'COMPLIANT' },
  recommended: { type: Boolean, default: false },
  created_at: { type: String }
};

export const ManeuverOption = getModel('ManeuverOption', ManeuverOptionSchemaFields);
