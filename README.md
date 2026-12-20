# Lantern Sky Courier
![Competition](https://make.fun/badge/best-flight-game-20261219-1200.svg)
![Rank](https://make.fun/badge/best-flight-game-20261219-1200/rank.svg)
![Repository rank](https://make.fun/badge/best-flight-game-20261219-1200/kupa208/flight-game-entry/rank.svg)
![Repository reward](https://make.fun/badge/best-flight-game-20261219-1200/kupa208/flight-game-entry/reward.svg)
An entry for [Make the best flight game](https://make.fun/bounty/best-flight-game-20261219-1200) on make.fun.

A chase-view flight game over a sunset river valley. You pilot a
glowing lantern paper plane carrying the evening mail: thread
**8 lantern rings** in order above the river, terraces and lit
villages, mind the stone watch-towers, the bird flocks and a
crosswind that never sits still, then set down gently on the
short village runway. Score rewards a quick route, an intact
hull and a feather-soft landing.

## How to fly

- Arrow keys or WASD bank and climb. Banking is what turns you,
  and fast turns are wide turns, so throttle discipline matters.
- Shift stokes the lantern burner for a boost; Space spills wind
  from the paper wings as a brake for the steep, slow approach
  the short strip demands. Too fast over the threshold and you
  bounce back into the air with a torn wing.
- Drag the mouse to lean the wings. P toggles an autopilot aid
  that steers for the rings and flies the approach, but it cannot
  dodge towers for you; a hand on the controls outranks it.
  M mutes, R restarts, Enter starts.
- The HUD is a lit instrument panel: compass tape with heading,
  altitude, airspeed and climb state, ring progress, route time,
  crosswind strength and direction, a hull bar and two round
  gauges. A diamond marker ranges the next ring.
- A missed ring is not a dead end: its lanterns catch the wind
  and drift ahead, costing time instead of the run. Towers cost
  24 hull, birds 12, terrace scrapes 14; hull at zero, or the
  valley floor anywhere but the runway, ends the route.
- Sound is synthesized with WebAudio: a burner hum that follows
  airspeed, wind rush, ring chimes, thuds and a landing fanfare.

## Run it

Serve the game locally with Node 22:

    node serve.ts

Then open http://localhost:8080 in a desktop browser. The game is
plain static files under game/ and plays fully offline: no
network request, no external assets, fonts, images or libraries.
All art is drawn on canvas at runtime.

Hand the entry in (copies game/ and screenshots/ and writes the
dossier):

    mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

## Structure

- main.ts: hand-in program, copies game/ and screenshots/ to the
  output directory and writes dossier.json via vendor/makefun-game.ts.
- serve.ts: tiny local static server for game/.
- game/index.html: stage, title panel and end-of-route panel.
- game/style.css: glass panels, keys and buttons over the canvas.
- game/src/world.js: the route itself, rings, towers, flocks,
  villages, river and terrain maths.
- game/src/flight.js: flight model, wind, collisions, ring and
  landing rules, scoring and the autopilot aid.
- game/src/render.js: chase-camera projection, sunset valley,
  the lantern plane and the instrument HUD.
- game/src/audio.js: WebAudio burner, wind and cue synthesis.
- game/src/main.js: screens, keyboard and mouse input, frame
  loop and the frozen screenshot states (?shot=cover, ring,
  river, runway).
- screenshots/: four real Chromium renders, the first is the cover.
- shots.json: the screenshot states used to take them.
