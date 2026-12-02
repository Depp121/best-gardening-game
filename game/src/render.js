// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. The garden, its beds at every growth stage, the gardener with the watering can,
// the season calendar, the seed and harvest inventory and the shop are all drawn here.
// All art is code-drawn shapes.
import { BEDS, CROPS, CROP_ORDER, FIELD, FONT, PALETTE, SEASONS, SEASON_DAYS } from './config.js';
import { clockText, daylightAt, isMature, isNight, sellPrice, stageOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 680, top: 150, line: 32, bottom: 76 };
const SHOP = { x: 390, y: 120, w: 500, h: 420, rowH: 76, top: 108 };
const STALL = { x: 780, y: 500, w: 190, h: 96 };

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

function mix(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  const r = Math.round(ca[0] + (cb[0] - ca[0]) * t);
  const g = Math.round(ca[1] + (cb[1] - ca[1]) * t);
  const bl = Math.round(ca[2] + (cb[2] - ca[2]) * t);
  const h = (v) => v.toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(bl)}`;
}

function rgba(hex, alpha) {
  const c = hexRgb(hex);
  return `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
}

/** Which shop row (crop key) a field point lands on, 'close' for the close button, else null. */
export function shopHit(x, y) {
  if (x < SHOP.x || x > SHOP.x + SHOP.w || y < SHOP.y || y > SHOP.y + SHOP.h) return null;
  if (x > SHOP.x + SHOP.w - 44 && y > SHOP.y + 8 && y < SHOP.y + 44) return 'close';
  for (let i = 0; i < CROP_ORDER.length; i++) {
    const ry = SHOP.y + SHOP.top + i * SHOP.rowH;
    if (y >= ry && y < ry + SHOP.rowH - 8) return CROP_ORDER[i];
  }
  return null;
}

export function stallHit(x, y) {
  return x >= STALL.x && x <= STALL.x + STALL.w && y >= STALL.y && y <= STALL.y + STALL.h;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight ?? ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ?? ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  function rect(x, y, w, h, color) {
    context.fillStyle = color;
    context.fillRect(x, y, w, h);
  }

  function roundRect(x, y, w, h, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.roundRect(x, y, w, h, r);
    context.fill();
  }

  function ellipse(x, y, rx, ry, color) {
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  /** One crop's icon, drawn at (x, y) at the given size: used by the HUD, shop and beds. */
  function drawCropIcon(type, x, y, s) {
    if (type === 'lettuce') {
      circle(x - 5 * s, y, 6 * s, '#7bc043');
      circle(x + 5 * s, y, 6 * s, '#7bc043');
      circle(x, y - 4 * s, 7 * s, '#9ed867');
      circle(x, y + 1 * s, 4 * s, '#c8ec9a');
    } else if (type === 'carrot') {
      context.strokeStyle = '#5da83c';
      context.lineWidth = 2.5 * s;
      context.beginPath();
      context.moveTo(x, y + 2 * s);
      context.lineTo(x - 4 * s, y - 8 * s);
      context.moveTo(x, y + 2 * s);
      context.lineTo(x, y - 10 * s);
      context.moveTo(x, y + 2 * s);
      context.lineTo(x + 4 * s, y - 8 * s);
      context.stroke();
      context.fillStyle = '#e8802e';
      context.beginPath();
      context.moveTo(x - 5 * s, y + 2 * s);
      context.lineTo(x + 5 * s, y + 2 * s);
      context.lineTo(x, y + 12 * s);
      context.closePath();
      context.fill();
    } else if (type === 'tomato') {
      circle(x - 6 * s, y + 4 * s, 5 * s, '#e8483a');
      circle(x + 6 * s, y + 4 * s, 5 * s, '#e8483a');
      circle(x, y - 2 * s, 5 * s, '#f06050');
      circle(x - 6 * s, y + 2 * s, 1.5 * s, '#ff9a8a');
    } else {
      ellipse(x, y + 3 * s, 9 * s, 7 * s, '#e8802e');
      context.strokeStyle = '#c86a1e';
      context.lineWidth = 1.5 * s;
      context.beginPath();
      context.moveTo(x, y - 3 * s);
      context.quadraticCurveTo(x - 3 * s, y + 3 * s, x, y + 10 * s);
      context.moveTo(x, y - 3 * s);
      context.quadraticCurveTo(x + 3 * s, y + 3 * s, x, y + 10 * s);
      context.stroke();
      context.strokeStyle = '#4a8f35';
      context.lineWidth = 2 * s;
      context.beginPath();
      context.moveTo(x, y - 4 * s);
      context.quadraticCurveTo(x + 2 * s, y - 9 * s, x + 6 * s, y - 10 * s);
      context.stroke();
    }
  }

  function drawSky(state) {
    const season = SEASONS[state.season];
    const daylight = daylightAt(state.time);
    const sky = mix('#1a2440', season.sky, daylight);
    const grad = context.createLinearGradient(0, 0, 0, 150);
    grad.addColorStop(0, sky);
    grad.addColorStop(1, mix('#1a2440', '#e8f0f8', daylight));
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, 150);
    // Sun by day, moon by night, arcing across the sky strip.
    const t = state.time;
    const sx = 380 + t * 520;
    const sy = 118 - Math.sin(t * Math.PI) * 78;
    if (!isNight(t)) {
      circle(sx, sy, 26, '#ffd94a');
      circle(sx, sy, 20, '#ffe98a');
    } else {
      circle(sx, sy, 20, '#e8ecf8');
      circle(sx - 7, sy - 4, 16, '#c8d0e8');
      circle(sx + 8, sy + 6, 5, '#e8ecf8');
    }
    for (const c of state.clouds) {
      context.fillStyle = `rgba(255,255,255,${(0.35 + 0.45 * daylight).toFixed(2)})`;
      context.beginPath();
      context.ellipse(c.x, c.y, 42 * c.s, 14 * c.s, 0, 0, Math.PI * 2);
      context.ellipse(c.x + 26 * c.s, c.y + 4, 30 * c.s, 11 * c.s, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawGround(state) {
    const season = SEASONS[state.season];
    const daylight = daylightAt(state.time);
    context.fillStyle = mix('#1d2f22', season.grass, daylight);
    context.fillRect(0, 150, FIELD.width, FIELD.height - 150);
    // Dirt paths: one across the garden, one down to the beds.
    roundRect(60, 552, 1160, 44, 18, mix('#3a2f22', PALETTE.path, daylight));
    roundRect(330, 486, 60, 160, 18, mix('#3a2f22', PALETTE.path, daylight));
    // Grass tufts and flowers.
    for (const tuft of state.tufts) {
      context.strokeStyle = mix('#1d2f22', '#3c7a35', daylight);
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(tuft.x, tuft.y);
      context.lineTo(tuft.x - 3, tuft.y - 9 * tuft.s);
      context.moveTo(tuft.x + 3, tuft.y);
      context.lineTo(tuft.x + 4, tuft.y - 10 * tuft.s);
      context.moveTo(tuft.x, tuft.y);
      context.lineTo(tuft.x, tuft.y - 11 * tuft.s);
      context.stroke();
    }
    for (const f of state.flowers) circle(f.x, f.y, 3, f.c);
    // Fence around the beds.
    context.strokeStyle = PALETTE.fence;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(54, 168);
    context.lineTo(662, 168);
    context.moveTo(54, 482);
    context.lineTo(662, 482);
    context.moveTo(54, 168);
    context.lineTo(54, 482);
    context.moveTo(662, 168);
    context.lineTo(662, 482);
    context.stroke();
    for (let x = 54; x <= 662; x += 76) {
      rect(x - 3, 160, 6, 20, '#8a6a42');
      rect(x - 3, 474, 6, 20, '#8a6a42');
    }
    for (let y = 168; y <= 482; y += 78) {
      rect(46, y - 3, 20, 6, '#8a6a42');
      rect(654, y - 3, 20, 6, '#8a6a42');
    }
  }

  function drawPond(state) {
    const daylight = daylightAt(state.time);
    ellipse(1150, 560, 82, 58, mix('#1d3a55', PALETTE.pondDeep, daylight));
    ellipse(1150, 556, 70, 48, mix('#2a5a88', PALETTE.pond, daylight));
    circle(1120, 552, 10, '#4a8f35');
    circle(1178, 570, 9, '#4a8f35');
    circle(1120, 552, 3, '#e86a8a');
    // A frog on a lily pad.
    circle(1178, 570, 4, '#7bc043');
    circle(1176, 567, 1.5, '#222');
    circle(1180, 567, 1.5, '#222');
  }

  function drawStall(state) {
    // Market stall: striped awning, counter, crates of produce. Click it to open the shop.
    const x = STALL.x;
    const y = STALL.y;
    rect(x + 8, y + 40, 8, 56, '#6b4a2b');
    rect(x + STALL.w - 16, y + 40, 8, 56, '#6b4a2b');
    for (let i = 0; i < 5; i++) {
      context.fillStyle = i % 2 === 0 ? '#e8483a' : '#f2f5f0';
      context.beginPath();
      context.moveTo(x + i * 38, y);
      context.lineTo(x + i * 38 + 38, y);
      context.lineTo(x + i * 38 + 30, y + 30);
      context.lineTo(x + i * 38 + 8, y + 30);
      context.closePath();
      context.fill();
    }
    rect(x, y + 30, STALL.w, 10, '#8a6a42');
    rect(x + 6, y + 40, STALL.w - 12, 50, '#a0825a');
    context.strokeStyle = '#6b4a2b';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(x + 6, y + 58);
    context.lineTo(x + STALL.w - 6, y + 58);
    context.stroke();
    drawCropIcon('tomato', x + 40, y + 74, 0.9);
    drawCropIcon('carrot', x + 95, y + 74, 0.9);
    drawCropIcon('pumpkin', x + 150, y + 74, 0.9);
    text('PASAR', x + STALL.w / 2, y - 8, 15, PALETTE.text, 'center', 'bold ');
  }

  function drawTree(t, state) {
    const daylight = daylightAt(state.time);
    context.fillStyle = 'rgba(0,0,0,0.18)';
    context.beginPath();
    context.ellipse(t.x, t.y + 6, 26 * t.s, 8 * t.s, 0, 0, Math.PI * 2);
    context.fill();
    rect(t.x - 6 * t.s, t.y - 30 * t.s, 12 * t.s, 36 * t.s, '#6b4a2b');
    const leaf = mix('#1d4a22', '#3f8f3a', daylight);
    circle(t.x, t.y - 52 * t.s, 24 * t.s, leaf);
    circle(t.x - 18 * t.s, t.y - 36 * t.s, 16 * t.s, '#4da34d');
    circle(t.x + 18 * t.s, t.y - 36 * t.s, 16 * t.s, '#4da34d');
  }

  function drawCrop(bed, elapsed) {
    const stage = stageOf(bed);
    if (stage < 0) return;
    const x = bed.x;
    const y = bed.y + 8;
    const type = bed.crop.type;
    const crop = CROPS[type];
    if (stage === 0) {
      context.strokeStyle = crop.leaf;
      context.lineWidth = 2.5;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x - 4, y - 8);
      context.moveTo(x, y);
      context.lineTo(x + 4, y - 8);
      context.stroke();
      return;
    }
    if (type === 'lettuce') {
      const r = stage === 1 ? 8 : stage === 2 ? 13 : 18;
      circle(x - r * 0.6, y - 2, r * 0.55, crop.leaf);
      circle(x + r * 0.6, y - 2, r * 0.55, crop.leaf);
      circle(x, y - r * 0.5, r * 0.7, '#9ed867');
      if (stage === 3) circle(x, y - 2, r * 0.35, '#c8ec9a');
    } else if (type === 'carrot') {
      const h = stage === 1 ? 12 : stage === 2 ? 20 : 26;
      context.strokeStyle = crop.leaf;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x - 6, y - h);
      context.moveTo(x, y);
      context.lineTo(x, y - h - 4);
      context.moveTo(x, y);
      context.lineTo(x + 6, y - h);
      context.stroke();
      if (stage === 3) {
        context.fillStyle = '#e8802e';
        context.beginPath();
        context.moveTo(x - 9, y - 2);
        context.lineTo(x + 9, y - 2);
        context.lineTo(x, y + 10);
        context.closePath();
        context.fill();
      }
    } else if (type === 'tomato') {
      const h = stage === 1 ? 14 : stage === 2 ? 24 : 30;
      context.strokeStyle = crop.dark;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x, y - h);
      context.stroke();
      circle(x - 7, y - h * 0.6, 7, crop.leaf);
      circle(x + 7, y - h * 0.6, 7, crop.leaf);
      circle(x, y - h * 0.85, 6, crop.leaf);
      if (stage === 2) {
        circle(x - 8, y - h - 2, 3, '#f2e06a');
        circle(x + 8, y - h - 2, 3, '#f2e06a');
      }
      if (stage === 3) {
        circle(x - 9, y - h * 0.4, 6, '#e8483a');
        circle(x + 9, y - h * 0.4, 6, '#e8483a');
        circle(x, y - h * 0.2, 6, '#f06050');
      }
    } else {
      // Pumpkin: spreading leaves, then a yellow flower, then the fruit.
      const r = stage === 1 ? 10 : stage === 2 ? 16 : 20;
      circle(x - r * 0.7, y - 3, r * 0.6, crop.leaf);
      circle(x + r * 0.7, y - 3, r * 0.6, crop.leaf);
      circle(x, y - r * 0.4, r * 0.65, '#5da83c');
      if (stage === 2) circle(x + r * 0.5, y - r - 4, 4, '#f2e06a');
      if (stage === 3) {
        ellipse(x, y - 2, 17, 13, '#e8802e');
        context.strokeStyle = '#c86a1e';
        context.lineWidth = 1.5;
        context.beginPath();
        context.moveTo(x, y - 14);
        context.quadraticCurveTo(x - 4, y - 2, x, y + 10);
        context.moveTo(x, y - 14);
        context.quadraticCurveTo(x + 4, y - 2, x, y + 10);
        context.stroke();
      }
    }
    // A mature crop sparkles so it is easy to spot.
    if (stage === 3 && bed.sparkle > 0) {
      const tw = 0.5 + 0.5 * Math.sin(elapsed * 8);
      context.fillStyle = `rgba(255,240,150,${(tw * 0.9).toFixed(2)})`;
      text('✦', x + 16, y - 22, 16, `rgba(255,240,150,${(tw * 0.9).toFixed(2)})`, 'center');
    }
  }

  function drawBed(bed, state) {
    const x = bed.x - BEDS.plotW / 2;
    const y = bed.y - BEDS.plotH / 2;
    const soil = bed.moisture === 2 ? PALETTE.soilWet : bed.moisture === 1 ? PALETTE.soilMid : PALETTE.soilDry;
    roundRect(x, y, BEDS.plotW, BEDS.plotH, 10, soil);
    context.strokeStyle = PALETTE.soilEdge;
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(x, y, BEDS.plotW, BEDS.plotH, 10);
    context.stroke();
    // Furrows.
    context.strokeStyle = 'rgba(0,0,0,0.18)';
    context.lineWidth = 2;
    for (let i = 1; i <= 2; i++) {
      const fy = y + (BEDS.plotH / 3) * i;
      context.beginPath();
      context.moveTo(x + 8, fy);
      context.lineTo(x + BEDS.plotW - 8, fy);
      context.stroke();
    }
    if (bed.moisture > 0) {
      circle(x + BEDS.plotW - 12, y + 12, 4, '#7ac8f0');
      circle(x + BEDS.plotW - 22, y + 12, 3, '#7ac8f0');
    }
    drawCrop(bed, state.elapsed);
  }

  function drawPlayer(p, state) {
    const x = p.x;
    const y = p.y;
    const bob = p.moving ? Math.sin(state.elapsed * 12) * 2 : Math.sin(state.elapsed * 2) * 1;
    const fx = Math.cos(p.facing);
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.25)';
    context.beginPath();
    context.ellipse(x, y + 16, 18, 6, 0, 0, Math.PI * 2);
    context.fill();
    // Watering arc while the can is tipped.
    if (p.watering > 0) {
      context.strokeStyle = 'rgba(122,200,240,0.8)';
      context.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        const dx = fx * (18 + i * 7);
        const dy = 6 + i * i * 1.2;
        circle(x + dx, y + dy, 2, 'rgba(122,200,240,0.8)');
      }
    }
    // Legs, body (shirt + apron), arms.
    context.strokeStyle = '#3a2f22';
    context.lineWidth = 5;
    const step = p.moving ? Math.sin(state.elapsed * 12) * 4 : 0;
    context.beginPath();
    context.moveTo(x - 6, y + 6);
    context.lineTo(x - 6 + step, y + 16);
    context.moveTo(x + 6, y + 6);
    context.lineTo(x + 6 - step, y + 16);
    context.stroke();
    circle(x, y + 2 + bob * 0.3, 14, PALETTE.playerShirt);
    rect(x - 10, y + 2 + bob * 0.3, 20, 12, PALETTE.playerApron);
    // The watering can, held in the hand toward where the gardener faces.
    const cx = x + fx * 16;
    const cy = y + 2 + bob * 0.3;
    const tilt = p.watering > 0 ? -0.5 : 0;
    context.save();
    context.translate(cx, cy);
    context.rotate(tilt);
    rect(-9, -5, 18, 11, PALETTE.can);
    context.fillStyle = PALETTE.canDark;
    context.beginPath();
    context.moveTo(9, -4);
    context.lineTo(20, -10);
    context.lineTo(20, -6);
    context.lineTo(9, 0);
    context.closePath();
    context.fill();
    context.strokeStyle = PALETTE.canDark;
    context.lineWidth = 2.5;
    context.beginPath();
    context.arc(-9, 0, 6, Math.PI / 2, Math.PI * 1.5);
    context.stroke();
    context.restore();
    // Head and straw hat.
    circle(x, y - 16 + bob, 11, PALETTE.playerSkin);
    context.fillStyle = PALETTE.playerHat;
    context.beginPath();
    context.ellipse(x, y - 21 + bob, 15, 5, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(x, y - 21 + bob, 8, Math.PI, 0);
    context.fill();
    context.strokeStyle = '#c8a83a';
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(x - 8, y - 21 + bob);
    context.lineTo(x + 8, y - 21 + bob);
    context.stroke();
    circle(x + fx * 4 - 4, y - 16 + bob, 1.8, '#222');
    circle(x + fx * 4 + 4, y - 16 + bob, 1.8, '#222');
  }

  function drawButterflies(state) {
    for (const b of state.butterflies) {
      const flap = Math.sin(b.flap) * 0.5 + 0.5;
      context.fillStyle = b.c;
      context.beginPath();
      context.ellipse(b.x - 4, b.y, 5, 3 + flap * 3, -0.5, 0, Math.PI * 2);
      context.ellipse(b.x + 4, b.y, 5, 3 + flap * 3, 0.5, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawNight(state) {
    const daylight = daylightAt(state.time);
    if (daylight >= 0.97) return;
    const alpha = (1 - daylight) * 0.55;
    context.fillStyle = `rgba(5,8,24,${alpha.toFixed(2)})`;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Fireflies drift over the garden at night.
    for (let i = 0; i < 14; i++) {
      const fx = 120 + ((i * 173 + state.elapsed * 12) % 1040);
      const fy = 200 + ((i * 97 + Math.sin(state.elapsed * 0.7 + i) * 40 + 720) % 420);
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(state.elapsed * 2 + i * 1.7));
      context.fillStyle = `rgba(220,255,120,${(tw * 0.9).toFixed(2)})`;
      circle(fx, fy, 2.5, `rgba(220,255,120,${(tw * 0.9).toFixed(2)})`);
    }
  }

  function nearestBed(state) {
    const p = state.player;
    let best = null;
    let bestD = 96 * 96;
    for (const bed of state.beds) {
      const dx = bed.x - p.x;
      const dy = bed.y - p.y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = bed;
      }
    }
    return best;
  }

  function drawHud(state, muted) {
    // Top-left: day, season, clock, coins, score.
    const season = SEASONS[state.season];
    roundRect(12, 10, 340, 128, 12, 'rgba(10,16,10,0.55)');
    text(`HARI ${state.day}`, 28, 44, 30, PALETTE.text, 'left', 'bold ');
    text(`${season.name} · hari ${state.seasonDay}/${SEASON_DAYS}`, 28, 70, 16, PALETTE.muted, 'left');
    text(isNight(state.time) ? '☾' : '☀', 28, 104, 20, isNight(state.time) ? '#cfd6ff' : PALETTE.gold, 'left');
    text(clockText(state.time), 56, 104, 20, PALETTE.text, 'left', 'bold ');
    const progX = 150;
    roundRect(progX, 92, 120, 8, 4, 'rgba(255,255,255,0.25)');
    roundRect(progX, 92, 120 * state.time, 8, 4, isNight(state.time) ? '#7a86c8' : PALETTE.gold);
    circle(290, 40, 11, PALETTE.gold);
    text('K', 290, 44, 13, '#5a3a1e', 'center', 'bold ');
    text(String(state.coins), 328, 46, 24, PALETTE.gold, 'right', 'bold ');
    text(`SKOR ${state.score}`, 328, 70, 15, PALETTE.muted, 'right');
    text(muted ? 'SUARA MATI (M)' : 'SUARA NYALA (M)', 328, 96, 12, PALETTE.muted, 'right');
    text(`Dipanen ${state.harvested} · Ditanam ${state.planted}`, 328, 118, 12, PALETTE.muted, 'right');

    drawCalendar(state);

    // Message toast.
    if (state.message) {
      const w = Math.min(760, 24 + state.message.length * 9);
      const cx = FIELD.width / 2;
      roundRect(cx - w / 2, 148, w, 34, 10, 'rgba(0,0,0,0.6)');
      text(state.message, cx, 171, 17, PALETTE.gold, 'center');
    }

    // The bed the gardener stands next to, with what E / a click will do there.
    const bed = nearestBed(state);
    if (bed !== null) {
      const x = bed.x - BEDS.plotW / 2;
      const y = bed.y - BEDS.plotH / 2;
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 3;
      context.beginPath();
      context.roundRect(x - 3, y - 3, BEDS.plotW + 6, BEDS.plotH + 6, 12);
      context.stroke();
      const hint = bed.crop === null
        ? `Tanam ${CROPS[state.selectedSeed].name} (E)`
        : isMature(bed)
          ? `Panen ${CROPS[bed.crop.type].name}! (E)`
          : bed.moisture >= 2
            ? 'Sudah disiram'
            : `Siram (E) · ${CROPS[bed.crop.type].name} ${'●'.repeat(stageOf(bed))}${'○'.repeat(3 - stageOf(bed))}`;
      const hw = 20 + hint.length * 8.5;
      roundRect(bed.x - hw / 2, y - 34, hw, 26, 8, 'rgba(0,0,0,0.65)');
      text(hint, bed.x, y - 15, 15, PALETTE.text, 'center', 'bold ');
    }

    drawInventoryBar(state);
  }

  function drawCalendar(state) {
    const x = 800;
    const y = 10;
    const w = 468;
    const h = 128;
    roundRect(x, y, w, h, 12, 'rgba(10,16,10,0.55)');
    text('KALENDER MUSIM', x + 16, y + 24, 14, PALETTE.gold, 'left', 'bold ');
    const bonus = SEASONS[state.season].bonus;
    text(`Bonus ${SEASONS[state.season].name}: ${CROPS[bonus].name} +50%`, x + w - 16, y + 24, 13, PALETTE.muted, 'right');
    const colW = (w - 32) / 4;
    for (let s = 0; s < 4; s++) {
      const cx = x + 16 + s * colW;
      const current = s === state.season;
      if (current) roundRect(cx - 4, y + 32, colW - 8, 88, 10, 'rgba(242,201,76,0.18)');
      context.strokeStyle = current ? PALETTE.gold : 'rgba(255,255,255,0.2)';
      context.lineWidth = current ? 2 : 1;
      context.beginPath();
      context.roundRect(cx - 4, y + 32, colW - 8, 88, 10);
      context.stroke();
      text(SEASONS[s].name.replace('Musim ', ''), cx + (colW - 8) / 2, y + 52, 14, current ? PALETTE.text : PALETTE.muted, 'center', 'bold ');
      // Six day dots: filled for days past, gold for today, outline for days to come.
      for (let d = 0; d < 6; d++) {
        const dx = cx + 14 + (d % 3) * 34;
        const dy = y + 68 + Math.floor(d / 3) * 20;
        const isToday = current && d === state.seasonDay - 1;
        const isPast = s < state.season || (current && d < state.seasonDay - 1);
        if (isToday) circle(dx, dy, 7, PALETTE.gold);
        else if (isPast) circle(dx, dy, 6, '#7bc043');
        else {
          context.strokeStyle = 'rgba(255,255,255,0.45)';
          context.lineWidth = 1.5;
          context.beginPath();
          context.arc(dx, dy, 5.5, 0, Math.PI * 2);
          context.stroke();
        }
      }
      if (SEASONS[s].bonus) {
        drawCropIcon(SEASONS[s].bonus, cx + (colW - 8) / 2, y + 108, 0.8);
      }
    }
  }

  function drawInventoryBar(state) {
    const y = 648;
    roundRect(0, y, FIELD.width, 72, 0, 'rgba(10,16,10,0.72)');
    // Seeds.
    text('BENIH', 16, y + 22, 13, PALETTE.gold, 'left', 'bold ');
    text('[1-4] pilih · Q ganti', 16, y + 44, 11, PALETTE.muted, 'left');
    for (let i = 0; i < CROP_ORDER.length; i++) {
      const type = CROP_ORDER[i];
      const sx = 150 + i * 104;
      const selected = state.selectedSeed === type;
      roundRect(sx, y + 10, 96, 52, 10, selected ? 'rgba(242,201,76,0.25)' : 'rgba(255,255,255,0.08)');
      context.strokeStyle = selected ? PALETTE.gold : 'rgba(255,255,255,0.2)';
      context.lineWidth = selected ? 2 : 1;
      context.beginPath();
      context.roundRect(sx, y + 10, 96, 52, 10);
      context.stroke();
      drawCropIcon(type, sx + 22, y + 36, 1.1);
      text(CROPS[type].name, sx + 40, y + 30, 13, PALETTE.text, 'left', 'bold ');
      text(`x${state.seeds[type]}`, sx + 40, y + 48, 13, state.seeds[type] > 0 ? PALETTE.text : PALETTE.danger, 'left');
      text(String(i + 1), sx + 88, y + 26, 12, PALETTE.muted, 'right');
    }
    // Harvest.
    text('PANEN', 580, y + 22, 13, PALETTE.gold, 'left', 'bold ');
    text('[J] jual semua', 580, y + 44, 11, PALETTE.muted, 'left');
    for (let i = 0; i < CROP_ORDER.length; i++) {
      const type = CROP_ORDER[i];
      const sx = 700 + i * 96;
      roundRect(sx, y + 10, 88, 52, 10, 'rgba(255,255,255,0.08)');
      drawCropIcon(type, sx + 20, y + 36, 1.1);
      text(`x${state.harvest[type]}`, sx + 38, y + 32, 15, PALETTE.text, 'left', 'bold ');
      text(`${sellPrice(type, state.season)} koin`, sx + 38, y + 50, 11, SEASONS[state.season].bonus === type ? PALETTE.gold : PALETTE.muted, 'left');
    }
    // Coins and hints.
    circle(1120, y + 26, 12, PALETTE.gold);
    text('K', 1120, y + 30, 14, '#5a3a1e', 'center', 'bold ');
    text(`${state.coins} koin`, 1138, y + 31, 18, PALETTE.gold, 'left', 'bold ');
    text('B toko · T tidur · P jeda', 1120, y + 54, 12, PALETTE.muted, 'left');
  }

  function drawShop(state) {
    context.fillStyle = 'rgba(6,10,8,0.6)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    roundRect(SHOP.x, SHOP.y, SHOP.w, SHOP.h, 16, rgba(PALETTE.panel, 0.97));
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(SHOP.x, SHOP.y, SHOP.w, SHOP.h, 16);
    context.stroke();
    text('TOKO BENIH', SHOP.x + 24, SHOP.y + 44, 28, PALETTE.text, 'left', 'bold ');
    text('✕', SHOP.x + SHOP.w - 24, SHOP.y + 44, 22, PALETTE.muted, 'right');
    text(`Koinmu: ${state.coins}`, SHOP.x + 24, SHOP.y + 72, 16, PALETTE.gold, 'left');
    text('Klik benih atau tekan 1-4 untuk membeli', SHOP.x + 24, SHOP.y + 94, 14, PALETTE.muted, 'left');
    for (let i = 0; i < CROP_ORDER.length; i++) {
      const type = CROP_ORDER[i];
      const crop = CROPS[type];
      const ry = SHOP.y + SHOP.top + i * SHOP.rowH;
      const bonus = SEASONS[state.season].bonus === type;
      roundRect(SHOP.x + 16, ry, SHOP.w - 32, SHOP.rowH - 12, 10, 'rgba(255,255,255,0.06)');
      drawCropIcon(type, SHOP.x + 48, ry + 32, 1.6);
      text(crop.name, SHOP.x + 84, ry + 28, 20, PALETTE.text, 'left', 'bold ');
      text(`Panen ${crop.need} hari · jual ${sellPrice(type, state.season)} koin`, SHOP.x + 84, ry + 50, 13, bonus ? PALETTE.gold : PALETTE.muted, 'left');
      text(`Punya x${state.seeds[type]}${bonus ? ' · BONUS +50%' : ''}`, SHOP.x + SHOP.w - 110, ry + 28, 14, bonus ? PALETTE.gold : PALETTE.muted, 'right');
      text(`${crop.seedCost} koin  [${i + 1}]`, SHOP.x + SHOP.w - 110, ry + 50, 15, state.coins >= crop.seedCost ? PALETTE.gold : PALETTE.danger, 'right', 'bold ');
    }
    text('Labu paling mahal tapi paling untung — dan panen paling lama.', SHOP.x + SHOP.w / 2, SHOP.y + SHOP.h - 18, 13, PALETTE.muted, 'center');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    roundRect(x, y, PANEL.width, height, 16, rgba(PALETTE.panel, 0.94));
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(x, y, PANEL.width, height, 16);
    context.stroke();
    text(title, FIELD.width / 2, y + 76, 46, PALETTE.text, 'center', 'bold ');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 22, PALETTE.gold, 'center');
  }

  const TITLE_LINES = [
    'Tanam benih, siram dengan embermu, panen saat matang, jual di pasar.',
    'Selada panen 1 hari, Wortel 2 hari, Tomat 3 hari, Labu 4 hari.',
    'Tanah yang disiram tetap basah sampai besok — tanaman tumbuh tiap pagi.',
    'Tiap musim memberi bonus +50% untuk satu tanaman. Lihat kalender di atas.',
    'WASD / panah jalan · Klik / E tanam, siram, panen · 1-4 pilih benih',
    'B toko benih · J jual panen · T tidur sampai besok · P jeda',
    '',
  ];
  const PAUSED_LINES = ['Tanamanmu menunggu — tanah yang basah tetap basah.'];

  /** Paint one frame: the garden, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, muted, shopOpen) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state);
    drawGround(state);
    drawPond(state);
    for (const t of state.trees) drawTree(t, state);
    for (const bed of state.beds) drawBed(bed, state);
    drawStall(state);
    drawButterflies(state);
    drawPlayer(state.player, state);
    // Particles and floating texts.
    for (const pt of state.particles) {
      const a = Math.max(0, pt.life / pt.maxLife);
      context.globalAlpha = a;
      circle(pt.x, pt.y, pt.size, pt.color);
      context.globalAlpha = 1;
    }
    for (const f of state.floats) {
      context.globalAlpha = Math.min(1, f.life);
      text(f.text, f.x, f.y, 16, f.color, 'center', 'bold ');
      context.globalAlpha = 1;
    }
    drawNight(state);
    if (screen === SCREEN_TITLE) {
      context.fillStyle = 'rgba(6,10,18,0.55)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      TITLE_LINES[6] = best > 0 ? `Skor terbaik: ${best}` : 'Kebun pertamamu sudah menunggu.';
      drawPanel('KEBUN PAGI', TITLE_LINES, 'Tekan Spasi atau klik untuk mulai');
      return;
    }
    drawHud(state, muted);
    if (shopOpen) drawShop(state);
    if (screen === SCREEN_PAUSED) {
      context.fillStyle = 'rgba(6,10,18,0.5)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      drawPanel('Jeda', PAUSED_LINES, 'Tekan P untuk lanjut');
    } else if (screen === SCREEN_OVER) {
      context.fillStyle = 'rgba(6,10,18,0.6)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      const lines = [
        `Satu tahun penuh berlalu — 24 hari di kebun.`,
        `Ditanam ${state.planted} · Dipanen ${state.harvested} · Terjual ${state.sold} · Koin didapat ${state.earned}`,
        `Skor ${state.score} · Skor terbaik ${Math.max(best, state.score)}`,
        '',
      ];
      drawPanel('Satu Tahun Berlalu!', lines, 'Tekan Spasi atau klik untuk berkebun lagi');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view: () => view };
}
