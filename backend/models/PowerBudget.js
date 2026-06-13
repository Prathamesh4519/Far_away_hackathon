import { getModel } from '../dbManager.js';

const PowerBudgetSchemaFields = {
  missionId: { type: String, required: true },
  solarPower: { type: Object },
  battery: { type: Object },
  powerBudget: { type: Array }
};

export const PowerBudget = getModel('PowerBudget', PowerBudgetSchemaFields);
