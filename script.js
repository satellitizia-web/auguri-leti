"use strict";

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const AU_KM = 149597870.7;
const DAY_MS = 86400000;

const ASTEROID = 
{
  epochJD: 2461200.5,
  a: 2.769263,
  e: 0.1137790,
  i: 10.38398,
  node: 156.81888,
  argPeri: 210.09699,
  meanAnomaly: 136.61094,
  meanMotion: 0.21387389 
};

function julianDate(date) 
{
  return date.getTime() / DAY_MS + 2440587.5;
}

function normalizeRadians(angle) 
{
  const full = 2 * Math.PI;
  return ((angle % full) + full) % full;
}

function solveKepler(meanAnomaly, eccentricity) 
{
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

function orbitalPosition(elements, meanAnomalyDegrees) 
{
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

function earthPosition(jd) 
{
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

  const argPeri = perihelionLongitude;
  const cosW = Math.cos(argPeri), sinW = Math.sin(argPeri);
  const cosI = Math.cos(inclination), sinI = Math.sin(inclination);

  return {
    x: cosW * xOrb - sinW * cosI * yOrb,
    y: sinW * xOrb + cosW * cosI * yOrb,
    z: sinI * yOrb
  };
}

function eclipticToEquatorial(vector) 
{
  const obliquity = 23.439291111 * DEG;
  return {
    x: vector.x,
    y: vector.y * Math.cos(obliquity) - vector.z * Math.sin(obliquity),
    z: vector.y * Math.sin(obliquity) + vector.z * Math.cos(obliquity)
  };
}

function formatRA(radians) 
{
  let hours = normalizeRadians(radians) * RAD / 15;
  const h = Math.floor(hours);
  const minutesFloat = (hours - h) * 60;
  const m = Math.floor(minutesFloat);
  const s = (minutesFloat - m) * 60;
  return `${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m ${s.toFixed(1).padStart(4, "0")}s`;
}

function formatDec(radians) 
{
  const degrees = radians * RAD;
  const sign = degrees < 0 ? "−" : "+";
  const absolute = Math.abs(degrees);
  const d = Math.floor(absolute);
  const minutesFloat = (absolute - d) * 60;
  const m = Math.floor(minutesFloat);
  const s = (minutesFloat - m) * 60;
  return `${sign}${String(d).padStart(2, "0")}° ${String(m).padStart(2, "0")}′ ${s.toFixed(1).padStart(4, "0")}″`;
}

function calculatePosition(date) 
{
  const jd = julianDate(date);
  const daysSinceElements = jd - ASTEROID.epochJD;
  const asteroidM = ASTEROID.meanAnomaly +
    ASTEROID.meanMotion * daysSinceElements;

  const asteroid = orbitalPosition(ASTEROID, asteroidM);
  const earth = earthPosition(jd);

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

function updateDisplay() 
{
  const now = new Date();
  const position = calculatePosition(now);

  //document.getElementById("ra").textContent = formatRA(position.ra);
  //document.getElementById("dec").textContent = formatDec(position.dec);
  document.getElementById("earth-distance").textContent =
    `${position.distanceAU.toFixed(6)} AU (${(position.distanceAU * AU_KM).toLocaleString("en-US", { maximumFractionDigits: 0 })} km)`;
  document.getElementById("sun-distance").textContent =
    `${position.sunDistanceAU.toFixed(6)} AU`;
  document.getElementById("time").textContent =
    now.toISOString().replace("T", " ").replace("Z", " UTC");
  //document.getElementById("status").textContent =
  //  "Position recalculated locally from the orbital model.";
}




const satellite = document.createElement("img");

satellite.src = "leti.png";
satellite.alt = "Satellite";

Object.assign(satellite.style, {
  position: "fixed",
  width: "180px",
  height: "auto",
  top: "15%",
  left: "0",
  zIndex: "10",
  pointerEvents: "none",
  userSelect: "none"
});

document.body.appendChild(satellite);

// Movement settings
const duration = 30000; // 30 seconds

function animateSatellite(timestamp) {
  if (!animateSatellite.start) {
    animateSatellite.start = timestamp;
  }

  const progress = ((timestamp - animateSatellite.start) % duration) / duration;

  // Move from left to right
  const x = progress * (window.innerWidth + satellite.offsetWidth)
    - satellite.offsetWidth;

  // Gentle floating motion
  const y = Math.sin(progress * Math.PI * 4) * 12;

  // Slight rotation
  const rotation = Math.sin(progress * Math.PI * 4) * 5;

  satellite.style.transform =
    `translate(${x}px, ${y}px) rotate(${rotation}deg)`;

  requestAnimationFrame(animateSatellite);
}

requestAnimationFrame(animateSatellite);




document.getElementById("refresh").addEventListener("click", updateDisplay);

updateDisplay();
setInterval(updateDisplay, 10000);
