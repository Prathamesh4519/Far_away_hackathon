import { getModel } from '../dbManager.js';

const LearningEventSchemaFields = {
  conjunction_id: { type: String, required: true },
  ai_recommended_option_id: { type: String },
  operator_selected_option_id: { type: String },
  overridden_agent: { type: String },
  chosen_agent: { type: String },
  override_reason: { type: String },
  outcome: { type: String },
  threat_avoided: { type: Boolean, default: false },
  fuel_saved_or_lost_kg: { type: Number, default: 0 },
  tasks_saved_or_lost: { type: Number, default: 0 },
  final_risk_level: { type: String },
  geometry_class: { type: String },
  previous_weights: { type: Object, default: {} },
  updated_weights: { type: Object, default: {} },
  weight_delta: { type: Object, default: {} },
  created_at: { type: String }
};

export const LearningEvent = getModel('LearningEvent', LearningEventSchemaFields);
