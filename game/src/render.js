// Canvas renderer for Lantern Sky Courier: a chase camera behind
// the lantern plane, looking down a sunset river valley. The world
// is projected by hand (no engine, no images): terraced ground
// strips, a winding river, villages with lit windows, stone
// towers, glowing rings and a lit runway, then the plane large in
// frame and a brass-and-glass instrument HUD over it all.

import { FLOCKS, ROUTE, TOWERS, VILLAGES, flockCentre, groundHeight, riverCentre, scatter } from './world.js';

export const VIEW = { w: 1280, h: 720 };

const sparks = [];

function projector(flight) {
  const camS = flight.s - 30;
  const camX = flight.x * 0.55;
  const camY = flight.y + 11;
  const horizon = 348 + flight.pitch * 95;
  return {
    camS,
    horizon,
    point(x, y, s) {
      const dz = s - camS;
      if (dz < 4) return null;
      const scale = 640 / dz;
      return {
        x: VIEW.w / 2 + (x - camX) * scale,
        y: horizon + (camY - y) * scale,
        scale,
        dz,
      };
    },
  };
}

export function drawScene(ctx, flight, dt) {
  const proj = projector(flight);
  const shakeX = flight.shake > 0 ? (Math.random() - 0.5) * 14 * flight.shake : 0;
  const shakeY = flight.shake > 0 ? (Math.random() - 0.5) * 10 * flight.shake : 0;

  drawSky(ctx, flight, proj);
  ctx.save();
  ctx.translate(VIEW.w / 2 + shakeX, 440 + shakeY);
  ctx.rotate(-flight.roll * 0.28);
  ctx.translate(-VIEW.w / 2, -440);
  drawTerrain(ctx, flight, proj);
  drawObjects(ctx, flight, proj);
  drawRings(ctx, flight, proj);
  drawBirds(ctx, flight, proj);
  ctx.restore();

  drawTrail(ctx, flight, dt);
  drawPlane(ctx, flight);
  drawHud(ctx, flight, proj);
  if (flight.hull <= 30 && flight.mode === 'flying') drawDangerVignette(ctx, flight);
}

// ---- sky and distance -------------------------------------------------

function drawSky(ctx, flight, proj) {
  const sky = ctx.createLinearGradient(0, 0, 0, proj.horizon + 160);
  sky.addColorStop(0, '#2c1a4d');
  sky.addColorStop(0.38, '#6d2a5e');
  sky.addColorStop(0.68, '#c94f4e');
  sky.addColorStop(0.92, '#f59a4e');
  sky.addColorStop(1, '#ffc46b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  // The sun sits low at the end of the valley, drifting against
  // the plane's lateral position for parallax.
  const sunX = VIEW.w / 2 - flight.x * 2.4;
  const sunY = proj.horizon - 46;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 260);
  glow.addColorStop(0, 'rgba(255,230,170,0.95)');
  glow.addColorStop(0.25, 'rgba(255,180,90,0.55)');
  glow.addColorStop(1, 'rgba(255,140,70,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 280, sunY - 280, 560, 560);
  ctx.fillStyle = '#ffe9b0';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 42, 0, Math.PI * 2);
  ctx.fill();

  // Early stars up top, banded sunset clouds below them.
  ctx.fillStyle = 'rgba(255,240,210,0.75)';
  for (let i = 0; i < 70; i += 1) {
    const sx = scatter(i * 7 + 3) * VIEW.w;
    const sy = scatter(i * 13 + 5) * 150;
    ctx.globalAlpha = 0.25 + scatter(i * 3) * 0.6;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 9; i += 1) {
    const drift = (flight.s * (0.02 + i * 0.006) + i * 340) % (VIEW.w + 420);
    const cx = VIEW.w + 210 - drift;
    const cy = 52 + i * 34 + Math.sin(i * 2.4) * 12;
    drawCloud(ctx, cx, cy, 90 + (i % 3) * 46, i);
  }

  // Two ridge silhouettes closing the valley in the distance.
  drawRidge(ctx, flight, proj, 0.16, '#4a2350', 118, 11);
  drawRidge(ctx, flight, proj, 0.3, '#5d2a4a', 78, 23);
}

function drawCloud(ctx, x, y, w, seed) {
  ctx.fillStyle = seed % 2 ? 'rgba(122,52,92,0.55)' : 'rgba(196,84,84,0.5)';
  for (let i = 0; i < 5; i += 1) {
    const bx = x + (i - 2) * w * 0.34;
    const by = y + Math.sin(seed + i * 1.7) * 7;
    ctx.beginPath();
    ctx.ellipse(bx, by, w * 0.34, w * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,190,120,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + w * 0.07, w * 0.72, w * 0.055, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawRidge(ctx, flight, proj, parallax, colour, height, seed) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(-40, proj.horizon + 4);
  for (let x = -40; x <= VIEW.w + 40; x += 46) {
    const worldX = x + flight.x * 6 * parallax + flight.s * parallax;
    const peak = Math.abs(Math.sin(worldX * 0.011 + seed)) * height
      + Math.sin(worldX * 0.037 + seed * 2) * 16;
    const dip = Math.exp(-Math.pow((x - VIEW.w / 2) / 300, 2)) * height * 0.82;
    ctx.lineTo(x, proj.horizon + 4 - Math.max(6, peak - dip));
  }
  ctx.lineTo(VIEW.w + 40, proj.horizon + 4);
  ctx.closePath();
  ctx.fill();
}

// ---- terrain ----------------------------------------------------------

function groundColour(x, s, strip, col) {
  const river = riverCentre(s);
  if (Math.abs(x - river) < 11) return strip % 2 ? '#46688c' : '#52769c';
  const runway = ROUTE.runway;
  if (s >= runway.from - 30 && s <= runway.to + 30 && Math.abs(x) <= runway.halfWidth + 3) {
    return Math.abs(x) <= runway.halfWidth ? '#3d3648' : '#6b5a4a';
  }
  const ax = Math.abs(x);
  if (ax > 150) return '#5d3a56';
  if (ax > 76) {
    const band = Math.floor(groundHeight(x, s) / 9);
    if (band % 3 === 0) return '#6d7040';
    return band % 2 ? '#86663e' : '#9a7a44';
  }
  for (const village of VILLAGES) {
    if (s >= village.from && s <= village.to && Math.sign(x - river) === village.side
      && Math.abs(x - river) < 58) return '#8a6742';
  }
  const field = (strip + col) % 3;
  if (field === 0) return '#66784a';
  if (field === 1) return '#7f7f4a';
  return '#9a8448';
}

function drawTerrain(ctx, flight, proj) {
  const stripLen = 40;
  const first = Math.floor(proj.camS / stripLen) * stripLen;
  const cols = [];
  for (let x = -270; x <= 270; x += 18) cols.push(x);
  for (let s = first + stripLen * 27; s >= first; s -= stripLen) {
    const strip = Math.round(s / stripLen);
    for (let c = 0; c < cols.length - 1; c += 1) {
      const x0 = cols[c];
      const x1 = cols[c + 1];
      const midX = (x0 + x1) / 2;
      const midS = s + stripLen / 2;
      const a = proj.point(x0, groundHeight(x0, s + stripLen), s + stripLen);
      const b = proj.point(x1, groundHeight(x1, s + stripLen), s + stripLen);
      const d = proj.point(x1, groundHeight(x1, s), s);
      const e = proj.point(x0, groundHeight(x0, s), s);
      if (!a || !b || !d || !e) continue;
      ctx.fillStyle = groundColour(midX, midS, strip, c);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(d.x, d.y);
      ctx.lineTo(e.x, e.y);
      ctx.closePath();
      ctx.fill();
      // Sunset haze eats the far strips.
      const haze = Math.min(0.72, Math.max(0, (s - proj.camS - 260) / 1150));
      if (haze > 0.02) {
        ctx.fillStyle = `rgba(244,150,90,${haze.toFixed(3)})`;
        ctx.fill();
      }
      // A bright thread down the river so the water reads as water.
      if (Math.abs(midX - riverCentre(midS)) < 6 && strip % 2 === 0) {
        ctx.fillStyle = 'rgba(255,196,120,0.5)';
        ctx.beginPath();
        ctx.moveTo((a.x + b.x) / 2 - 2, a.y);
        ctx.lineTo((a.x + b.x) / 2 + 2, a.y);
        ctx.lineTo((e.x + d.x) / 2 + 5, e.y);
        ctx.lineTo((e.x + d.x) / 2 - 5, e.y);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
}

// ---- valley objects ---------------------------------------------------

function drawObjects(ctx, flight, proj) {
  const items = [];
  for (const tower of TOWERS) items.push({ s: tower.s, draw: () => drawTower(ctx, proj, tower) });
  for (let s = Math.floor(proj.camS / 46) * 46; s < proj.camS + 980; s += 46) {
    const seed = Math.round(s / 46);
    for (let t = 0; t < 2; t += 1) {
      const side = scatter(seed * 3 + t * 17 + 1) > 0.5 ? 1 : -1;
      const tx = riverCentre(s + t * 21) + side * (19 + scatter(seed * 5 + t * 9) * 54);
      if (Math.abs(tx) > 14 || s < ROUTE.runway.from - 80) {
        const ts = s + t * 21;
        items.push({ s: ts, draw: () => drawTree(ctx, proj, tx, ts, seed * 2 + t) });
      }
    }
    for (const village of VILLAGES) {
      if (s >= village.from && s <= village.to) {
        const hx = riverCentre(s) + village.side * (26 + scatter(seed * 7) * 28);
        items.push({ s: s + 12, draw: () => drawHouse(ctx, proj, hx, s + 12, seed) });
        if (seed % 2 === 0) {
          const hx2 = riverCentre(s + 24) + village.side * (38 + scatter(seed * 11) * 24);
          items.push({ s: s + 24, draw: () => drawHouse(ctx, proj, hx2, s + 24, seed + 40) });
        }
      }
    }
  }
  items.sort((p, q) => q.s - p.s);
  for (const item of items) item.draw();
  drawRunwayLights(ctx, flight, proj);
}

function drawTree(ctx, proj, x, s, seed) {
  const base = proj.point(x, groundHeight(x, s), s);
  if (!base || base.dz > 980) return;
  const h = (9 + scatter(seed * 11) * 7) * base.scale;
  if (h < 3) return;
  ctx.strokeStyle = '#3a2430';
  ctx.lineWidth = Math.max(1, base.scale * 0.7);
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.lineTo(base.x, base.y - h * 0.42);
  ctx.stroke();
  ctx.fillStyle = seed % 3 ? '#2f4a34' : '#42582e';
  ctx.beginPath();
  ctx.arc(base.x, base.y - h * 0.68, h * 0.34, 0, Math.PI * 2);
  ctx.arc(base.x - h * 0.24, base.y - h * 0.5, h * 0.24, 0, Math.PI * 2);
  ctx.arc(base.x + h * 0.24, base.y - h * 0.52, h * 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,170,90,0.35)';
  ctx.beginPath();
  ctx.arc(base.x + h * 0.12, base.y - h * 0.8, h * 0.16, 0, Math.PI * 2);
  ctx.fill();
}

function drawHouse(ctx, proj, x, s, seed) {
  const base = proj.point(x, 0, s);
  if (!base || base.dz > 920) return;
  const w = 11 * base.scale;
  const h = 7.5 * base.scale;
  if (w < 4) return;
  ctx.fillStyle = seed % 2 ? '#6e4638' : '#7d5340';
  ctx.fillRect(base.x - w / 2, base.y - h, w, h);
  ctx.fillStyle = '#40263a';
  ctx.beginPath();
  ctx.moveTo(base.x - w * 0.62, base.y - h);
  ctx.lineTo(base.x, base.y - h * 1.62);
  ctx.lineTo(base.x + w * 0.62, base.y - h);
  ctx.closePath();
  ctx.fill();
  // Lit windows: the village is expecting its mail.
  ctx.fillStyle = '#ffd27a';
  const win = Math.max(1.4, base.scale * 1.15);
  ctx.fillRect(base.x - w * 0.3, base.y - h * 0.66, win, win * 1.3);
  ctx.fillRect(base.x + w * 0.14, base.y - h * 0.66, win, win * 1.3);
  ctx.fillRect(base.x - win / 2, base.y - h * 0.34, win, h * 0.34);
  // A paper lantern by the door.
  ctx.fillStyle = 'rgba(255,170,80,0.9)';
  ctx.beginPath();
  ctx.arc(base.x + w * 0.42, base.y - h * 0.52, Math.max(1.2, base.scale * 0.8), 0, Math.PI * 2);
  ctx.fill();
}

function drawTower(ctx, proj, tower) {
  const base = proj.point(tower.x, 0, tower.s);
  const top = proj.point(tower.x, tower.h, tower.s);
  if (!base || !top || base.dz > 1050) return;
  const halfBase = 7.5 * base.scale;
  const halfTop = 5.2 * top.scale;
  ctx.fillStyle = '#57455c';
  ctx.beginPath();
  ctx.moveTo(base.x - halfBase, base.y);
  ctx.lineTo(top.x - halfTop, top.y);
  ctx.lineTo(top.x + halfTop, top.y);
  ctx.lineTo(base.x + halfBase, base.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,170,100,0.28)';
  ctx.beginPath();
  ctx.moveTo(top.x, top.y);
  ctx.lineTo(top.x + halfTop, top.y);
  ctx.lineTo(base.x + halfBase, base.y);
  ctx.lineTo(base.x, base.y);
  ctx.closePath();
  ctx.fill();
  // Battlements and a warning banner.
  ctx.fillStyle = '#46364e';
  const merlon = halfTop * 0.42;
  for (let i = -1; i <= 1; i += 1) {
    ctx.fillRect(top.x + i * merlon * 1.5 - merlon / 2, top.y - merlon * 0.9, merlon, merlon * 0.9);
  }
  ctx.fillStyle = '#c94f4e';
  ctx.beginPath();
  ctx.moveTo(top.x, top.y - merlon * 0.9);
  ctx.lineTo(top.x + halfTop * 1.5, top.y - merlon * 0.55);
  ctx.lineTo(top.x, top.y - merlon * 0.15);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd27a';
  const win = Math.max(1.5, base.scale * 1.3);
  ctx.fillRect(top.x - win / 2, top.y + (base.y - top.y) * 0.3, win, win * 2.2);
}

function drawRunwayLights(ctx, flight, proj) {
  const runway = ROUTE.runway;
  if (flight.s < runway.from - 1150) return;
  for (let s = runway.from; s <= runway.to; s += 45) {
    for (const side of [-1, 1]) {
      const p = proj.point(side * (runway.halfWidth + 2), 0.6, s);
      if (!p) continue;
      const r = Math.max(1.4, p.scale * 0.55);
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4);
      glow.addColorStop(0, 'rgba(255,220,150,0.95)');
      glow.addColorStop(1, 'rgba(255,180,80,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Threshold bars and centre dashes.
  ctx.fillStyle = 'rgba(255,240,210,0.85)';
  for (let s = runway.from + 24; s < runway.to; s += 60) {
    const a = proj.point(-1.1, 0, s);
    const b = proj.point(1.1, 0, s + 26);
    if (a && b) ctx.fillRect(Math.min(a.x, b.x), b.y, Math.abs(b.x - a.x), Math.max(1, a.y - b.y));
  }
  const th = proj.point(0, 0, runway.from + 6);
  if (th) {
    ctx.fillStyle = '#ffe9c4';
    const w = runway.halfWidth * th.scale;
    ctx.fillRect(th.x - w, th.y - Math.max(2, th.scale * 0.8), w * 2, Math.max(2, th.scale * 0.8));
  }
}

// ---- rings and birds --------------------------------------------------

function drawRings(ctx, flight, proj) {
  const ordered = flight.rings
    .map((ring, i) => ({ ring, i }))
    .sort((a, b) => b.ring.s - a.ring.s);
  for (const { ring, i } of ordered) {
    const c = proj.point(ring.x, ring.y, ring.s);
    if (!c || c.dz > 1250) continue;
    const radius = ring.r * c.scale;
    const isNext = i === flight.nextRing;
    const colour = ring.done ? 'rgba(140,230,170,0.5)'
      : isNext ? '#ffd27a' : 'rgba(120,220,220,0.75)';
    ctx.save();
    ctx.shadowColor = isNext ? 'rgba(255,180,80,0.95)' : 'rgba(90,200,210,0.6)';
    ctx.shadowBlur = isNext ? 26 : 12;
    ctx.strokeStyle = colour;
    ctx.lineWidth = Math.max(2.5, c.scale * (isNext ? 1.5 : 1.1));
    ctx.beginPath();
    ctx.arc(c.x, c.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    // Paper lanterns strung around the hoop.
    const lanterns = 14;
    for (let k = 0; k < lanterns; k += 1) {
      const a = (k / lanterns) * Math.PI * 2 + flight.time * (isNext ? 0.5 : 0.15);
      const lx = c.x + Math.cos(a) * radius;
      const ly = c.y + Math.sin(a) * radius;
      const lr = Math.max(1.6, c.scale * 1.05);
      ctx.fillStyle = ring.done ? 'rgba(160,240,190,0.8)' : (k % 2 ? '#ffb96e' : '#ff8a5e');
      ctx.beginPath();
      ctx.ellipse(lx, ly, lr, lr * 1.25, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (isNext && radius > 26) {
      ctx.fillStyle = 'rgba(255,240,210,0.95)';
      ctx.font = `700 ${Math.min(30, radius * 0.42)}px Verdana, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), c.x, c.y - radius - 12);
    }
  }
}

function drawBirds(ctx, flight, proj) {
  ctx.strokeStyle = 'rgba(30,18,40,0.9)';
  ctx.lineCap = 'round';
  for (const flock of FLOCKS) {
    const centre = flockCentre(flock, flight.time);
    for (let i = 0; i < flock.count; i += 1) {
      const bx = centre.x + (i - (flock.count - 1) / 2) * 5.5;
      const by = centre.y + Math.abs(i - (flock.count - 1) / 2) * 1.6;
      const p = proj.point(bx, by, centre.s + i * 2);
      if (!p || p.dz > 900) continue;
      const wing = Math.max(3, p.scale * 2.6);
      const flap = Math.sin(flight.time * 9 + i * 1.3) * wing * 0.55;
      ctx.lineWidth = Math.max(1.4, p.scale * 0.5);
      ctx.beginPath();
      ctx.moveTo(p.x - wing, p.y - flap);
      ctx.quadraticCurveTo(p.x - wing * 0.4, p.y + wing * 0.2, p.x, p.y);
      ctx.quadraticCurveTo(p.x + wing * 0.4, p.y + wing * 0.2, p.x + wing, p.y - flap);
      ctx.stroke();
    }
  }
}

// ---- the plane --------------------------------------------------------

function drawTrail(ctx, flight, dt) {
  if (flight.mode === 'flying' && dt > 0) {
    sparks.push({
      x: VIEW.w / 2 + (Math.random() - 0.5) * 26,
      y: 512 + Math.random() * 8,
      vx: -flight.vx * 1.6 + (Math.random() - 0.5) * 22,
      vy: 62 + Math.random() * 40,
      life: 0.75,
      size: 2 + Math.random() * 3.4,
    });
  }
  for (let i = sparks.length - 1; i >= 0; i -= 1) {
    const sp = sparks[i];
    sp.life -= dt;
    if (sp.life <= 0) { sparks.splice(i, 1); continue; }
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    ctx.fillStyle = `rgba(255,${170 + Math.round(sp.life * 60)},90,${(sp.life * 0.75).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, sp.size * sp.life + 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  if (sparks.length > 130) sparks.splice(0, sparks.length - 130);
}

function drawPlane(ctx, flight) {
  const cx = VIEW.w / 2 + flight.vx * 0.9;
  const cy = 478 - flight.vy * 1.7;
  // Ground shadow, shrinking as the plane climbs.
  const shadowScale = Math.max(0.25, 1 - flight.y / 150);
  ctx.fillStyle = `rgba(30,16,40,${(0.34 * shadowScale).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(cx + flight.wind * 4, Math.min(VIEW.h - 26, cy + 120 + flight.y * 0.9),
    150 * shadowScale, 20 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(flight.roll * 0.78);
  const squash = 1 - Math.abs(flight.pitch) * 0.16;
  ctx.scale(1, squash);
  if (flight.invulnerable > 0 && Math.floor(flight.time * 14) % 2 === 0) ctx.globalAlpha = 0.55;

  // Paper wings, cream with red trim, swept and slightly dihedral.
  for (const side of [-1, 1]) {
    const wing = ctx.createLinearGradient(0, 0, side * 215, 0);
    wing.addColorStop(0, '#fff1d6');
    wing.addColorStop(0.75, '#f6d9a8');
    wing.addColorStop(1, '#e8b07e');
    ctx.fillStyle = wing;
    ctx.beginPath();
    ctx.moveTo(side * 16, -16);
    ctx.quadraticCurveTo(side * 130, -46, side * 222, -30);
    ctx.quadraticCurveTo(side * 232, -6, side * 206, 6);
    ctx.quadraticCurveTo(side * 110, 26, side * 20, 30);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#b8433a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(side * 222, -30);
    ctx.quadraticCurveTo(side * 232, -6, side * 206, 6);
    ctx.stroke();
    // Wing ribs and a round courier seal.
    ctx.strokeStyle = 'rgba(160,100,60,0.45)';
    ctx.lineWidth = 2;
    for (let rib = 1; rib <= 3; rib += 1) {
      ctx.beginPath();
      ctx.moveTo(side * (24 + rib * 8), -8 + rib * 6);
      ctx.quadraticCurveTo(side * (70 + rib * 42), -30 + rib * 4, side * (96 + rib * 40), -16 + rib * 7);
      ctx.stroke();
    }
    ctx.fillStyle = '#c94f4e';
    ctx.beginPath();
    ctx.arc(side * 150, -12, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9c4';
    ctx.font = '700 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('M', side * 150, -6);
    // Wingtip lantern.
    const tipGlow = ctx.createRadialGradient(side * 218, -16, 1, side * 218, -16, 30);
    tipGlow.addColorStop(0, 'rgba(255,214,140,0.95)');
    tipGlow.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = tipGlow;
    ctx.beginPath();
    ctx.arc(side * 218, -16, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = side < 0 ? '#ff7a5e' : '#8ae6b0';
    ctx.beginPath();
    ctx.ellipse(side * 218, -16, 7, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tail feathers behind the lantern body.
  ctx.fillStyle = '#f2cf9e';
  ctx.beginPath();
  ctx.moveTo(-14, 44);
  ctx.lineTo(-72, 84);
  ctx.lineTo(-20, 88);
  ctx.lineTo(0, 62);
  ctx.lineTo(20, 88);
  ctx.lineTo(72, 84);
  ctx.lineTo(14, 44);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c94f4e';
  ctx.beginPath();
  ctx.moveTo(-7, 40);
  ctx.lineTo(0, -6);
  ctx.lineTo(9, 40);
  ctx.lineTo(0, 54);
  ctx.closePath();
  ctx.fill();

  // The glowing lantern fuselage.
  const bodyGlow = ctx.createRadialGradient(0, 6, 6, 0, 6, 105);
  bodyGlow.addColorStop(0, 'rgba(255,220,150,0.85)');
  bodyGlow.addColorStop(0.55, 'rgba(255,170,80,0.4)');
  bodyGlow.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = bodyGlow;
  ctx.beginPath();
  ctx.arc(0, 6, 105, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createLinearGradient(-44, 0, 44, 0);
  body.addColorStop(0, '#e8873e');
  body.addColorStop(0.5, '#ffd98f');
  body.addColorStop(1, '#e8873e');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 8, 44, 58, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,70,30,0.65)';
  ctx.lineWidth = 2.5;
  for (let rib = -2; rib <= 2; rib += 1) {
    ctx.beginPath();
    ctx.ellipse(0, 8, Math.abs(rib) * 16 + 6, 58, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const bandY of [-34, 8, 48]) {
    ctx.beginPath();
    ctx.ellipse(0, bandY, 44 - Math.abs(bandY - 8) * 0.42, 9, 0, 0, Math.PI);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a4a26';
  ctx.fillRect(-16, -56, 32, 9);
  ctx.fillRect(-13, 60, 26, 8);

  // Pilot: helmet, goggles strap and a scarf streaming in the wind.
  const flutter = Math.sin(flight.time * 11) * 6 - flight.wind * 1.6;
  ctx.strokeStyle = '#c94f4e';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(6, -34);
  ctx.quadraticCurveTo(30 + flutter, -26, 52 + flutter * 1.7, -10 + Math.sin(flight.time * 13) * 6);
  ctx.stroke();
  ctx.strokeStyle = '#e8873e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(6, -31);
  ctx.quadraticCurveTo(30 + flutter, -23, 50 + flutter * 1.7, -8 + Math.sin(flight.time * 13) * 6);
  ctx.stroke();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath();
  ctx.arc(0, -38, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6e4638';
  ctx.beginPath();
  ctx.arc(0, -43, 16.5, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();
  ctx.fillRect(-17, -45, 34, 6);
  // Brass goggles pushed up on the helmet.
  ctx.strokeStyle = '#8a5a26';
  ctx.lineWidth = 2.4;
  ctx.fillStyle = '#3a4a66';
  for (const gx of [-7, 7]) {
    ctx.beginPath();
    ctx.arc(gx, -47, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Mail satchel slung under the lantern.
  ctx.fillStyle = '#7d5340';
  ctx.beginPath();
  ctx.roundRect(-26, 34, 52, 34, 8);
  ctx.fill();
  ctx.fillStyle = '#96684c';
  ctx.beginPath();
  ctx.roundRect(-26, 34, 52, 15, 7);
  ctx.fill();
  ctx.fillStyle = '#fff6e0';
  ctx.save();
  ctx.translate(0, 42);
  ctx.rotate(-0.06);
  ctx.fillRect(-15, -4, 30, 19);
  ctx.strokeStyle = '#c94f4e';
  ctx.lineWidth = 2;
  ctx.strokeRect(-15, -4, 30, 19);
  ctx.beginPath();
  ctx.moveTo(-15, -4);
  ctx.lineTo(0, 6);
  ctx.lineTo(15, -4);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

// ---- instruments ------------------------------------------------------

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(26,14,38,0.72)';
  ctx.strokeStyle = 'rgba(255,190,110,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
}

function readout(ctx, label, value, x, y, align = 'left') {
  ctx.textAlign = align;
  ctx.fillStyle = '#ffb96e';
  ctx.font = '700 11px Verdana, sans-serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = '#ffeecf';
  ctx.font = '700 25px Verdana, sans-serif';
  ctx.fillText(value, x, y + 27);
}

function drawHud(ctx, flight, proj) {
  // Compass tape across the top.
  const compass = ((90 + flight.heading) % 360 + 360) % 360;
  panel(ctx, VIEW.w / 2 - 190, 14, 380, 46);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(VIEW.w / 2 - 182, 18, 364, 38, 9);
  ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const heading = ((Math.round(compass / 15) * 15 + d) % 360 + 360) % 360;
    const x = VIEW.w / 2 + (d - (compass % 15)) * 3.1;
    const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
    ctx.fillStyle = names[heading] ? '#ffd27a' : 'rgba(255,230,190,0.75)';
    ctx.font = names[heading] ? '700 15px Verdana, sans-serif' : '11px Verdana, sans-serif';
    ctx.fillText(names[heading] || String(heading).padStart(3, '0'), x, 42);
    ctx.fillRect(x - 1, 48, 2, 7);
  }
  ctx.restore();
  ctx.fillStyle = '#ff8a5e';
  ctx.beginPath();
  ctx.moveTo(VIEW.w / 2 - 7, 16);
  ctx.lineTo(VIEW.w / 2 + 7, 16);
  ctx.lineTo(VIEW.w / 2, 27);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffeecf';
  ctx.font = '700 12px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`HDG ${String(Math.round(compass)).padStart(3, '0')}°`, VIEW.w / 2, 76);

  // Left stack: altitude, speed, climb. Hidden behind the title
  // panel, where the compass, rings panel and gauges still show.
  if (flight.mode !== 'title') {
    panel(ctx, 18, 86, 168, 158);
    readout(ctx, 'ALTITUDE', `${Math.round(flight.y)} m`, 36, 112);
    readout(ctx, 'AIRSPEED', `${Math.round(flight.speed * 3.6)} km/h`, 36, 162);
    const vsi = flight.vy > 1.5 ? '▲ climbing' : flight.vy < -1.5 ? '▼ sinking' : '— level';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#bfe8d8';
    ctx.font = '700 13px Verdana, sans-serif';
    ctx.fillText(vsi, 36, 228);
  }

  // Right stack: rings, time, wind.
  panel(ctx, VIEW.w - 186, 86, 168, 158);
  readout(ctx, 'RINGS', `${flight.nextRing} / 8`, VIEW.w - 168, 112);
  for (let i = 0; i < 8; i += 1) {
    ctx.fillStyle = i < flight.nextRing ? '#8ae6b0'
      : i === flight.nextRing ? '#ffd27a' : 'rgba(255,230,190,0.35)';
    ctx.beginPath();
    ctx.arc(VIEW.w - 158 + i * 19, 158, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const mins = Math.floor(flight.time / 60);
  const secs = Math.floor(flight.time % 60);
  readout(ctx, 'TIME', `${mins}:${String(secs).padStart(2, '0')}`, VIEW.w - 168, 182);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb96e';
  ctx.font = '700 11px Verdana, sans-serif';
  ctx.fillText('CROSSWIND', VIEW.w - 168, 232);
  ctx.fillStyle = '#bfe8f0';
  ctx.font = '700 15px Verdana, sans-serif';
  const arrow = flight.wind > 1 ? '→' : flight.wind < -1 ? '←' : '·';
  ctx.fillText(`${arrow} ${Math.abs(flight.wind).toFixed(1)} m/s`, VIEW.w - 92, 232);

  if (flight.autopilot && flight.mode === 'flying') {
    panel(ctx, VIEW.w / 2 - 86, 86, 172, 32);
    ctx.fillStyle = '#8ae6b0';
    ctx.font = '700 13px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('AUTOPILOT ON · P', VIEW.w / 2, 107);
  }

  // Hull bar, bottom left, above the speed gauge.
  if (flight.mode !== 'title') {
  panel(ctx, 18, VIEW.h - 118, 210, 44);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb96e';
  ctx.font = '700 11px Verdana, sans-serif';
  ctx.fillText('HULL', 34, VIEW.h - 94);
  ctx.fillStyle = 'rgba(255,230,190,0.22)';
  ctx.beginPath();
  ctx.roundRect(78, VIEW.h - 105, 132, 13, 6);
  ctx.fill();
  ctx.fillStyle = flight.hull > 45 ? '#8ae6b0' : flight.hull > 22 ? '#ffd27a' : '#ff7a5e';
  ctx.beginPath();
  ctx.roundRect(78, VIEW.h - 105, 132 * flight.hull / 100, 13, 6);
  ctx.fill();
  }

  drawGauge(ctx, 76, VIEW.h - 34, 30, flight.speed / 75, 'SPD');
  drawGauge(ctx, VIEW.w - 76, VIEW.h - 34, 30, flight.y / ROUTE.ceiling, 'ALT');

  // Next-ring marker with range, clamped to the frame.
  const ring = flight.rings[flight.nextRing];
  if (flight.mode === 'flying' && ring) {
    const p = proj.point(ring.x, ring.y, ring.s);
    if (p) {
      const mx = Math.max(52, Math.min(VIEW.w - 52, p.x));
      const my = Math.max(120, Math.min(VIEW.h - 120, p.y));
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = '#ffd27a';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-9, -9, 18, 18);
      ctx.restore();
      ctx.fillStyle = 'rgba(255,240,210,0.95)';
      ctx.font = '700 12px Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.max(0, Math.round(ring.s - flight.s))} m`, mx, my + 30);
    }
  } else if (flight.mode === 'flying' && !ring) {
    ctx.fillStyle = 'rgba(255,240,210,0.95)';
    ctx.font = '700 14px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`RUNWAY ${Math.max(0, Math.round(ROUTE.runway.from - flight.s))} m · brake with Space`, VIEW.w / 2, 96);
  }

  if (flight.message && flight.time < flight.messageUntil && flight.mode === 'flying') {
    ctx.font = 'italic 700 21px Georgia, serif';
    const w = ctx.measureText(flight.message).width + 44;
    panel(ctx, VIEW.w / 2 - w / 2, VIEW.h - 86, w, 42);
    ctx.fillStyle = '#ffeecf';
    ctx.textAlign = 'center';
    ctx.fillText(flight.message, VIEW.w / 2, VIEW.h - 58);
  }
}

function drawGauge(ctx, cx, cy, r, fraction, label) {
  ctx.fillStyle = 'rgba(26,14,38,0.8)';
  ctx.strokeStyle = 'rgba(255,190,110,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i <= 8; i += 1) {
    const a = Math.PI * 0.75 + (i / 8) * Math.PI * 1.5;
    ctx.strokeStyle = i > 6 ? '#ff8a5e' : 'rgba(255,230,190,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 7), cy + Math.sin(a) * (r - 7));
    ctx.lineTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2));
    ctx.stroke();
  }
  const needle = Math.PI * 0.75 + Math.max(0, Math.min(1, fraction)) * Math.PI * 1.5;
  ctx.strokeStyle = '#ffd27a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needle) * (r - 8), cy + Math.sin(needle) * (r - 8));
  ctx.stroke();
  ctx.fillStyle = '#ffeecf';
  ctx.beginPath();
  ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '700 9px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, cy + r - 5);
}

function drawDangerVignette(ctx, flight) {
  const pulse = 0.16 + Math.sin(flight.time * 6) * 0.07;
  const grad = ctx.createRadialGradient(
    VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.42, VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.85);
  grad.addColorStop(0, 'rgba(200,40,30,0)');
  grad.addColorStop(1, `rgba(200,40,30,${pulse.toFixed(3)})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}
