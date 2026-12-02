// The game's rules and state, with no drawing and no browser in it: the harvester craft, the
// pool of falling shards, debris and supernovas, spawning, collisions, combo, hulls, waves and
// the pulse. step() advances one fixed step and returns what happened as bit flags, so the
// caller can react without the world knowing about screens or sound. Nothing here allocates
// after createWorld returns.
import { COMBO_MAX, CRAFT, DEBRIS, FIELD, HULLS, POOL_SIZE, PULSE, SHARD, SUPERNOVA, WAVE, WAVE_NAMES } from './config.js';

export const KIND_SHARD = 0;
export const KIND_DEBRIS = 1;
export const KIND_SUPERNOVA = 2;

export const EVENT_CATCH = 1;
export const EVENT_SUPERNOVA = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_PULSE = 16;
export const EVENT_WAVE = 32;
export const EVENT_MISS = 64;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const craft = { x: 0, y: FIELD.netY - CRAFT.height, width: CRAFT.width, height: CRAFT.height, invulnerable: 0 };
  const items = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    items.push({ active: false, kind: KIND_SHARD, x: 0, y: 0, width: 0, height: 0, speed: 0, drift: 0, angle: 0, spin: 0 });
  }
  const state = {
    craft, items,
    score: 0, hulls: HULLS, wave: 1, elapsed: 0,
    combo: 1, pulses: PULSE.max, pulseTimer: 0,
    shardTimer: 0, debrisTimer: 0, supernovaTimer: 0,
    banner: 0, bannerWave: 0, shake: 0, pulseFlash: 0, pattern: 0,
  };

  function reset() {
    craft.x = (FIELD.width - craft.width) / 2;
    craft.invulnerable = 0;
    for (const item of items) item.active = false;
    state.score = 0;
    state.hulls = HULLS;
    state.wave = 1;
    state.elapsed = 0;
    state.combo = 1;
    state.pulses = PULSE.max;
    state.pulseTimer = 0;
    state.shardTimer = SHARD.interval;
    state.debrisTimer = DEBRIS.interval;
    state.supernovaTimer = SUPERNOVA.interval;
    state.banner = 0;
    state.bannerWave = 0;
    state.shake = 0;
    state.pulseFlash = 0;
    state.pattern = 0;
  }

  function freeItem() {
    for (let index = 0; index < items.length; index += 1) if (!items[index].active) return items[index];
    return null;
  }

  function fallSpeed(base, perWave) {
    return (base + perWave * (state.wave - 1)) * (state.pattern === 3 ? 1.3 : state.pattern === 2 ? 1.05 : 1);
  }

  function driftFor() {
    if (state.pattern === 1) return (random() * 2 - 1) * 80;
    if (state.pattern === 2) return (random() * 2 - 1) * 20;
    if (state.pattern === 3) return (random() * 2 - 1) * 10;
    return 0;
  }

  function shardInterval() {
    const shower = state.pattern === 3 ? 0.8 : 1;
    return Math.max(SHARD.minInterval, SHARD.interval * SHARD.intervalScale ** (state.wave - 1) * shower);
  }

  function debrisInterval() {
    const storm = state.pattern === 2 ? 0.55 : 1;
    return Math.max(DEBRIS.minInterval, DEBRIS.interval * DEBRIS.intervalScale ** (state.wave - 1) * storm);
  }

  function spawnShard() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_SHARD;
    item.width = SHARD.size;
    item.height = SHARD.size;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    item.speed = fallSpeed(SHARD.speed, SHARD.speedPerWave) + random() * SHARD.speedJitter;
    item.drift = driftFor();
    item.angle = random() * Math.PI * 2;
    item.spin = (random() * 2 - 1) * 2.5;
  }

  function spawnDebris() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_DEBRIS;
    item.width = DEBRIS.minSize + random() * (DEBRIS.maxSize - DEBRIS.minSize);
    item.height = item.width;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    item.speed = fallSpeed(DEBRIS.speed, DEBRIS.speedPerWave) + random() * DEBRIS.speedJitter;
    item.drift = driftFor();
    item.angle = random() * Math.PI * 2;
    item.spin = (random() * 2 - 1) * 3;
  }

  function spawnSupernova() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_SUPERNOVA;
    item.width = SUPERNOVA.size;
    item.height = SUPERNOVA.size;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    item.speed = fallSpeed(SUPERNOVA.speed, SUPERNOVA.speedPerWave);
    item.drift = 0;
    item.angle = 0;
    item.spin = 1.2;
  }

  /**
   * The pulse: destroys every debris within the blast radius of the craft and pays a little
   * for each. Returns true when a charge was spent, false when the meter is empty.
   */
  function firePulse() {
    if (state.pulses <= 0) return false;
    state.pulses -= 1;
    state.pulseTimer = 0;
    state.pulseFlash = 1;
    const cx = craft.x + craft.width / 2;
    const cy = craft.y + craft.height / 2;
    let cleared = 0;
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active || item.kind !== KIND_DEBRIS) continue;
      const dx = item.x + item.width / 2 - cx;
      const dy = item.y + item.height / 2 - cy;
      if (dx * dx + dy * dy <= PULSE.radius * PULSE.radius) {
        item.active = false;
        cleared += 1;
      }
    }
    state.score += cleared * PULSE.points;
    return true;
  }

  /**
   * One fixed step. `direction` is -1, 0 or 1 (left, still, right); `pointerFieldX` is the
   * pointer's x in field coordinates, or null when the pointer has not moved. With `harmless`
   * set (the title screen's backdrop) things fall but nothing touches the craft and nothing
   * scores.
   */
  function step(dt, direction, pointerFieldX, harmless) {
    let events = 0;
    state.elapsed += dt;
    const nextWave = Math.min(WAVE.max, 1 + Math.floor(state.elapsed / WAVE.seconds));
    if (nextWave > state.wave) {
      state.wave = nextWave;
      state.pattern = (nextWave - 1) % WAVE_NAMES.length;
      state.banner = 2.5;
      state.bannerWave = nextWave;
      events |= EVENT_WAVE;
    }

    if (pointerFieldX !== null) {
      const target = pointerFieldX - craft.width / 2;
      const delta = target - craft.x;
      const move = Math.max(-CRAFT.speed * 1.5 * dt, Math.min(CRAFT.speed * 1.5 * dt, delta));
      craft.x += move;
    } else {
      craft.x += direction * CRAFT.speed * dt;
    }
    craft.x = Math.min(FIELD.width - craft.width, Math.max(0, craft.x));
    if (craft.invulnerable > 0) craft.invulnerable = Math.max(0, craft.invulnerable - dt);

    if (state.pulses < PULSE.max) {
      state.pulseTimer += dt;
      if (state.pulseTimer >= PULSE.recharge) {
        state.pulses += 1;
        state.pulseTimer = 0;
      }
    } else {
      state.pulseTimer = 0;
    }
    if (state.banner > 0) state.banner = Math.max(0, state.banner - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.5);
    if (state.pulseFlash > 0) state.pulseFlash = Math.max(0, state.pulseFlash - dt * 2.2);

    state.shardTimer -= dt;
    if (state.shardTimer <= 0) {
      spawnShard();
      state.shardTimer += shardInterval();
    }
    state.debrisTimer -= dt;
    if (state.debrisTimer <= 0) {
      spawnDebris();
      state.debrisTimer += debrisInterval();
    }
    state.supernovaTimer -= dt;
    if (state.supernovaTimer <= 0) {
      spawnSupernova();
      state.supernovaTimer += SUPERNOVA.interval + random() * SUPERNOVA.intervalJitter;
    }

    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      item.y += item.speed * dt;
      item.x += item.drift * dt;
      item.angle += item.spin * dt;
      if (item.x < 0) {
        item.x = 0;
        item.drift = Math.abs(item.drift);
      } else if (item.x + item.width > FIELD.width) {
        item.x = FIELD.width - item.width;
        item.drift = -Math.abs(item.drift);
      }
      if (item.y > FIELD.netY) {
        item.active = false;
        if (!harmless) {
          if (item.kind === KIND_SHARD || item.kind === KIND_SUPERNOVA) {
            state.combo = 1;
            events |= EVENT_MISS;
          } else {
            state.score += DEBRIS.dodgePoints;
          }
        }
        continue;
      }
      if (harmless || !overlaps(item, craft)) continue;
      if (item.kind === KIND_SHARD) {
        item.active = false;
        state.score += SHARD.points * state.combo;
        state.combo = Math.min(COMBO_MAX, state.combo + 1);
        events |= EVENT_CATCH;
      } else if (item.kind === KIND_SUPERNOVA) {
        item.active = false;
        state.score += SUPERNOVA.points * state.combo;
        state.combo = Math.min(COMBO_MAX, state.combo + 1);
        state.pulses = PULSE.max;
        state.pulseTimer = 0;
        events |= EVENT_SUPERNOVA;
      } else if (craft.invulnerable === 0) {
        item.active = false;
        state.hulls -= 1;
        craft.invulnerable = CRAFT.invulnerable;
        state.combo = 1;
        state.shake = 1;
        events |= EVENT_HIT;
        if (state.hulls === 0) {
          events |= EVENT_OVER;
          break;
        }
      } else {
        // The shield holds while the craft blinks: the debris shatters, no hull lost.
        item.active = false;
      }
    }
    return events;
  }

  reset();
  return { state, reset, step, firePulse };
}
