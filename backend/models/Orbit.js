import { getModel } from '../dbManager.js';

const OrbitSchemaFields = {
  missionId: { type: String, required: true },
  orbitType: { type: String },
  altitude: { type: Number },
  inclination: { type: Number },
  eccentricity: { type: Number },
  raan: { type: Number },
  orbitalPeriod: { type: Number },
  repeatCycle: { type: Number },
  explanations: { type: Object }
};

export const Orbit = getModel('Orbit', OrbitSchemaFields);
