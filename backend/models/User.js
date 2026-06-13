import { getModel } from '../dbManager.js';

const UserSchemaFields = {
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  organization: { type: String }
};

export const User = getModel('User', UserSchemaFields);
