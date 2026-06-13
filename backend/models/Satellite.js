import { getModel } from '../dbManager.js';

const SatelliteSchemaFields = {
  satelliteId: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  norad_id: { type: String, required: true },
  orbitType: { type: String, default: 'LEO' },
  missionType: { type: String, default: 'Earth Observation' },
  fuel_budget: { type: Number, default: 100 },
  tle_line1: { type: String, required: true },
  tle_line2: { type: String, required: true },
  status: { type: String, default: 'active' }, // 'active' | 'standby' | 'decommissioned'
  risk_status: { type: String, default: 'safe' } // 'safe' | 'critical'
};

export const Satellite = getModel('Satellite', SatelliteSchemaFields);
