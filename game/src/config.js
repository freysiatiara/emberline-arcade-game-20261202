// Emberline — every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size.

export const FIELD = { width: 1280, height: 720, netY: 664 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const CRAFT = {
  width: 84,
  height: 30,
  speed: 640,
  invulnerable: 1.6,
};

export const HULLS = 3;

export const SHARD = {
  size: 26,
  speed: 230,
  speedPerWave: 22,
  speedJitter: 70,
  interval: 0.5,
  intervalScale: 0.9,
  minInterval: 0.16,
  points: 10,
};

export const DEBRIS = {
  minSize: 26,
  maxSize: 46,
  speed: 260,
  speedPerWave: 26,
  speedJitter: 90,
  interval: 1.6,
  intervalScale: 0.86,
  minInterval: 0.5,
  dodgePoints: 1,
};

export const SUPERNOVA = {
  size: 34,
  speed: 340,
  speedPerWave: 30,
  interval: 14,
  intervalJitter: 6,
  points: 50,
};

/** Seconds of play per wave; speeds and spawn rates stop growing at the last wave. */
export const WAVE = { seconds: 15, max: 12 };

/** The pulse destroys debris near the craft: charges, recharge time, blast radius. */
export const PULSE = { max: 3, recharge: 9, radius: 190, points: 2 };

/** Combo: each shard caught raises the multiplier by one step, up to this. */
export const COMBO_MAX = 5;

/** The four wave patterns, in order: each wave's weather, named for the banner. */
export const WAVE_NAMES = ['Gentle Rain', 'Crosswind', 'Debris Storm', 'Meteor Shower'];

/** How many falling things can exist at once; the pool is allocated once, at boot. */
export const POOL_SIZE = 80;

export const PALETTE = {
  backdrop: '#0a0c1a',
  skyTop: '#16204a',
  skyBottom: '#0a0c1a',
  horizon: '#1d2a55',
  craft: '#ff7ad9',
  craftTrim: '#ffd166',
  shard: '#4de8ff',
  supernova: '#ffd166',
  debris: '#ff5a5a',
  panel: '#171d33',
  text: '#f2f4ff',
  muted: '#9aa3c0',
  gold: '#ffd166',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score and best wave are kept between visits (this browser only). */
export const BEST_KEY = 'emberline.best';
export const BEST_WAVE_KEY = 'emberline.bestWave';
