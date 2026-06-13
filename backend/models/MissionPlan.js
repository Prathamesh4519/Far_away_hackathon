import { getModel } from '../dbManager.js';

const MissionPlanSchemaFields = {
  missionName: { type: String, required: true },
  targets: { type: Array, default: [] }, // Array of targets e.g. [{ name: 'Target-1', lat: 34.5, lng: 45.2, active: true }]
  priorities: { type: Array, default: [] }, // Ordered target names representing priority hierarchy
  orbitConfiguration: {
    altitude: { type: Number, default: 500 },
    inclination: { type: Number, default: 55 },
    raan: { type: Number, default: 0 }
  },
  powerBudget: {
    generationWatts: { type: Number, default: 120 },
    consumptionWatts: { type: Number, default: 95 }
  },
  groundStations: { type: Array, default: [] }, // Array of selected ground station names
  duration: { type: Number, default: 7 }, // duration in days
  status: { type: String, default: 'draft' } // 'draft' | 'active' | 'completed'
};

export const MissionPlan = getModel('MissionPlan', MissionPlanSchemaFields);
