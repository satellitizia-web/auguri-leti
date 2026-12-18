/*
 * 39 Laetitia — GitHub Pages only.
 * No API calls, server, build step, package, or external dependency.
 *
 * Uses approximate osculating elements for epoch 2026-06-09:
 * a = 2.769263 AU, e = 0.1137790, i = 10.38398 deg,
 * ascending node = 156.81888 deg, argument of perihelion = 210.09699 deg,
 * mean anomaly = 136.61094 deg.
 *
 * The asteroid is propagated as a two-body Kepler orbit. Earth's orbit is
 * represented by low-precision secular elements. Light-time, perturbations,
 * aberration, nutation, and topocentric parallax are not modelled.
 */

"use strict";

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const AU_KM = 149597870.7;
const DAY_MS = 86400000;

// 39 Laetitia orbital elements, referenced to J2000 ecliptic coordinates.
// Element epoch: 2026-06-09 00:00 UTC.
const ASTEROID = {
  epochJD: 2461200.5,
  a: 2.769263,
  e: 0.1137790,
  i: 10.38398,
  node: 156.81888,
  argPeri: 210.09699,
  meanAnomaly: 136.61094,
  meanMotion: 0.21387389 // degrees per day
};

function julianDate(date) {
  return date.getTime() / DAY_MS + 2440587.5;
}

function normalizeRadians(angle) {
  const full = 2 * Math.PI;
  return ((angle % full) + full) % full;
}

function solveKepler(meanAnomaly, eccentricity) {
  const M = normalizeRadians(meanAnomaly);
  let E = eccentricity < 0.8 ? M : Math.PI;
  for (let n = 0; n < 20; n++) {
    const delta = (E - eccentricity * Math.sin(E) - M) /
      (1 - eccentricity * Math.cos(E));
    E -= delta;
    if (Math.abs(delta) < 1e-12) break;
  }
  return E;
}

// Heliocentric ecliptic J2000 coordinates from a Kepler orbit.
function orbitalPosition(elements, meanAnomalyDegrees) {
  const e = elements.e;
  const E = solveKepler(meanAnomalyDegrees * DEG, e);
  const xOrb = elements.a * (Math.cos(E) - e);
  const yOrb = elements.a * Math.sqrt(1 - e * e) * Math.sin(E);

  const i = elements.i * DEG;
  const node = elements.node * DEG;
  const arg = elements.argPeri * DEG;

  const cosO = Math.cos(node), sinO = Math.sin(node);
  const cosW = Math.cos(arg), sinW = Math.sin(arg);
  const cosI = Math.cos(i), sinI = Math.sin(i);

  return {
    x: (cosO * cosW - sinO * sinW * cosI) * xOrb +
       (-cosO * sinW - sinO * cosW * cosI) * yOrb,
    y: (sinO * cosW + cosO * sinW * cosI) * xOrb +
       (-sinO * sinW + cosO * cosW * cosI) * yOrb,
    z: (sinW * sinI) * xOrb + (cosW * sinI) * yOrb
  };
}

// Low-precision Earth heliocentric orbit, using secular J2000 elements.
function earthPosition(jd) {
  const T = (jd - 2451545.0) / 36525;
  const a = 1.00000261 + 0.00000562 * T;
  const e = 0.01671123 - 0.00004392 * T - 0.000000126 * T * T;
  const inclination = (-0.00001531 - 0.01294668 * T) * DEG;
  const meanLongitude = (100.46457166 + 35999.37244981 * T) * DEG;
  const perihelionLongitude = (102.93768193 + 0.32327364 * T) * DEG;
  const meanAnomaly = meanLongitude - perihelionLongitude;

  const E = solveKepler(meanAnomaly, e);
  const xOrb = a * (Math.cos(E) - e);
  const yOrb = a * Math.sqrt(1 - e * e) * Math.sin(E);

  // For Earth, the longitude of ascending node is effectively zero
  // in this low-precision element set.
  const argPeri = perihelionLongitude;
  const cosW = Math.cos(argPeri), sinW = Math.sin(argPeri);
  const cosI = Math.cos(inclination), sinI = Math.sin(inclination);

  return {
    x: cosW * xOrb - sinW * cosI * yOrb,
    y: sinW * xOrb + cosW * cosI * yOrb,
    z: sinI * yOrb
  };
}

function eclipticToEquatorial(vector) {
  const obliquity = 23.439291111 * DEG;
  return {
    x: vector.x,
    y: vector.y * Math.cos(obliquity) - vector.z * Math.sin(obliquity),
    z: vector.y * Math.sin(obliquity) + vector.z * Math.cos(obliquity)
  };
}

function formatRA(radians) {
  let hours = normalizeRadians(radians) * RAD / 15;
  const h = Math.floor(hours);
  const minutesFloat = (hours - h) * 60;
  const m = Math.floor(minutesFloat);
  const s = (minutesFloat - m) * 60;
  return `${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m ${s.toFixed(1).padStart(4, "0")}s`;
}

function formatDec(radians) {
  const degrees = radians * RAD;
  const sign = degrees < 0 ? "−" : "+";
  const absolute = Math.abs(degrees);
  const d = Math.floor(absolute);
  const minutesFloat = (absolute - d) * 60;
  const m = Math.floor(minutesFloat);
  const s = (minutesFloat - m) * 60;
  return `${sign}${String(d).padStart(2, "0")}° ${String(m).padStart(2, "0")}′ ${s.toFixed(1).padStart(4, "0")}″`;
}

function calculatePosition(date) {
  const jd = julianDate(date);
  const daysSinceElements = jd - ASTEROID.epochJD;
  const asteroidM = ASTEROID.meanAnomaly +
    ASTEROID.meanMotion * daysSinceElements;

  const asteroid = orbitalPosition(ASTEROID, asteroidM);
  const earth = earthPosition(jd);

  // Geocentric vector: asteroid position minus Earth's heliocentric position.
  const geoEcliptic = {
    x: asteroid.x - earth.x,
    y: asteroid.y - earth.y,
    z: asteroid.z - earth.z
  };

  const distanceAU = Math.hypot(geoEcliptic.x, geoEcliptic.y, geoEcliptic.z);
  const sunDistanceAU = Math.hypot(asteroid.x, asteroid.y, asteroid.z);
  const equatorial = eclipticToEquatorial(geoEcliptic);
  const ra = Math.atan2(equatorial.y, equatorial.x);
  const dec = Math.atan2(
    equatorial.z,
    Math.hypot(equatorial.x, equatorial.y)
  );

  return { ra, dec, distanceAU, sunDistanceAU };
}

function updateDisplay() {
  const now = new Date();
  const position = calculatePosition(now);

  document.getElementById("ra").textContent = formatRA(position.ra);
  document.getElementById("dec").textContent = formatDec(position.dec);
  document.getElementById("earth-distance").textContent =
    `${position.distanceAU.toFixed(6)} AU (${(position.distanceAU * AU_KM).toLocaleString("en-US", { maximumFractionDigits: 0 })} km)`;
  document.getElementById("sun-distance").textContent =
    `${position.sunDistanceAU.toFixed(6)} AU`;
  document.getElementById("time").textContent =
    now.toISOString().replace("T", " ").replace("Z", " UTC");
  document.getElementById("status").textContent =
    "Position recalculated locally from the orbital model.";
}

document.getElementById("refresh").addEventListener("click", updateDisplay);

// Calculate immediately when opened, then recalculate every 10 seconds.
updateDisplay();
setInterval(updateDisplay, 10000);
