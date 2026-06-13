// Keplerian Propagator and Conjunction Finder

// Earth gravitational parameter (km^3/s^2)
const MU = 398600.4418;
const EARTH_RADIUS = 6371.0; // km

/**
 * Parses TLE (Two Line Element) parameters
 */
export function parseTLE(line1, line2) {
  try {
    // Inclination (degrees)
    const inclination = parseFloat(line2.substring(8, 16).trim());
    
    // RAAN (degrees)
    const raan = parseFloat(line2.substring(17, 25).trim());
    
    // Eccentricity (decimal point assumed)
    const eccStr = "0." + line2.substring(26, 33).trim();
    const eccentricity = parseFloat(eccStr);
    
    // Argument of Perigee (degrees)
    const argPerigee = parseFloat(line2.substring(34, 42).trim());
    
    // Mean Anomaly (degrees)
    const meanAnomaly = parseFloat(line2.substring(43, 51).trim());
    
    // Mean Motion (revolutions per day)
    const meanMotion = parseFloat(line2.substring(52, 63).trim());

    // Semi-major axis calculation:
    // Period T in seconds = 86400 / meanMotion
    // T = 2 * pi * sqrt(a^3 / MU) => a = ( (T * sqrt(MU)) / (2 * pi) )^(2/3)
    const periodSec = 86400.0 / meanMotion;
    const semiMajorAxis = Math.pow((periodSec * Math.sqrt(MU)) / (2 * Math.PI), 2.0 / 3.0);

    return {
      inclination: inclination * Math.PI / 180.0, // rad
      raan: raan * Math.PI / 180.0,             // rad
      eccentricity,
      argPerigee: argPerigee * Math.PI / 180.0,   // rad
      meanAnomaly: meanAnomaly * Math.PI / 180.0, // rad
      meanMotion: meanMotion * (2.0 * Math.PI) / 86400.0, // rad/sec
      semiMajorAxis
    };
  } catch (err) {
    console.error("Error parsing TLE lines, returning fallback orbital elements:", err);
    return {
      inclination: 51.6 * Math.PI / 180.0,
      raan: 0.0,
      eccentricity: 0.001,
      argPerigee: 0.0,
      meanAnomaly: 0.0,
      meanMotion: 15.5 * (2.0 * Math.PI) / 86400.0,
      semiMajorAxis: EARTH_RADIUS + 400.0
    };
  }
}

/**
 * Propagates position vector [x, y, z] in km relative to Earth center
 * at a given time delta in seconds from epoch (t = 0)
 */
export function propagateSatellite(elements, deltaT, maneuverDeltaV = null) {
  let { semiMajorAxis, eccentricity, inclination, raan, argPerigee, meanAnomaly, meanMotion } = elements;

  // Apply simple orbital maneuver shift if provided
  if (maneuverDeltaV) {
    // A delta-V burn at perigee expands the orbit's semi-major axis:
    // delta-a = 2 * a^2 * v * delta-v / MU
    // Let's model a simple radial/tangential orbit adjustment:
    const deltaA = maneuverDeltaV * 1.5; // Scale factor for visual difference
    semiMajorAxis += deltaA;
    // Shift phase or inclination slightly
    inclination += maneuverDeltaV * 0.00005;
    meanAnomaly += maneuverDeltaV * 0.0001;
  }

  // Calculate new mean anomaly
  let M = (meanAnomaly + meanMotion * deltaT) % (2 * Math.PI);
  if (M < 0) M += 2 * Math.PI;

  // Solve Kepler's Equation: E - e*sin(E) = M
  let E = M;
  for (let i = 0; i < 5; i++) {
    E = E - (E - eccentricity * Math.sin(E) - M) / (1.0 - eccentricity * Math.cos(E));
  }

  // True Anomaly nu
  const cosTrue = (Math.cos(E) - eccentricity) / (1.0 - eccentricity * Math.cos(E));
  const sinTrue = (Math.sqrt(1.0 - eccentricity * eccentricity) * Math.sin(E)) / (1.0 - eccentricity * Math.cos(E));
  let nu = Math.atan2(sinTrue, cosTrue);

  // Distance r
  const r = semiMajorAxis * (1.0 - eccentricity * Math.cos(E));

  // Position in orbital plane
  const xOrb = r * Math.cos(nu);
  const yOrb = r * Math.sin(nu);

  // 3D coordinates rotated to Equatorial frame
  const cosR = Math.cos(raan);
  const sinR = Math.sin(raan);
  const cosI = Math.cos(inclination);
  const sinI = Math.sin(inclination);
  const cosW = Math.cos(argPerigee);
  const sinW = Math.sin(argPerigee);

  const x = xOrb * (cosW * cosR - sinW * sinR * cosI) - yOrb * (sinW * cosR + cosW * sinR * cosI);
  const y = xOrb * (cosW * sinR + sinW * cosR * cosI) - yOrb * (sinW * sinR - cosW * cosR * cosI);
  const z = xOrb * (sinW * sinI) + yOrb * (cosW * sinI);

  // Derive simple latitude and longitude
  const radius = Math.sqrt(x*x + y*y + z*z);
  const lat = Math.asin(z / radius) * 180.0 / Math.PI;
  const lon = Math.atan2(y, x) * 180.0 / Math.PI;
  const alt = radius - EARTH_RADIUS;

  return { x, y, z, lat, lon, alt };
}

/**
 * Generates an array of 3D path coordinates representing one orbit
 */
export function getOrbitPath(tleLine1, tleLine2, steps = 120, maneuverDeltaV = null) {
  const elements = parseTLE(tleLine1, tleLine2);
  const orbitalPeriod = 2.0 * Math.PI / elements.meanMotion; // seconds
  const path = [];

  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * orbitalPeriod;
    const pos = propagateSatellite(elements, t, maneuverDeltaV);
    path.push([pos.x, pos.y, pos.z]);
  }
  return path;
}

/**
 * Searches a 72-hour window to find closest approach times
 */
export function findCloseApproach(satA, satB, maneuverDeltaV_A = null, maneuverDeltaV_B = null) {
  const elemA = parseTLE(satA.tle_line1, satA.tle_line2);
  const elemB = parseTLE(satB.tle_line1, satB.tle_line2);

  let minDistance = Infinity;
  let closestTimeSec = 0;

  // We scan over 72 hours (259200 seconds)
  // Step size: 10 minutes (600 seconds) for coarse pass
  const duration = 72 * 3600;
  const coarseStep = 600;

  for (let t = 0; t <= duration; t += coarseStep) {
    const posA = propagateSatellite(elemA, t, maneuverDeltaV_A);
    const posB = propagateSatellite(elemB, t, maneuverDeltaV_B);

    const dist = Math.sqrt(
      Math.pow(posA.x - posB.x, 2) +
      Math.pow(posA.y - posB.y, 2) +
      Math.pow(posA.z - posB.z, 2)
    );

    if (dist < minDistance) {
      minDistance = dist;
      closestTimeSec = t;
    }
  }

  // Fine-tuning pass around the minimum
  const fineStep = 10; // 10 seconds
  const startFine = Math.max(0, closestTimeSec - coarseStep);
  const endFine = Math.min(duration, closestTimeSec + coarseStep);

  for (let t = startFine; t <= endFine; t += fineStep) {
    const posA = propagateSatellite(elemA, t, maneuverDeltaV_A);
    const posB = propagateSatellite(elemB, t, maneuverDeltaV_B);

    const dist = Math.sqrt(
      Math.pow(posA.x - posB.x, 2) +
      Math.pow(posA.y - posB.y, 2) +
      Math.pow(posA.z - posB.z, 2)
    );

    if (dist < minDistance) {
      minDistance = dist;
      closestTimeSec = t;
    }
  }

  return {
    timeOffsetSeconds: closestTimeSec,
    distanceKm: minDistance,
    positionA: propagateSatellite(elemA, closestTimeSec, maneuverDeltaV_A),
    positionB: propagateSatellite(elemB, closestTimeSec, maneuverDeltaV_B)
  };
}
