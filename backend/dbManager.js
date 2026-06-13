import mongoose from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';
import path from 'path';

import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbFilePath = path.join(__dirname, 'data.json');
let isMongoConnected = false;

// Helper to load file-backed JSON DB
const loadJSON = () => {
  try {
    if (!fs.existsSync(dbFilePath)) {
      return { users: [], missionplans: [], scheduletasks: [], cortexevents: [], satellites: [], satelliteimages: [] };
    }
    const content = fs.readFileSync(dbFilePath, 'utf8');
    if (!content.trim()) {
      return { users: [], missionplans: [], scheduletasks: [], cortexevents: [], satellites: [], satelliteimages: [] };
    }
    return JSON.parse(content);
  } catch (err) {
    console.error("Error reading JSON database file:", err);
    return { users: [], missionplans: [], scheduletasks: [], cortexevents: [], satellites: [], satelliteimages: [] };
  }
};

// Helper to save to file-backed JSON DB
const saveJSON = (data) => {
  try {
    fs.writeFileSync(dbFilePath, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error("Error writing to JSON database file:", err);
  }
};

// Custom Mock Model class that matches Mongoose CRUD interfaces
class MockModel {
  constructor(name) {
    this.name = name;
    // Map standard Model name to JSON collection keys to ensure compatibility
    if (name === 'ScheduleTask') {
      this.collectionName = 'tasks';
    } else if (name === 'CortexEvent') {
      this.collectionName = 'conjunctions';
    } else {
      this.collectionName = name.toLowerCase() + 's'; // e.g. "users" -> "users"
    }
  }

  async find(query = {}) {
    const data = loadJSON();
    const list = data[this.collectionName] || [];
    return list.filter(item => this._matches(item, query));
  }

  async findOne(query = {}) {
    const data = loadJSON();
    const list = data[this.collectionName] || [];
    const item = list.find(item => this._matches(item, query));
    if (!item) return null;
    return this._wrapDoc(item);
  }

  async findById(id) {
    return this.findOne({ _id: id });
  }

  async create(obj) {
    const data = loadJSON();
    if (!data[this.collectionName]) {
      data[this.collectionName] = [];
    }
    const newDoc = {
      _id: uuidv4(),
      ...obj,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    data[this.collectionName].push(newDoc);
    saveJSON(data);
    return this._wrapDoc(newDoc);
  }

  async findByIdAndUpdate(id, update, options = {}) {
    return this.findOneAndUpdate({ _id: id }, update, options);
  }

  async findOneAndUpdate(query, update, options = {}) {
    const data = loadJSON();
    const list = data[this.collectionName] || [];
    const idx = list.findIndex(item => this._matches(item, query));
    if (idx === -1) return null;

    let updatedItem = { ...list[idx] };
    const fields = update.$set || update;
    updatedItem = { ...updatedItem, ...fields, updatedAt: new Date().toISOString() };

    list[idx] = updatedItem;
    data[this.collectionName] = list;
    saveJSON(data);
    return this._wrapDoc(updatedItem);
  }

  async deleteOne(query = {}) {
    const data = loadJSON();
    const list = data[this.collectionName] || [];
    const idx = list.findIndex(item => this._matches(item, query));
    if (idx > -1) {
      list.splice(idx, 1);
      data[this.collectionName] = list;
      saveJSON(data);
      return { deletedCount: 1 };
    }
    return { deletedCount: 0 };
  }

  async deleteMany(query = {}) {
    const data = loadJSON();
    const list = data[this.collectionName] || [];
    const initialCount = list.length;
    const remaining = list.filter(item => !this._matches(item, query));
    data[this.collectionName] = remaining;
    saveJSON(data);
    return { deletedCount: initialCount - remaining.length };
  }

  async countDocuments(query = {}) {
    const data = loadJSON();
    const list = data[this.collectionName] || [];
    return list.filter(item => this._matches(item, query)).length;
  }

  _matches(item, query) {
    for (const key in query) {
      // Allow matching by either id or _id field transparently
      if (key === 'id' || key === '_id') {
        if (item.id !== query[key] && item._id !== query[key]) {
          return false;
        }
      } else if (item[key] !== query[key]) {
        return false;
      }
    }
    return true;
  }

  // Wrap raw objects with mongoose-like helper methods
  _wrapDoc(rawDoc) {
    const colName = this.collectionName;
    const doc = {
      ...rawDoc,
      toObject: () => rawDoc,
      toJSON: () => rawDoc,
      save: async function() {
        const currentData = loadJSON();
        const items = currentData[colName] || [];
        const index = items.findIndex(x => x._id === this._id);
        if (index > -1) {
          items[index] = { ...this };
          currentData[colName] = items;
          saveJSON(currentData);
        }
        return this;
      }
    };
    return doc;
  }
}

// Database Connection Orchestrator
export const connectDB = async () => {
  try {
    const mongoURI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/cortex';
    await mongoose.connect(mongoURI, {
      serverSelectionTimeoutMS: 2000 // Fast timeout
    });
    isMongoConnected = true;
    console.log('>>> Connected to MongoDB database successfully.');
  } catch (err) {
    isMongoConnected = false;
    console.warn('>>> MongoDB connection failed. Falling back to File-Backed JSON database.');
  }
};

// Model Factory
export const getModel = (name, schemaDefinition) => {
  // If mongo is active, instantiate actual Mongoose model
  if (isMongoConnected) {
    return mongoose.models[name] || mongoose.model(name, new mongoose.Schema(schemaDefinition, { timestamps: true }));
  }
  // Fall back to MockModel
  return new MockModel(name);
};
