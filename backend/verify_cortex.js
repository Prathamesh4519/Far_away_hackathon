const BASE_URL = 'http://localhost:5000/api';

async function runTests() {
  console.log("=== STARTING CORTEX ENDPOINT VERIFICATION ===");
  let token = '';

  // 1. Verify Login
  console.log("\n1. Testing Login API with seeded credentials...");
  try {
    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'operator@cortex.esa',
        password: 'password123'
      })
    });
    
    if (loginRes.status === 200) {
      const loginData = await loginRes.json();
      token = loginData.token;
      console.log(`[PASS] Login successful! Token acquired: ${token.substring(0, 15)}...`);
    } else {
      console.error(`[FAIL] Login API returned status: ${loginRes.status}`);
      const text = await loginRes.text();
      console.error(`Response details: ${text}`);
      process.exit(1);
    }
  } catch (err) {
    console.error("[FAIL] Error connecting to Login API:", err);
    process.exit(1);
  }

  // 2. Fetch Satellites List (Public)
  console.log("\n2. Testing GET Satellites (Public endpoint)...");
  try {
    const satRes = await fetch(`${BASE_URL}/satellites`);
    if (satRes.status === 200) {
      const sats = await satRes.json();
      console.log(`[PASS] Satellites fetched successfully. Constellation size: ${sats.length}`);
      sats.forEach(s => console.log(`  - ${s.name} (NORAD: ${s.norad_id || 'N/A'}, Fuel: ${s.fuel_budget})`));
    } else {
      console.error(`[FAIL] Satellites API returned status: ${satRes.status}`);
    }
  } catch (err) {
    console.error("[FAIL] Error connecting to Satellites API:", err);
  }

  // 3. Trigger Conjunction Threat
  console.log("\n3. Testing Conjunction Threat Trigger...");
  try {
    const conjRes = await fetch(`${BASE_URL}/conjunction/trigger-demo`, {
      method: 'POST'
    });
    if (conjRes.status === 200) {
      const conj = await conjRes.json();
      console.log(`[PASS] Conjunction threat triggered successfully!`);
      console.log(`  - Threat ID: ${conj.id}`);
      console.log(`  - Satellite A: ${conj.satellite_a} vs Satellite B: ${conj.satellite_b}`);
      console.log(`  - Distance: ${conj.distance_km} km`);
      console.log(`  - Collision Probability: ${conj.probability * 100}%`);
    } else {
      console.error(`[FAIL] Conjunction trigger API returned status: ${conjRes.status}`);
    }
  } catch (err) {
    console.error("[FAIL] Error connecting to Conjunction Trigger API:", err);
  }

  // 4. Request Capture (Protected)
  console.log("\n4. Testing Live Feed Image Capture (Protected endpoint)...");
  try {
    const capRes = await fetch(`${BASE_URL}/satellites/sat-1/request-capture`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    if (capRes.status === 200) {
      const cap = await capRes.json();
      console.log(`[PASS] Live feed capture request submitted! Response:`, cap);
    } else {
      console.error(`[FAIL] Capture API returned status: ${capRes.status}`);
    }
  } catch (err) {
    console.error("[FAIL] Error connecting to Capture API:", err);
  }

  // 5. Fetch Dashboard metrics
  console.log("\n5. Testing GET Dashboard metrics...");
  try {
    const dbRes = await fetch(`${BASE_URL}/dashboard`);
    if (dbRes.status === 200) {
      const metrics = await dbRes.json();
      console.log(`[PASS] Dashboard metrics fetched successfully!`);
      console.log(`  - Active Satellites Count: ${metrics.satellitesCount}`);
      console.log(`  - Active Missions Count: ${metrics.activeMissionsCount}`);
      console.log(`  - Scheduling Conflicts: ${metrics.conflictsCount}`);
      console.log(`  - Operations Efficiency: ${metrics.operationsEfficiency}%`);
    } else {
      console.error(`[FAIL] Dashboard API returned status: ${dbRes.status}`);
    }
  } catch (err) {
    console.error("[FAIL] Error connecting to Dashboard API:", err);
  }

  // 6. Fetch Global Intel Satellites (SGP4 Propagator)
  console.log("\n6. Testing GET Global Intel Satellites (SGP4 Propagator)...");
  try {
    const globSatRes = await fetch(`${BASE_URL}/global-intel/satellites`);
    if (globSatRes.status === 200) {
      const globSats = await globSatRes.json();
      console.log(`[PASS] Global Intel Satellites propagated successfully! Size: ${globSats.length}`);
      if (globSats.length > 0) {
        const first = globSats[0];
        console.log(`  - Sample: ${first.name} (NORAD: ${first.norad_id}, Lat: ${first.position.lat}, Lon: ${first.position.lon}, Alt: ${first.position.alt}km, Velocity: ${first.velocity}km/s)`);
      }
    } else {
      console.error(`[FAIL] Global Intel Satellites API returned status: ${globSatRes.status}`);
    }
  } catch (err) {
    console.error("[FAIL] Error connecting to Global Intel Satellites API:", err);
  }

  // 7. Fetch Satellite Orbit Path
  console.log("\n7. Testing GET Satellite Orbit Path (SGP4 Trail)...");
  try {
    const tle1 = "1 25544U 98067A   26159.57638889  .00016717  00000-0  30280-3 0  9995";
    const tle2 = "2 25544  51.6418  24.8430 0005322  93.4561 266.7583 15.49842838571239";
    const pathRes = await fetch(`${BASE_URL}/global-intel/satellites/orbit-path?tle1=${encodeURIComponent(tle1)}&tle2=${encodeURIComponent(tle2)}`);
    if (pathRes.status === 200) {
      const trail = await pathRes.json();
      console.log(`[PASS] Satellite Orbit Path computed successfully! Points generated: ${trail.length}`);
    } else {
      console.error(`[FAIL] Orbit Path API returned status: ${pathRes.status}`);
    }
  } catch (err) {
    console.error("[FAIL] Error connecting to Orbit Path API:", err);
  }

  // 8. Fetch Copernicus/Landsat Imagery by Coordinate (Protected)
  console.log("\n8. Testing GET Copernicus/Landsat Imagery by Coordinate...");
  try {
    const imgRes = await fetch(`${BASE_URL}/global-intel/imagery?lat=35.12&lon=-120.45&range=all`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    if (imgRes.status === 200) {
      const imgData = await imgRes.json();
      console.log(`[PASS] Earth Observation imagery retrieved successfully! Location: ${imgData.locationName}`);
      console.log(`  - Historical points available: ${imgData.history.length}`);
    } else {
      console.error(`[FAIL] Imagery API returned status: ${imgRes.status}`);
    }
  } catch (err) {
    console.error("[FAIL] Error connecting to Imagery API:", err);
  }

  // 9. Post AI Imagery Anomaly Analysis (Protected)
  console.log("\n9. Testing POST AI Geological Anomaly Analysis...");
  try {
    const aiRes = await fetch(`${BASE_URL}/global-intel/imagery/analyze`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        imageId: "img-med-1"
      })
    });
    if (aiRes.status === 200) {
      const aiReport = await aiRes.json();
      console.log(`[PASS] AI Observation analysis succeeded!`);
      console.log(`  - Freshness Index: ${aiReport.freshnessIndex}`);
      console.log(`  - AI Summary: ${aiReport.description}`);
    } else {
      console.error(`[FAIL] AI Analysis API returned status: ${aiRes.status}`);
    }
  } catch (err) {
    console.error("[FAIL] Error connecting to AI Analysis API:", err);
  }

  console.log("\n=== CORTEX ENDPOINT VERIFICATION COMPLETED ===");
}

runTests();
