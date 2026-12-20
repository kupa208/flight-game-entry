// Flight model for the lantern paper plane.
//
// Arcade-honest rather than simulated: banking is what turns you,
// speed buys climb, the wind brake trades speed for a steep safe
// descent, and the crosswind always has a vote. Collisions with
// towers and birds cost hull; the ground ends the flight one way
// or the other, as a landing on the runway or as a crash.

import { FLOCKS, RINGS, ROUTE, TOWERS, flockCentre, groundHeight, onRunway, windAt } from './world.js';

export function newFlight() {
  return {
    mode: 'title', // title | flying | landed | crashed
    x: 0,
    y: ROUTE.startAltitude,
    s: 0,
    speed: ROUTE.startSpeed,
    vx: 0,
    vy: 0,
    roll: 0, // bank angle, radians; positive banks right
    pitch: 0, // visual nose angle
    heading: 0, // degrees, 0 = down-valley, + = veering right
    wind: 0,
    hull: 100,
    rings: RINGS.map((ring) => ({ ...ring, done: false })),
    nextRing: 0,
    time: 0,
    hits: 0,
    invulnerable: 0,
    shake: 0,
    message: '',
    messageUntil: 0,
    autopilot: false,
    landingQuality: '',
    score: 0,
    events: [], // sound cues drained by main.js each frame
  };
}

function say(flight, text, seconds = 2.6) {
  flight.message = text;
  flight.messageUntil = flight.time + seconds;
}

function hurt(flight, amount, why) {
  if (flight.invulnerable > 0 || flight.mode !== 'flying') return;
  flight.hull = Math.max(0, flight.hull - amount);
  flight.hits += 1;
  flight.invulnerable = 1.6;
  flight.shake = 1;
  flight.events.push('thud');
  if (flight.hull <= 0) {
    endFlight(flight, false, 'The lantern frame gave way. The mail went down with the light.');
  } else {
    say(flight, why);
  }
}

export function endFlight(flight, landed, reason) {
  flight.mode = landed ? 'landed' : 'crashed';
  flight.endReason = reason;
  flight.events.push(landed ? 'win' : 'crash');
  const timeBonus = Math.max(0, 3600 - Math.round(flight.time) * 14);
  const hullBonus = flight.hull * 22;
  const ringBonus = flight.nextRing * 450;
  const smooth = flight.landingQuality === 'Feather-soft' ? 900
    : flight.landingQuality === 'Firm but fair' ? 450 : 0;
  flight.score = landed ? 2000 + timeBonus + hullBonus + ringBonus + smooth
    : ringBonus + Math.round(flight.s / 10);
}

// One physics step. `input` is {bank, climb, boost, brake} with
// bank/climb in -1..1 from keys or mouse drag.
export function stepFlight(flight, input, dt) {
  if (flight.mode !== 'flying') return;
  flight.time += dt;
  flight.invulnerable = Math.max(0, flight.invulnerable - dt);
  flight.shake = Math.max(0, flight.shake - dt * 2.4);
  flight.wind = windAt(flight.time);

  // Throttle: the plane settles at cruise, Shift stokes the lantern
  // burner, Space spills wind from the paper wings.
  const targetSpeed = input.boost ? 69 : input.brake ? 30 : 43;
  flight.speed += (targetSpeed - flight.speed) * Math.min(1, dt * 0.9);

  // Bank rolls the plane; the sideways slide follows the bank and
  // grows with speed, so fast turns are wide turns.
  const targetRoll = input.bank * 0.95;
  flight.roll += (targetRoll - flight.roll) * Math.min(1, dt * 4.2);
  flight.vx = Math.sin(flight.roll) * flight.speed * 0.62;

  // Climb authority fades when slow; below stall speed the nose
  // drops on its own until speed returns.
  const authority = Math.min(1, flight.speed / 40);
  let targetVy = input.climb * 17 * authority;
  if (input.brake) targetVy -= 2;
  if (flight.speed < 28) targetVy -= (28 - flight.speed) * 0.85;
  flight.vy += (targetVy - flight.vy) * Math.min(1, dt * 2.6);
  flight.pitch += ((flight.vy / 26) - flight.pitch) * Math.min(1, dt * 3);

  const prevS = flight.s;
  flight.x += (flight.vx + flight.wind) * dt;
  flight.y += flight.vy * dt;
  flight.s += flight.speed * dt;
  flight.heading = Math.atan2(flight.vx + flight.wind, flight.speed) * 180 / Math.PI;

  // Valley walls are soft: the ridge updraft pushes you back in,
  // scraping the terraces if you insist.
  const wall = ROUTE.valleyHalfWidth;
  if (flight.x > wall) { flight.x = wall; if (flight.y < groundHeight(wall, flight.s)) hurt(flight, 14, 'Terrace scrape! The ridge pushes you back.'); }
  if (flight.x < -wall) { flight.x = -wall; if (flight.y < groundHeight(-wall, flight.s)) hurt(flight, 14, 'Terrace scrape! The ridge pushes you back.'); }
  if (flight.y > ROUTE.ceiling) { flight.y = ROUTE.ceiling; flight.vy = Math.min(flight.vy, 0); }

  checkRing(flight, prevS);
  checkTowers(flight);
  checkBirds(flight);
  checkGround(flight);
}

function checkRing(flight, prevS) {
  const ring = flight.rings[flight.nextRing];
  if (!ring) return;
  if (prevS < ring.s && flight.s >= ring.s) {
    const dx = flight.x - ring.x;
    const dy = flight.y - ring.y;
    if (dx * dx + dy * dy <= ring.r * ring.r) {
      ring.done = true;
      flight.nextRing += 1;
      flight.events.push('chime');
      if (flight.nextRing >= flight.rings.length) {
        say(flight, 'All 8 rings! Brake gently and land on the lit runway.', 4);
      } else {
        say(flight, `Ring ${flight.nextRing} of 8. The lanterns hum approval.`);
      }
    } else {
      // A missed hoop is not a dead end: its lanterns catch the
      // wind and drift ahead, costing you time instead of the run.
      ring.s = flight.s + 520;
      flight.events.push('miss');
      say(flight, 'Missed it. The ring drifts ahead on the wind.', 3);
    }
  }
}

function checkTowers(flight) {
  for (const tower of TOWERS) {
    if (Math.abs(flight.s - tower.s) < 5
      && Math.abs(flight.x - tower.x) < 6
      && flight.y < tower.h) {
      flight.x += flight.x < tower.x ? -9 : 9;
      hurt(flight, 24, 'Stone tower! The paper wing tears, then holds.');
    }
  }
}

function checkBirds(flight) {
  for (const flock of FLOCKS) {
    const c = flockCentre(flock, flight.time);
    if (Math.abs(flight.s - c.s) < 7
      && Math.abs(flight.x - c.x) < 9
      && Math.abs(flight.y - c.y) < 8) {
      flight.vy -= 5;
      hurt(flight, 12, 'Bird strike! Feathers everywhere, mail intact.');
    }
  }
}

function checkGround(flight) {
  if (flight.y > 1.6) return;
  const ringsDone = flight.nextRing >= flight.rings.length;
  if (ringsDone && onRunway(flight.x, flight.s)) {
    if (flight.speed > 60) {
      flight.y = 9;
      flight.vy = 7;
      hurt(flight, 18, 'Too fast for the short strip! Go around, brake earlier.');
      return;
    }
    flight.landingQuality = flight.vy > -4 && flight.speed < 38 ? 'Feather-soft'
      : flight.vy > -9 ? 'Firm but fair' : 'A thump the village felt';
    if (flight.landingQuality.startsWith('A thump')) flight.hull = Math.max(5, flight.hull - 15);
    flight.y = 1.2;
    endFlight(flight, true,
      `Down on the village strip, ${flight.landingQuality.toLowerCase()}. `
      + 'Every letter arrives before the lanterns are lit for the night.');
    return;
  }
  if (ringsDone && flight.s > ROUTE.runway.from - 60 && flight.s < ROUTE.runway.to + 160) {
    endFlight(flight, false, 'So close: the wheels found grass beside the runway, and the paper frame folded.');
    return;
  }
  endFlight(flight, false, ringsDone
    ? 'The valley floor is no runway. The mail will be late tonight.'
    : 'Down in the valley with rings still glowing ahead. The route ends here.');
}

// The autopilot is a real in-game aid (key P), not a cheat code:
// it banks and climbs toward the next ring, then flies a braked
// approach to the runway. It cannot dodge towers for you.
export function autopilotInput(flight) {
  const ring = flight.rings[flight.nextRing];
  // After the last ring, fly a glide slope to a touchdown point a
  // little past the threshold instead of diving at the strip.
  const glideY = clamp((ROUTE.runway.from + 170 - flight.s) * 0.075, 3, 30);
  const target = ring
    ? { x: ring.x, y: ring.y }
    : { x: 0, y: glideY };
  const bank = clamp((target.x - flight.x) / 26 - flight.wind / 30, -1, 1);
  // Gentler pitch on approach so the descent stays landing-soft.
  const climb = clamp((target.y - flight.y) / (ring ? 16 : 30), -1, 1);
  const brake = !ring && flight.s > ROUTE.runway.from - 520;
  return { bank, climb, boost: false, brake };
}

export function clamp(value, lo, hi) {
  return Math.max(lo, Math.min(hi, value));
}
