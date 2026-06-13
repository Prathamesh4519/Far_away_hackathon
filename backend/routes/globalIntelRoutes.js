import express from 'express';
import { propagateAllSatellites, getSatelliteOrbitPath } from '../services/celesTrakService.js';
import { getImageryByCoordinates, generateImageIntelligenceReport } from '../services/imageryService.js';
import { authMiddleware } from '../authMiddleware.js';

const router = express.Router();

// 1. GET propagated satellites (Public)
router.get('/satellites', (req, res) => {
  try {
    const list = propagateAllSatellites();
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. GET satellite orbit path (Public)
router.get('/satellites/orbit-path', (req, res) => {
  const { tle1, tle2 } = req.query;
  if (!tle1 || !tle2) {
    return res.status(400).json({ error: "Missing TLE lines parameters (tle1, tle2)" });
  }

  try {
    const path = getSatelliteOrbitPath(tle1, tle2);
    res.json(path);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. GET Earth-observation imagery by coordinates (Protected)
router.get('/imagery', authMiddleware, (req, res) => {
  const { lat, lon, range } = req.query;
  if (!lat || !lon) {
    return res.status(400).json({ error: "Latitude (lat) and Longitude (lon) are required." });
  }

  try {
    const data = getImageryByCoordinates(parseFloat(lat), parseFloat(lon), range || 'all');
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. POST analyze image for AI Intelligence (Protected)
router.post('/imagery/analyze', authMiddleware, (req, res) => {
  const { imageId } = req.body;
  if (!imageId) {
    return res.status(400).json({ error: "imageId is required in request body." });
  }

  try {
    const analysis = generateImageIntelligenceReport(imageId);
    res.json(analysis);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
