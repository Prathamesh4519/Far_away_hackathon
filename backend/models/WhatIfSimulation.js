import { getModel } from '../dbManager.js';

const WhatIfSimulationSchemaFields = {
  missionId: { type: String, required: true },
  inputs: { type: Object },
  outputs: { type: Object }
};

export const WhatIfSimulation = getModel('WhatIfSimulation', WhatIfSimulationSchemaFields);
