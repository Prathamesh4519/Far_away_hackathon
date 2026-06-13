import { getModel } from '../dbManager.js';

const ScheduleTaskSchemaFields = {
  satellite_id: { type: String, required: true },
  taskName: { type: String, required: true },
  target: { type: String },
  startTime: { type: Number, required: true }, // simulation hours from start
  endTime: { type: Number, required: true },
  batteryRequirement: { type: Number, default: 0 },
  downlinkRequirement: { type: Boolean, default: false },
  priority: { type: Number, default: 1 },
  fuel_cost: { type: Number, default: 0 },
  status: { type: String, default: 'scheduled' }, // 'scheduled' | 'executed' | 'failed'
  conflictStatus: { type: String, default: 'nominal' } // 'nominal' | 'conflict'
};

export const ScheduleTask = getModel('ScheduleTask', ScheduleTaskSchemaFields);
