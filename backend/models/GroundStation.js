import { getModel } from '../dbManager.js';

const GroundStationSchemaFields = {
  missionId: { type: String, required: true },
  name: { type: String },
  lat: { type: String },
  lon: { type: String },
  visibilityWindow: { type: String },
  contactStart: { type: String },
  contactEnd: { type: String },
  blackout: { type: String }
};

export const GroundStation = getModel('GroundStation', GroundStationSchemaFields);
