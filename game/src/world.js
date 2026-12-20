// The courier route: one sunset valley, laid out along +s (metres
// flown). Eight lantern rings thread the river bends, stone towers
// and bird flocks guard the line, and a short lit runway waits
// beside the village at the far end. Everything here is data and
// terrain maths; flight.js moves the plane through it and
// render.js draws it.

export const ROUTE = {
  startAltitude: 46,
  startSpeed: 42,
  ceiling: 135,
  valleyHalfWidth: 88,
  runway: { from: 3560, to: 3920, halfWidth: 11 },
};

// Rings in flying order. x is metres left(-)/right(+) of the valley
// centre line, y is altitude, r is the hoop radius. The line asks
// for a climb, a dive under the tower gap, then a low river run.
export const RINGS = [
  { s: 420, x: -8, y: 48, r: 17 },
  { s: 820, x: 26, y: 62, r: 16 },
  { s: 1220, x: -30, y: 38, r: 16 },
  { s: 1620, x: 6, y: 78, r: 15 },
  { s: 2020, x: 38, y: 44, r: 15 },
  { s: 2420, x: -36, y: 30, r: 15 },
  { s: 2820, x: -4, y: 58, r: 14 },
  { s: 3220, x: 10, y: 34, r: 14 },
];

// Weathered stone watch-towers. Flying into one costs hull; the
// gaps between them are where the rings pull you.
export const TOWERS = [
  { s: 640, x: -34, h: 52 },
  { s: 1040, x: 44, h: 64 },
  { s: 1420, x: -52, h: 58 },
  { s: 1840, x: 30, h: 82 },
  { s: 2220, x: -14, h: 48 },
  { s: 2620, x: 48, h: 66 },
  { s: 3020, x: -44, h: 60 },
  { s: 3380, x: 36, h: 44 },
];

// Bird flocks drift across the route on slow sine paths. Each flock
// is a handful of birds around a moving centre.
export const FLOCKS = [
  { s: 980, x: 0, y: 55, span: 34, phase: 0.4, count: 5 },
  { s: 1980, x: -10, y: 66, span: 40, phase: 2.1, count: 6 },
  { s: 2960, x: 12, y: 42, span: 30, phase: 4.0, count: 5 },
];

// Villages hug the river. Houses are placed by a seeded scatter so
// every flight sees the same lit windows.
export const VILLAGES = [
  { from: 520, to: 900, side: 1 },
  { from: 1500, to: 1950, side: -1 },
  { from: 2320, to: 2750, side: 1 },
  { from: 3300, to: 3980, side: -1 },
];

// The river meanders down the valley floor.
export function riverCentre(s) {
  return Math.sin(s * 0.0016) * 34 + Math.sin(s * 0.00045 + 1.7) * 18;
}

// Ground height: flat valley floor, then terraced shoulders rising
// into the ridge lines on both sides.
export function groundHeight(x, s) {
  const ax = Math.abs(x);
  if (ax < 76) return 0;
  const t = (ax - 76) / 125;
  const ridge = Math.sin(s * 0.004 + (x > 0 ? 2.2 : 0.6)) * 7;
  return t * t * 78 + ridge * t;
}

// Deterministic scatter for trees, houses and field tint so the
// valley is identical on every load and in every screenshot.
export function scatter(seed) {
  let n = (seed * 2654435761) >>> 0;
  n ^= n >> 13;
  n = Math.imul(n, 1274126177) >>> 0;
  n ^= n >> 16;
  return (n >>> 0) / 4294967296;
}

// Crosswind at a moment in the flight: a slow swing plus a gust
// ripple. Positive pushes the plane to the right.
export function windAt(time) {
  return Math.sin(time * 0.11) * 5.5 + Math.sin(time * 0.53 + 1.3) * 2.2;
}

export function flockCentre(flock, time) {
  return {
    x: flock.x + Math.sin(time * 0.16 + flock.phase) * flock.span,
    y: flock.y + Math.sin(time * 0.7 + flock.phase) * 3,
    s: flock.s + Math.cos(time * 0.05 + flock.phase) * 26,
  };
}

export function onRunway(x, s) {
  const r = ROUTE.runway;
  return s >= r.from && s <= r.to && Math.abs(x) <= r.halfWidth;
}
