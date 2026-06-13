import { getModel } from '../dbManager.js';

const ReplanningResultSchemaFields = {
  conjunction_id: { type: String, required: true },
  selected_maneuver_option_id: { type: String },
  fuel_remaining_kg: { type: Number, default: 0 },
  deorbit_reserve_kg: { type: Number, default: 0 },
  available_fuel_kg: { type: Number, default: 0 },
  battery_percent: { type: Number, default: 0 },
  selected_ground_station: { type: String },
  selected_ground_station_time: { type: String },
  original_schedule: { type: Array, default: [] },
  updated_schedule: { type: Array, default: [] },
  tasks_kept: { type: Array, default: [] },
  tasks_delayed: { type: Array, default: [] },
  tasks_rescheduled: { type: Array, default: [] },
  tasks_dropped: { type: Array, default: [] },
  mission_score: { type: Number, default: 0 },
  mission_health: { type: Number, default: 0 },
  ground_station_conflict_resolved: { type: Boolean, default: false },
  data_delay_minutes: { type: Number, default: 0 },
  created_at: { type: String }
};

export const ReplanningResult = getModel('ReplanningResult', ReplanningResultSchemaFields);
