import { getModel } from '../dbManager.js';

const ScheduleEventSchemaFields = {
  missionId: { type: String, required: true },
  time: { type: String },
  activity: { type: String },
  fuelCost: { type: Number },
  powerCost: { type: Number },
  gsVisibility: { type: String }
};

export const ScheduleEvent = getModel('ScheduleEvent', ScheduleEventSchemaFields);
