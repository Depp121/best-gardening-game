// The screenshot scenes behind ?shot=start|plant|grow|harvest. Each one plays the real rules
// forward from a fresh world for a fixed amount of game time, steered by a simple autopilot
// (walk to a bed, plant the chosen seed, water it, sleep to the next day, harvest what is
// ripe), so the frame is what a real game looks like and the same seed always gives the
// same frame.
import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLANT_SECONDS = 34;
const IDLE_AFTER_JOBS = 4;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function moveToward(input, from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  input.mx = dx / len;
  input.my = dy / len;
}

/**
 * A job list the pilot works through: { bed, uses } plants then waters a bed (two uses),
 * { select } picks a seed slot, { buy } buys a seed, { sleep } ends the day, { sell } sells
 * the harvest. Each step the pilot returns one input for the current job.
 */
function makePilot(jobs) {
  let jobIdx = 0;
  let uses = 0;
  function pilot(state) {
    const input = { mx: 0, my: 0, use: null, useKey: false, select: -1, buy: null, sleep: false, sell: false };
    if (jobIdx >= jobs.length) return input;
    const job = jobs[jobIdx];
    if (job.sleep) {
      input.sleep = true;
      jobIdx += 1;
      return input;
    }
    if (job.sell) {
      input.sell = true;
      jobIdx += 1;
      return input;
    }
    if (job.select !== undefined) {
      input.select = job.select;
      jobIdx += 1;
      return input;
    }
    if (job.buy) {
      input.buy = job.buy;
      jobIdx += 1;
      return input;
    }
    const bed = state.beds[job.bed];
    const p = state.player;
    // Stop beside the bed, not on top of it, so the gardener and the crop stay visible.
    if (dist(p.x, p.y, bed.x, bed.y) > 72) {
      moveToward(input, p, bed);
      return input;
    }
    input.use = { x: bed.x, y: bed.y };
    uses += 1;
    if (uses >= (job.uses ?? 2)) {
      jobIdx += 1;
      uses = 0;
    }
    return input;
  }
  pilot.done = () => jobIdx >= jobs.length;
  return pilot;
}

/** No input at all: stand still, plant nothing, water nothing. */
function idle() {
  return { mx: 0, my: 0, use: null, useKey: false, select: -1, buy: null, sleep: false, sell: false };
}

function runPilot(world, jobs, maxSeconds) {
  const pilot = makePilot(jobs);
  const maxSteps = Math.ceil(maxSeconds / STEP);
  for (let index = 0; index < maxSteps; index += 1) {
    world.step(STEP, pilot(world.state));
    if (world.state.over || pilot.done()) break;
  }
}

/**
 * Set `world` to the named scene (start, plant, grow or harvest; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'plant') {
    // A morning of planting: lettuce and carrot in the first beds, tomato in the third.
    runPilot(world, [
      { select: 0 }, { bed: 0 }, { bed: 1 },
      { select: 1 }, { bed: 2 },
      { select: 2 }, { bed: 3 },
    ], PLANT_SECONDS);
    for (let index = 0; index < IDLE_AFTER_JOBS / STEP; index += 1) world.step(STEP, idle());
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'grow') {
    // Two days in: every crop planted and watered, lettuce harvested once and replanted, so
    // the beds show seeds, sprouts, growing plants and mature crops side by side, with a
    // harvest already in the inventory and the season calendar on screen.
    runPilot(world, [
      { buy: 'pumpkin' }, { buy: 'tomato' },
      { select: 0 }, { bed: 0 },
      { select: 1 }, { bed: 1 }, { bed: 4 },
      { select: 2 }, { bed: 2 }, { bed: 5 },
      { select: 3 }, { bed: 3 },
      { sleep: true },
      { bed: 0, uses: 1 },
      { select: 0 }, { bed: 0 },
      { select: 1 }, { bed: 1, uses: 1 },
      { select: 2 }, { bed: 2, uses: 1 },
      { select: 3 }, { bed: 3, uses: 1 },
      { sleep: true },
    ], 150);
    for (let index = 0; index < IDLE_AFTER_JOBS / STEP; index += 1) world.step(STEP, idle());
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'harvest') {
    // A third day: the early crops are ripe, the gardener harvests them at dusk, coins from
    // the sale in hand. Reuses the grow plan, then harvests and waits for the evening light.
    runPilot(world, [
      { buy: 'pumpkin' }, { buy: 'tomato' },
      { select: 0 }, { bed: 0 },
      { select: 1 }, { bed: 1 }, { bed: 4 },
      { select: 2 }, { bed: 2 }, { bed: 5 },
      { select: 3 }, { bed: 3 },
      { sleep: true },
      { bed: 0, uses: 1 },
      { select: 0 }, { bed: 0 },
      { select: 1 }, { bed: 1, uses: 1 },
      { select: 2 }, { bed: 2, uses: 1 },
      { select: 3 }, { bed: 3, uses: 1 },
      { sleep: true },
      { bed: 0, uses: 1 },
      { bed: 1, uses: 1 },
      { bed: 4, uses: 1 },
      { sell: true },
      { sleep: true },
    ], 200);
    // Wait for the dusk light without planting more, so the harvest frame is warm.
    let steps = 0;
    while (world.state.time < 0.58 && steps < 2400) {
      world.step(STEP, idle());
      steps += 1;
    }
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
  }
  for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, idle());
  return { screen: SCREEN_TITLE, best: 0 };
}
