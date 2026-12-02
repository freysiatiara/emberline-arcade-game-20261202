// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by a simple autopilot (look ahead
// each way the craft could move, keep clear of debris, chase the lowest shard when that is
// safe), so the frame is what a short game really looks like and the same seed always gives
// the same frame. Catches and hits burst particles as they do in a real game.
import { CRAFT, FIELD, STEP } from './config.js';
import { EVENT_CATCH, EVENT_HIT, EVENT_OVER, EVENT_SUPERNOVA, KIND_DEBRIS, KIND_SHARD, KIND_SUPERNOVA } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 600;
/**
 * How far ahead, in seconds, the autopilot checks each way it could move: the play scene's
 * pilot looks well ahead and keeps all its hulls; the end scene's pilot never looks for
 * debris at all — it chases shards greedily, so it is caught out once the debris thickens,
 * as a hurried player is.
 */
const HORIZON_PLAY = 0.7;
const HORIZON_END = 0;
const SAMPLE = 1 / 30;
const DIRECTIONS = [0, -1, 1];
/** Extra room, each side, it keeps between the craft and a debris rock. */
const MARGIN = 12;

/** Seconds until moving in `direction` (-1, 0, 1) runs the craft into a debris rock; Infinity when it never does. */
function timeToHit(state, direction, horizon) {
  const craft = state.craft;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.min(FIELD.width - craft.width, Math.max(0, craft.x + direction * CRAFT.speed * t));
    for (let index = 0; index < state.items.length; index += 1) {
      const item = state.items[index];
      if (!item.active || item.kind !== KIND_DEBRIS) continue;
      const y = item.y + item.speed * t;
      if (y + item.height > craft.y && y < craft.y + craft.height && item.x < x + craft.width + MARGIN && item.x + item.width > x - MARGIN) return t;
    }
  }
  return Infinity;
}

/** Of the safe ways to move, the one toward the lowest shard or supernova (or the centre); else the one that is hit last. */
function autopilot(state, horizon) {
  const craft = state.craft;
  let target = null;
  for (let index = 0; index < state.items.length; index += 1) {
    const item = state.items[index];
    if (item.active && (item.kind === KIND_SHARD || item.kind === KIND_SUPERNOVA) && (target === null || item.y > target.y)) target = item;
  }
  const aim = target === null ? FIELD.width / 2 : target.x + target.width / 2;
  const centre = craft.x + craft.width / 2;
  const wanted = aim > centre + 8 ? 1 : aim < centre - 8 ? -1 : 0;
  let best = wanted;
  let bestTime = timeToHit(state, wanted, horizon);
  for (let index = 0; index < DIRECTIONS.length && bestTime !== Infinity; index += 1) {
    const time = timeToHit(state, DIRECTIONS[index], horizon);
    if (time > bestTime) {
      bestTime = time;
      best = DIRECTIONS[index];
    }
  }
  return best;
}

/** Burst particles for what just happened, at the craft where it was caught or hit. */
function burstFor(events, state, particles) {
  const cx = state.craft.x + state.craft.width / 2;
  const cy = state.craft.y;
  if (events & EVENT_CATCH) particles.burst(cx, cy, '#4de8ff', 14, 260, 3);
  if (events & EVENT_SUPERNOVA) particles.burst(cx, cy, '#ffd166', 22, 340, 3.5);
  if (events & EVENT_HIT) particles.burst(cx, cy, '#ff5a5a', 26, 380, 4);
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best score and wave to show.
 */
export function stageShot(name, world, particles) {
  world.reset();
  particles.clear();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, 0, null, true);
      particles.step(STEP);
    }
    return { screen: SCREEN_TITLE, best: 0, bestWave: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const horizon = name === 'end' ? HORIZON_END : HORIZON_PLAY;
  for (let index = 0; index < limit / STEP; index += 1) {
    const events = world.step(STEP, autopilot(world.state, horizon), null, false);
    burstFor(events, world.state, particles);
    particles.step(STEP);
    if (events & EVENT_OVER) break;
  }
  const over = world.state.hulls === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score, bestWave: world.state.wave };
}
