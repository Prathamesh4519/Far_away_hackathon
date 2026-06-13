import { getModel } from '../dbManager.js';

const OrbitDesignSchemaFields = {
  missionId: { type: String, required: true },
  orbitType: { type: String },
  altitude: { type: Number },
  inclination: { type: Number },
  eccentricity: { type: Number },
  orbitalPeriod: { type: Number },
  repeatCycle: { type: Number },
  revisitFrequency: { type: String },
  explanations: { type: Object }
};

export const OrbitDesign = getModel('OrbitDesign', OrbitDesignSchemaFields);
