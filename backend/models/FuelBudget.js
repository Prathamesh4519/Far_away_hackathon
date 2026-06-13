import { getModel } from '../dbManager.js';

const FuelBudgetSchemaFields = {
  missionId: { type: String, required: true },
  allocations: { type: Object },
  totalFuelMargin: { type: Number }
};

export const FuelBudget = getModel('FuelBudget', FuelBudgetSchemaFields);
