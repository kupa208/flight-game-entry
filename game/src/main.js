// Lantern Sky Courier: screens, input and the frame loop.
//
// Keyboard banks and climbs (arrows or WASD), Shift boosts, Space
// is the wind brake, and dragging the mouse leans the wings the
// same way. P toggles the autopilot aid, M mutes, Enter starts or
// restarts. The ?shot= states freeze four composed moments of the
// real game for the entry screenshots; they change nothing about
// how the game plays.

import { CourierAudio } from './audio.js';
import { autopilotInput, clamp, newFlight, stepFlight } from './flight.js';
import { drawScene } from './render.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const titlePanel = document.getElementById('panel-title');
const endPanel = document.getElementById('panel-end');
const statusLine = document.getElementById('status');
const audio = new CourierAudio();

let flight = newFlight();
let frozen = false; // screenshot states hold one composed moment
let endShown = false;

const keys = new Set();
const drag = { active: false, startX: 0, startY: 0, bank: 0, climb: 0 };

function announce(text) {
  statusLine.textContent = text;
}

function startFlight() {
  audio.wake();
  audio.cue('click');
  flight = newFlight();
  flight.mode = 'flying';
  endShown = false;
  titlePanel.classList.add('hidden');
  endPanel.classList.add('hidden');
  announce('Airborne. Fly through ring 1 of 8, then land on the village runway.');
}

function showEnd() {
  const landed = flight.mode === 'landed';
  document.getElementById('end-kicker').textContent = landed ? 'Route complete' : 'Route lost';
  document.getElementById('end-title').textContent = landed ? 'Delivered!' : 'Down in the valley';
  document.getElementById('end-text').textContent = flight.endReason || '';
  const mins = Math.floor(flight.time / 60);
  const secs = Math.floor(flight.time % 60);
  const rows = [
    ['Score', String(flight.score)],
    ['Rings', `${flight.nextRing} / 8`],
    ['Time', `${mins}:${String(secs).padStart(2, '0')}`],
    ['Hull left', `${flight.hull}%`],
    ['Bumps', String(flight.hits)],
  ];
  if (landed) rows.push(['Landing', flight.landingQuality]);
  document.getElementById('end-stats').innerHTML = rows
    .map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  endPanel.classList.remove('hidden');
  announce(landed ? `Delivered. Score ${flight.score}.` : 'Crashed. Press Fly again to retry the route.');
}

function readInput() {
  let bank = 0;
  let climb = 0;
  if (keys.has('arrowleft') || keys.has('a')) bank -= 1;
  if (keys.has('arrowright') || keys.has('d')) bank += 1;
  if (keys.has('arrowup') || keys.has('w')) climb += 1;
  if (keys.has('arrowdown') || keys.has('s')) climb -= 1;
  bank = clamp(bank + drag.bank, -1, 1);
  climb = clamp(climb + drag.climb, -1, 1);
  const manual = { bank, climb, boost: keys.has('shift'), brake: keys.has(' ') };
  if (flight.autopilot && flight.mode === 'flying') {
    const auto = autopilotInput(flight);
    // A hand on the controls always outranks the autopilot.
    if (Math.abs(bank) > 0.05) auto.bank = bank;
    if (Math.abs(climb) > 0.05) auto.climb = climb;
    if (manual.boost) { auto.boost = true; auto.brake = false; }
    return auto;
  }
  return manual;
}

let last = performance.now();
let titleClock = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (!frozen) {
    if (flight.mode === 'title') {
      // A gentle scenic drift behind the title panel.
      titleClock += dt;
      flight.s = 140 + (titleClock * 16) % 260;
      flight.y = 45 + Math.sin(titleClock * 0.5) * 4;
      flight.x = Math.sin(titleClock * 0.22) * 12;
      flight.roll = Math.sin(titleClock * 0.4) * 0.22;
      flight.time = titleClock;
    } else if (flight.mode === 'flying') {
      stepFlight(flight, readInput(), dt);
      for (const cue of flight.events.splice(0)) audio.cue(cue);
      if (flight.mode !== 'flying' && !endShown) {
        endShown = true;
        showEnd();
      }
    }
  }
  audio.followFlight(flight.speed, flight.wind, flight.mode === 'flying' && !frozen);
  drawScene(ctx, flight, frozen ? 0 : dt);
  if (frozen) window.__shotReady = true;
}
requestAnimationFrame(frame);

// ---- input ------------------------------------------------------------

document.getElementById('btn-start').addEventListener('click', startFlight);
document.getElementById('btn-again').addEventListener('click', startFlight);

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(key)) event.preventDefault();
  if (key === 'enter' && flight.mode !== 'flying') { startFlight(); return; }
  if (key === 'm') { audio.wake(); announce(audio.toggleMute() ? 'Sound off.' : 'Sound on.'); return; }
  if (key === 'p' && flight.mode === 'flying') {
    flight.autopilot = !flight.autopilot;
    announce(flight.autopilot ? 'Autopilot on. It steers for the rings; towers are still yours to dodge.' : 'Autopilot off.');
    return;
  }
  if (key === 'r' && flight.mode !== 'title') { startFlight(); return; }
  keys.add(key);
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener('blur', () => { keys.clear(); drag.bank = 0; drag.climb = 0; drag.active = false; });

canvas.addEventListener('pointerdown', (event) => {
  audio.wake();
  drag.active = true;
  drag.startX = event.clientX;
  drag.startY = event.clientY;
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', (event) => {
  if (!drag.active) return;
  drag.bank = clamp((event.clientX - drag.startX) / 110, -1, 1);
  drag.climb = clamp((drag.startY - event.clientY) / 110, -1, 1);
});
function endDrag() {
  drag.active = false;
  drag.bank = 0;
  drag.climb = 0;
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

// ---- composed screenshot states ---------------------------------------
// Each state is the real game mid-flight, frozen: title over the
// valley, a ring approach with full HUD, a low river-and-village
// run, and the runway approach with all rings done.

function poseShot(name) {
  frozen = true;
  flight = newFlight();
  if (name === 'cover') {
    flight.mode = 'title';
    Object.assign(flight, { s: 292, x: -7, y: 45, roll: 0.2, time: 9, speed: 43, heading: 4, wind: 2.4 });
  } else if (name === 'ring') {
    flight.mode = 'flying';
    flight.rings[0].done = true;
    flight.nextRing = 1;
    Object.assign(flight, {
      s: 688, x: 15, y: 56, roll: 0.34, vy: 6, vx: 12, time: 31, speed: 47,
      heading: 13, wind: -3.8, hull: 88, message: 'Ring 1 of 8. The lanterns hum approval.', messageUntil: 999,
    });
    titlePanel.classList.add('hidden');
  } else if (name === 'river') {
    flight.mode = 'flying';
    for (let i = 0; i < 5; i += 1) flight.rings[i].done = true;
    flight.nextRing = 5;
    Object.assign(flight, {
      s: 2272, x: -17, y: 23, roll: -0.3, vy: 2, vx: -10, time: 74, speed: 44,
      heading: -11, wind: 4.6, hull: 76,
    });
    titlePanel.classList.add('hidden');
  } else if (name === 'runway') {
    flight.mode = 'flying';
    for (const ring of flight.rings) ring.done = true;
    flight.nextRing = 8;
    Object.assign(flight, {
      s: 3418, x: 5, y: 21, roll: 0.1, vy: -5, vx: 3, time: 118, speed: 33,
      heading: 3, wind: 1.8, hull: 82,
    });
    titlePanel.classList.add('hidden');
  }
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) poseShot(shot);

// A small handle for play-testing in the browser console.
window.__courier = {
  get flight() { return flight; },
  start: startFlight,
};
