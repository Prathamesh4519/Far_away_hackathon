import { getModel } from '../dbManager.js';

const SatelliteImageSchemaFields = {
  satelliteId: { type: String, required: true },
  imageUrl: { type: String, required: true },
  capturedAt: { type: Date, default: Date.now },
  location: { type: String }, // coordinates or ground target name
  imageType: { type: String, default: 'Earth Observation' }, // 'Earth Observation' | 'Disaster Monitoring' | 'Terrain Mapping'
  status: { type: String, default: 'nominal' },
  aiSummary: { type: String }
};

export const SatelliteImage = getModel('SatelliteImage', SatelliteImageSchemaFields);
