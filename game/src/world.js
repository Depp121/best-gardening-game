// The game's rules and state, with no drawing and no browser in it: the gardener, the
// day/season cycle, 24 garden beds, four crops with different harvest schedules, soil
// moisture that carries between days, a seed shop, selling the harvest, and the score.
// step() advances one fixed step and returns what happened as bit flags, so the caller can
// react without the world knowing about screens or sound. Nothing here allocates after
// createWorld returns, except short-lived particles and floating texts.
import { BEDS, CROPS, CROP_ORDER, DAY, DAY_LENGTH, MOISTURE_MAX, PLAYER, SEASONS, SEASON_DAYS, START, WORLD_GEN } from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_DAY = 8;
export const EVENT_SEASON = 16;
export const EVENT_YEAR = 32;
export const EVENT_BUY = 64;
export const EVENT_SELL = 128;
export const EVENT_DENIED = 256;
export const EVENT_SLEEP = 512;
export const EVENT_SWING = 1024;

const TAU = Math.PI * 2;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

/** 0..1 brightness of the world at time-of-day `t` (0 = dawn, 1 = next dawn). */
export function daylightAt(t) {
  if (t < DAY.duskStart) return 1;
  if (t < DAY.nightStart) return 1 - (0.85 * (t - DAY.duskStart)) / (DAY.nightStart - DAY.duskStart);
  if (t < DAY.dawnStart) return 0.15;
  return 0.15 + (0.85 * (t - DAY.dawnStart)) / (1 - DAY.dawnStart);
}

export function isNight(t) {
  return t >= DAY.nightStart && t < DAY.dawnStart;
}

/** Clock text for a time-of-day: the day starts at 06:00. */
export function clockText(t) {
  const minutes = Math.floor(((6 + t * 24) % 24) * 60);
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
  const mm = String(minutes % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

/** A crop's growth stage for drawing: 0 seed, 1 sprout, 2 growing, 3 mature. -1 when empty. */
export function stageOf(bed) {
  if (bed.crop === null) return -1;
  const crop = CROPS[bed.crop.type];
  if (bed.crop.growth >= crop.need) return 3;
  return Math.floor((bed.crop.growth / crop.need) * 3);
}

export function isMature(bed) {
  return bed.crop !== null && bed.crop.growth >= CROPS[bed.crop.type].need;
}

/** What one harvested crop sells for in this season (the season's crop pays +50%). */
export function sellPrice(type, season) {
  const base = CROPS[type].sell;
  return SEASONS[season].bonus === type ? Math.round(base * 1.5) : base;
}

export function createWorld(random) {
  const state = {
    player: { x: 360, y: 560, facing: -Math.PI / 2, swing: 0, watering: 0, moving: false },
    time: 0.06,
    day: 1,
    season: 0,
    seasonDay: 1,
    coins: START.coins,
    seeds: { ...START.seeds },
    harvest: { lettuce: 0, carrot: 0, tomato: 0, pumpkin: 0 },
    selectedSeed: 'lettuce',
    earned: 0,
    planted: 0,
    harvested: 0,
    sold: 0,
    score: 0,
    beds: [],
    particles: [],
    floats: [],
    tufts: [],
    flowers: [],
    butterflies: [],
    clouds: [],
    trees: [],
    message: '',
    messageT: 0,
    over: false,
    overReason: '',
    elapsed: 0,
    grewToday: 0,
  };

  // Round obstacles the gardener walks around: the pond, the market stall, the trees.
  const obstacles = [
    { kind: 'circle', x: 1150, y: 560, r: 78 },
    { kind: 'circle', x: 720, y: 200, r: 30 },
    { kind: 'circle', x: 700, y: 430, r: 30 },
    { kind: 'rect', x: 780, y: 500, w: 190, h: 96 },
  ];

  function bedCenter(gx, gy) {
    return {
      x: BEDS.originX + gx * (BEDS.plotW + BEDS.gapX) + BEDS.plotW / 2,
      y: BEDS.originY + gy * (BEDS.plotH + BEDS.gapY) + BEDS.plotH / 2,
    };
  }

  function gen() {
    state.beds = [];
    for (let gy = 0; gy < BEDS.rows; gy += 1) {
      for (let gx = 0; gx < BEDS.cols; gx += 1) {
        const c = bedCenter(gx, gy);
        state.beds.push({ gx, gy, x: c.x, y: c.y, crop: null, moisture: 0, sparkle: 0 });
      }
    }
    state.tufts = [];
    for (let i = 0; i < WORLD_GEN.grassTufts; i++) {
      state.tufts.push({ x: 30 + random() * 1220, y: 160 + random() * 540, s: 0.7 + random() * 0.8, a: random() * TAU });
    }
    state.flowers = [];
    for (let i = 0; i < WORLD_GEN.flowers; i++) {
      const colors = ['#e86a8a', '#f2e06a', '#ffffff', '#c86ae8'];
      state.flowers.push({ x: 30 + random() * 1220, y: 160 + random() * 540, c: colors[Math.floor(random() * colors.length)] });
    }
    state.butterflies = [];
    for (let i = 0; i < WORLD_GEN.butterflies; i++) {
      state.butterflies.push({ x: 200 + random() * 800, y: 200 + random() * 300, a: random() * TAU, speed: 24 + random() * 18, c: i % 2 === 0 ? '#f2a0d8' : '#f2d06a', flap: random() * TAU });
    }
    state.clouds = [];
    for (let i = 0; i < WORLD_GEN.clouds; i++) {
      state.clouds.push({ x: random() * 1280, y: 20 + random() * 60, s: 0.8 + random() * 0.7, speed: 4 + random() * 5 });
    }
    state.trees = [
      { x: 720, y: 200, s: 1 },
      { x: 700, y: 430, s: 0.9 },
      { x: 1240, y: 200, s: 1.1 },
    ];
  }

  function reset() {
    const p = state.player;
    p.x = 360;
    p.y = 560;
    p.facing = -Math.PI / 2;
    p.swing = 0;
    p.watering = 0;
    p.moving = false;
    state.time = 0.06;
    state.day = 1;
    state.season = 0;
    state.seasonDay = 1;
    state.coins = START.coins;
    state.seeds = { ...START.seeds };
    state.harvest = { lettuce: 0, carrot: 0, tomato: 0, pumpkin: 0 };
    state.selectedSeed = 'lettuce';
    state.earned = 0;
    state.planted = 0;
    state.harvested = 0;
    state.sold = 0;
    state.score = 0;
    state.particles = [];
    state.floats = [];
    state.message = '';
    state.messageT = 0;
    state.over = false;
    state.overReason = '';
    state.elapsed = 0;
    state.grewToday = 0;
    gen();
  }

  function say(text) {
    state.message = text;
    state.messageT = 3.2;
  }

  function burst(x, y, color, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = random() * TAU;
      const v = speed * (0.4 + random() * 0.8);
      state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 0.5 + random() * 0.4, maxLife: 0.9, color, size: 2 + random() * 3 });
    }
  }

  function droplets(x, y) {
    for (let i = 0; i < 14; i++) {
      state.particles.push({ x: x + (random() - 0.5) * 30, y: y - 6, vx: (random() - 0.5) * 30, vy: 60 + random() * 60, life: 0.4 + random() * 0.2, maxLife: 0.6, color: '#7ac8f0', size: 2 + random() * 2 });
    }
  }

  function float(x, y, text, color) {
    state.floats.push({ x, y, text, life: 1.4, color });
  }

  function updateScore() {
    state.score = state.earned + state.harvested * 10 + state.planted * 2;
  }

  function bedAtPoint(point) {
    let best = null;
    let bestD = 70 * 70;
    for (const bed of state.beds) {
      const d = dist2(point.x, point.y, bed.x, bed.y);
      if (d < bestD) {
        bestD = d;
        best = bed;
      }
    }
    return best;
  }

  function nearestBedToPlayer() {
    const p = state.player;
    let best = null;
    let bestD = PLAYER.useRange * PLAYER.useRange;
    for (const bed of state.beds) {
      const d = dist2(p.x, p.y, bed.x, bed.y);
      if (d < bestD) {
        bestD = d;
        best = bed;
      }
    }
    return best;
  }

  /** Plant, water or harvest one bed: the one the player aims at, or the nearest one. */
  function tryUse(target) {
    const p = state.player;
    let events = 0;
    const bed = target !== null ? bedAtPoint(target) : nearestBedToPlayer();
    if (bed === null) {
      p.swing = 0.25;
      if (target !== null) p.facing = Math.atan2(target.y - p.y, target.x - p.x);
      return EVENT_SWING;
    }
    if (dist2(p.x, p.y, bed.x, bed.y) > PLAYER.useRange * PLAYER.useRange) {
      say('Terlalu jauh — dekati bedeng itu dulu');
      return 0;
    }
    p.swing = 0.28;
    p.facing = Math.atan2(bed.y - p.y, bed.x - p.x);
    if (bed.crop === null) {
      const type = state.selectedSeed;
      if (state.seeds[type] <= 0) {
        say(`Tidak ada benih ${CROPS[type].name} — buka toko benih (B)`);
        return EVENT_DENIED;
      }
      state.seeds[type] -= 1;
      bed.crop = { type, growth: 0 };
      state.planted += 1;
      updateScore();
      burst(bed.x, bed.y, '#8a6b46', 8, 70);
      float(bed.x, bed.y - 30, `${CROPS[type].name} ditanam`, '#cfe8a8');
      return EVENT_PLANT;
    }
    if (isMature(bed)) {
      const type = bed.crop.type;
      state.harvest[type] += 1;
      state.harvested += 1;
      bed.crop = null;
      updateScore();
      burst(bed.x, bed.y, CROPS[type].leaf, 12, 90);
      float(bed.x, bed.y - 30, `+1 ${CROPS[type].name}`, '#f2c94c');
      return EVENT_HARVEST;
    }
    if (bed.moisture >= MOISTURE_MAX) {
      say('Tanah sudah basah — tunggu besok');
      return 0;
    }
    bed.moisture = MOISTURE_MAX;
    p.watering = 0.6;
    droplets(bed.x, bed.y - 10);
    return EVENT_WATER;
  }

  function buySeed(type) {
    const crop = CROPS[type];
    if (state.coins < crop.seedCost) {
      say(`Koin tidak cukup untuk benih ${crop.name} (${crop.seedCost} koin)`);
      return EVENT_DENIED;
    }
    state.coins -= crop.seedCost;
    state.seeds[type] += 1;
    float(state.player.x, state.player.y - 40, `Beli benih ${crop.name}`, '#f2c94c');
    return EVENT_BUY;
  }

  function sellHarvest() {
    let total = 0;
    let count = 0;
    for (const type of CROP_ORDER) {
      const n = state.harvest[type];
      if (n > 0) {
        total += n * sellPrice(type, state.season);
        count += n;
        state.harvest[type] = 0;
      }
    }
    if (count === 0) {
      say('Tidak ada panen untuk dijual — panen dulu dari bedeng yang matang');
      return 0;
    }
    state.coins += total;
    state.earned += total;
    state.sold += count;
    updateScore();
    const p = state.player;
    burst(p.x, p.y - 20, '#f2c94c', 14, 110);
    float(p.x, p.y - 40, `Terjual ${count} panen: +${total} koin`, '#f2c94c');
    return EVENT_SELL;
  }

  /** One day passes: crops on moist soil grow, moisture dries by one, seasons turn. */
  function rollover() {
    let grown = 0;
    let matured = 0;
    for (const bed of state.beds) {
      if (bed.crop !== null && bed.moisture > 0) {
        const wasMature = isMature(bed);
        bed.crop.growth += 1;
        bed.moisture -= 1;
        grown += 1;
        if (!wasMature && isMature(bed)) {
          matured += 1;
          bed.sparkle = 1.2;
        }
      }
    }
    state.grewToday = grown;
    state.time = 0.06;
    state.day += 1;
    state.seasonDay += 1;
    let events = EVENT_DAY;
    if (state.seasonDay > SEASON_DAYS) {
      state.seasonDay = 1;
      state.season += 1;
      if (state.season > 3) {
        state.season = 3;
        endYear();
        return EVENT_YEAR;
      }
      events |= EVENT_SEASON;
      const season = SEASONS[state.season];
      say(`${season.name} tiba! Bonus musim: ${CROPS[season.bonus].name} +50% harga jual`);
    } else if (grown > 0) {
      say(`Hari ${state.day} — ${grown} tanaman tumbuh${matured > 0 ? `, ${matured} siap panen!` : ''}`);
    } else {
      say(`Hari ${state.day} — siram tanamanmu supaya tumbuh`);
    }
    return events;
  }

  function endYear() {
    state.over = true;
    state.overReason = 'year';
    updateScore();
  }

  function pushOutOfObstacles() {
    const p = state.player;
    for (const o of obstacles) {
      if (o.kind === 'circle') {
        const d = Math.sqrt(dist2(p.x, p.y, o.x, o.y));
        const min = o.r + PLAYER.radius;
        if (d < min && d > 0.01) {
          p.x += ((p.x - o.x) / d) * (min - d);
          p.y += ((p.y - o.y) / d) * (min - d);
        }
      } else {
        const nx = Math.max(o.x, Math.min(p.x, o.x + o.w));
        const ny = Math.max(o.y, Math.min(p.y, o.y + o.h));
        const d = Math.sqrt(dist2(p.x, p.y, nx, ny));
        if (d < PLAYER.radius && d > 0.01) {
          p.x += ((p.x - nx) / d) * (PLAYER.radius - d);
          p.y += ((p.y - ny) / d) * (PLAYER.radius - d);
        } else if (d === 0) {
          p.y = o.y - PLAYER.radius;
        }
      }
    }
  }

  /**
   * One fixed step. `input` is { mx, my, use (field point or null), useKey, select (index or
   * -1), buy (crop key or null), sleep, sell }. Returns event bit flags.
   */
  function step(dt, input) {
    let events = 0;
    state.elapsed += dt;
    const p = state.player;

    // The clock runs; at midnight the day rolls over. Sleeping ends the day at once.
    let rolled = false;
    state.time += dt / DAY_LENGTH;
    if (state.time >= 1) {
      state.time -= 1;
      if (!state.over) events |= rollover();
      rolled = true;
    }
    if (input.sleep && !state.over && !rolled) {
      events |= rollover();
      events |= EVENT_SLEEP;
    }
    if (state.over) {
      updateFx(dt);
      return events;
    }

    // Movement.
    const len = Math.hypot(input.mx, input.my);
    p.moving = len > 0;
    if (len > 0) {
      const nx = input.mx / len;
      const ny = input.my / len;
      p.x = Math.max(24, Math.min(1256, p.x + nx * PLAYER.speed * dt));
      p.y = Math.max(150, Math.min(640, p.y + ny * PLAYER.speed * dt));
      p.facing = Math.atan2(ny, nx);
      pushOutOfObstacles();
    }
    if (p.swing > 0) p.swing = Math.max(0, p.swing - dt);
    if (p.watering > 0) p.watering = Math.max(0, p.watering - dt);

    // Actions.
    if (input.select >= 0 && input.select < CROP_ORDER.length) {
      state.selectedSeed = CROP_ORDER[input.select];
    }
    if (input.buy) events |= buySeed(input.buy);
    if (input.sell) events |= sellHarvest();
    if (input.use !== null) events |= tryUse(input.use);
    else if (input.useKey) events |= tryUse(null);

    updateFx(dt);
    return events;
  }

  function updateFx(dt) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 140 * dt;
    }
    for (let i = state.floats.length - 1; i >= 0; i--) {
      const f = state.floats[i];
      f.life -= dt;
      f.y -= 26 * dt;
      if (f.life <= 0) state.floats.splice(i, 1);
    }
    for (const bed of state.beds) if (bed.sparkle > 0) bed.sparkle = Math.max(0, bed.sparkle - dt);
    for (const b of state.butterflies) {
      b.a += (random() - 0.5) * 1.6 * dt;
      b.x += Math.cos(b.a) * b.speed * dt;
      b.y += Math.sin(b.a) * b.speed * dt * 0.6;
      b.x = Math.max(60, Math.min(1220, b.x));
      b.y = Math.max(160, Math.min(660, b.y));
      b.flap += dt * 10;
    }
    for (const c of state.clouds) {
      c.x += c.speed * dt;
      if (c.x > 1360) c.x = -120;
    }
    if (state.messageT > 0) {
      state.messageT -= dt;
      if (state.messageT <= 0) state.message = '';
    }
  }

  reset();
  return { state, reset, step, buySeed, sellHarvest, obstacles };
}
