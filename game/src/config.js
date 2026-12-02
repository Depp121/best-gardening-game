// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// viewport; the whole garden fits on it, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds for one full day, 06:00 to the next 06:00. Sleeping (T) ends the day early. */
export const DAY_LENGTH = 60;

/** Days in one season; a year is four seasons (24 days). */
export const SEASON_DAYS = 6;

/** Time-of-day fractions: 0.00 dawn, 0.55 dusk begins, 0.68 night, 0.94 dawn begins. */
export const DAY = { duskStart: 0.55, nightStart: 0.68, dawnStart: 0.94 };

export const PLAYER = {
  radius: 15,
  speed: 235,
  /** A plot is used (plant / water / harvest) from this far away. */
  useRange: 96,
};

/** The four crops, in shop order. need = growth points to mature; one watered day gives one. */
export const CROPS = {
  lettuce: { key: 'lettuce', name: 'Selada', seedCost: 4, sell: 9, need: 1, leaf: '#7bc043', dark: '#4e9b2e' },
  carrot: { key: 'carrot', name: 'Wortel', seedCost: 6, sell: 14, need: 2, leaf: '#5da83c', dark: '#3f7d2c' },
  tomato: { key: 'tomato', name: 'Tomat', seedCost: 10, sell: 26, need: 3, leaf: '#3f8f3a', dark: '#2c6b28' },
  pumpkin: { key: 'pumpkin', name: 'Labu', seedCost: 16, sell: 45, need: 4, leaf: '#4a8f35', dark: '#356b26' },
};
export const CROP_ORDER = ['lettuce', 'carrot', 'tomato', 'pumpkin'];

/** Each season rewards one crop: it sells for +50% while that season lasts. */
export const SEASONS = [
  { key: 'spring', name: 'Musim Semi', bonus: 'lettuce', sky: '#a8d8f0', grass: '#69b455' },
  { key: 'summer', name: 'Musim Panas', bonus: 'tomato', sky: '#8ec8ee', grass: '#5da83c' },
  { key: 'autumn', name: 'Musim Gugur', bonus: 'pumpkin', sky: '#e8b478', grass: '#a8a04a' },
  { key: 'winter', name: 'Musim Dingin', bonus: 'carrot', sky: '#c8d4e8', grass: '#7a9b6a' },
];

/** The garden beds: 6 columns by 4 rows of plots. */
export const BEDS = {
  cols: 6,
  rows: 4,
  plotW: 86,
  plotH: 62,
  gapX: 12,
  gapY: 14,
  originX: 70,
  originY: 178,
};

/** Watering sets a plot's moisture to this many days; a moist plot grows one stage a day. */
export const MOISTURE_MAX = 2;

export const START = {
  coins: 40,
  seeds: { lettuce: 3, carrot: 2, tomato: 1, pumpkin: 0 },
};

export const WORLD_GEN = {
  flowers: 46,
  grassTufts: 320,
  butterflies: 3,
  clouds: 4,
  trees: 3,
};

export const PALETTE = {
  backdrop: '#2c3a2e',
  soilDry: '#8a6b46',
  soilMid: '#7a5c3a',
  soilWet: '#5d4429',
  soilEdge: '#6b4a2b',
  path: '#d8c49a',
  fence: '#a0825a',
  pond: '#5aa8d8',
  pondDeep: '#3a7ab8',
  playerSkin: '#f0c08a',
  playerShirt: '#3f7d4e',
  playerApron: '#2c6b3a',
  playerHat: '#e8c95a',
  can: '#4a90c8',
  canDark: '#2f6a9a',
  panel: '#22301f',
  panelEdge: '#4a6b44',
  text: '#f2f5f0',
  muted: '#b8c4ae',
  gold: '#f2c94c',
  danger: '#ff6a5a',
  heart: '#e8485a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'kebunpagi.best-score';
