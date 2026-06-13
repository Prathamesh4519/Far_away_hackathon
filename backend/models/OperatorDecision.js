import { getModel } from '../dbManager.js';

const OperatorDecisionSchemaFields = {
  conjunction_id: { type: String, required: true },
  recommended_maneuver_option_id: { type: String },
  selected_maneuver_option_id: { type: String },
  decision_type: { type: String }, // 'approve' | 'override'
  approved: { type: Boolean, default: false },
  manual_override: { type: Boolean, default: false },
  override_reason: { type: String },
  override_reason_text: { type: String },
  operator_name: { type: String },
  authority: { type: String },
  decision_timestamp: { type: String },
  status: { type: String }, // 'pending' | 'executed'
  notes: { type: String }
};

export const OperatorDecision = getModel('OperatorDecision', OperatorDecisionSchemaFields);
