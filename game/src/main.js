// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The
// game moves between four screens: title, play, paused and year over. The seed shop is an
// overlay over play: the world freezes while it is open.
//
// ?seed=N fixes the world layout. ?shot=start|plant|grow|harvest (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot.
import { BEST_KEY, CROP_ORDER, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld,
  EVENT_BUY,
  EVENT_DAY,
  EVENT_DENIED,
  EVENT_HARVEST,
  EVENT_PLANT,
  EVENT_SEASON,
  EVENT_SELL,
  EVENT_SLEEP,
  EVENT_WATER,
  EVENT_YEAR,
} from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, shopHit, stallHit } from './render.js';
import { stageShot } from './shots.js';
import { setMuted, sfx } from './sound.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
// A handle for headless play-tests to read the world's state (harvest counts, day, coins).
window.__world = world;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, false, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let muted = false;
  let shopOpen = false;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each harvest.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    input.takeUsePoint();
    accumulator = 0;
    shopOpen = false;
    screen = SCREEN_PLAY;
    announce('Bermain. Tanam benih, siram, panen, dan jual di pasar.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    sfx.yearEnd();
    announce(`Satu tahun berlalu. Skor ${world.state.score}. Dipanen ${world.state.harvested}, koin didapat ${world.state.earned}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_PLANT) {
      sfx.plant();
      announce(`Ditanam. ${world.state.planted} tanaman ditanam.`);
    }
    if (events & EVENT_WATER) sfx.water();
    if (events & EVENT_HARVEST) {
      sfx.harvest();
      announce(`Panen! Total dipanen ${world.state.harvested}. Jual dengan J.`);
    }
    if (events & EVENT_BUY) sfx.buy();
    if (events & EVENT_SELL) {
      sfx.coin();
      announce(`Panen terjual. Koin ${world.state.coins}.`);
    }
    if (events & EVENT_DENIED) sfx.denied();
    if (events & EVENT_SLEEP) {
      sfx.sleep();
      announce(`Hari ${world.state.day}.`);
    }
    if (events & EVENT_DAY) announce(`Hari ${world.state.day}.`);
    if (events & EVENT_SEASON) {
      sfx.season();
      announce(`Musim baru: hari ${world.state.day}.`);
    }
    if (events & EVENT_YEAR) endGame();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      if (shopOpen) {
        shopOpen = false;
        sfx.click();
      } else {
        screen = SCREEN_PAUSED;
        announce('Jeda.');
      }
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Bermain.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { mx: 0, my: 0, use: null, useKey: false, select: -1, buy: null, sleep: false, sell: false });
      // The title backdrop stays a calm morning: restart it before dusk or the year's end.
      if (world.state.over || world.state.time > 0.5) world.reset();
      return;
    }
    if (input.takeMute()) {
      muted = !muted;
      setMuted(muted);
    }
    // Shop keys: 1-4 buy when the shop is open, select a seed otherwise.
    const select = input.takeSelect();
    let buy = null;
    if (select >= 0) {
      if (shopOpen) buy = CROP_ORDER[select];
      else world.state.selectedSeed = CROP_ORDER[select];
    }
    if (input.takeCycle()) {
      const idx = CROP_ORDER.indexOf(world.state.selectedSeed);
      world.state.selectedSeed = CROP_ORDER[(idx + 1) % CROP_ORDER.length];
      sfx.click();
    }
    if (input.takeShop() && screen === SCREEN_PLAY) {
      shopOpen = !shopOpen;
      sfx.click();
    }
    // A click is a "use" aimed at a field point: the market stall opens the shop, a shop row
    // buys that seed, a bed is planted, watered or harvested.
    let use = null;
    const point = input.takeUsePoint();
    if (point !== null && screen === SCREEN_PLAY) {
      const view = renderer.view();
      const fx = (point.x * (window.devicePixelRatio || 1) - view.x) / view.scale;
      const fy = (point.y * (window.devicePixelRatio || 1) - view.y) / view.scale;
      if (shopOpen) {
        const hit = shopHit(fx, fy);
        if (hit === 'close') {
          shopOpen = false;
          sfx.click();
        } else if (hit !== null) buy = hit;
        else {
          shopOpen = false;
          sfx.click();
        }
      } else if (stallHit(fx, fy)) {
        shopOpen = true;
        sfx.click();
      } else {
        use = { x: fx, y: fy };
      }
    }
    // The world freezes while the shop is open.
    if (shopOpen) {
      if (buy !== null) {
        const events = world.buySeed(buy);
        handleEvents(events);
      }
      // Swallow one-shot presses made while shopping so they do not fire when it closes.
      input.takeSleep();
      input.takeSell();
      input.takeUseKey();
      return;
    }
    const events = world.step(STEP, {
      mx: input.move().x,
      my: input.move().y,
      use,
      useKey: input.takeUseKey(),
      select: -1,
      buy,
      sleep: input.takeSleep(),
      sell: input.takeSell(),
    });
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, muted, shopOpen);
  }

  // Leaving the tab pauses a running game rather than letting the day run on unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  });

  announce('Kebun Pagi. Tekan Spasi atau klik untuk mulai.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
