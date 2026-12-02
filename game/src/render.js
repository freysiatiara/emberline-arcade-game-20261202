// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Canvas shapes and glow for the neon look, canvas text for the HUD and the panels.
// Text that holds a number is rebuilt only when the number changes, so a frame allocates
// nothing.
import { CRAFT, FIELD, FONT, HULLS, PALETTE, PULSE, WAVE_NAMES } from './config.js';
import { KIND_DEBRIS, KIND_SHARD, KIND_SUPERNOVA } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The panel's width; its height grows with its lines: room for the title, the lines and the prompt. */
const PANEL = { width: 640, top: 140, line: 34, bottom: 72 };
const HULL_SIZE = 11;
const HULL_GAP = 10;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

/** A deterministic hash in [0, 1): the starfield is the same on every load. */
function hash(n) {
  let h = (n * 2654435761) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519) >>> 0;
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

function diamond(context, cx, cy, r) {
  context.beginPath();
  context.moveTo(cx, cy - r);
  context.lineTo(cx + r, cy);
  context.lineTo(cx, cy + r);
  context.lineTo(cx - r, cy);
  context.closePath();
}

function star5(context, cx, cy, outer, inner, angle) {
  context.beginPath();
  for (let point = 0; point < 10; point += 1) {
    const radius = point % 2 === 0 ? outer : inner;
    const a = angle + (point * Math.PI) / 5 - Math.PI / 2;
    const x = cx + Math.cos(a) * radius;
    const y = cy + Math.sin(a) * radius;
    if (point === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  }
  context.closePath();
}

function rock(context, cx, cy, r, angle) {
  const radii = [1, 0.72, 0.95, 0.68, 1, 0.78, 0.9];
  context.beginPath();
  for (let point = 0; point < radii.length; point += 1) {
    const a = angle + (point * Math.PI * 2) / radii.length;
    const x = cx + Math.cos(a) * r * radii[point];
    const y = cy + Math.sin(a) * r * radii[point];
    if (point === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  }
  context.closePath();
}

export function createRenderer(canvas, particles) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, ratio: 1 };
  const scoreLabel = cachedLabel('');
  const waveLabel = cachedLabel('');
  const comboLabel = cachedLabel('COMBO ×');
  const finalLabel = cachedLabel('Score ');
  const bestLabel = cachedLabel('Best ');
  const waveBestLabel = cachedLabel('Best wave ');

  // The starfield: fixed positions, sizes, twinkle speeds and phases, from the hash above.
  const stars = [];
  for (let index = 0; index < 120; index += 1) {
    stars.push({
      x: hash(index * 3 + 1) * FIELD.width,
      y: hash(index * 3 + 2) * 600,
      size: 0.6 + hash(index * 3 + 3) * 1.7,
      phase: hash(index * 5 + 1) * Math.PI * 2,
      speed: 0.5 + hash(index * 7 + 2) * 1.6,
    });
  }

  let sky = null;
  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.ratio = ratio;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
    sky = context.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.7, PALETTE.skyBottom);
    sky.addColorStop(1, PALETTE.horizon);
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? weight + ' ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawField(state, now) {
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    for (let index = 0; index < stars.length; index += 1) {
      const star = stars[index];
      const twinkle = 0.5 + 0.5 * Math.sin(now * star.speed + star.phase);
      context.globalAlpha = 0.25 + 0.55 * twinkle;
      context.fillStyle = PALETTE.text;
      context.beginPath();
      context.arc(star.x, star.y, star.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;

    // The harvest line the craft slides along.
    context.strokeStyle = PALETTE.horizon;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(0, FIELD.netY + 4);
    context.lineTo(FIELD.width, FIELD.netY + 4);
    context.stroke();

    const items = state.items;
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      const cx = item.x + item.width / 2;
      const cy = item.y + item.height / 2;
      if (item.kind === KIND_SHARD) {
        // A short fading trail above the shard.
        context.strokeStyle = PALETTE.shard;
        context.globalAlpha = 0.35;
        context.lineWidth = 3;
        context.beginPath();
        context.moveTo(cx, cy - item.height);
        context.lineTo(cx, cy - item.height - item.speed * 0.09);
        context.stroke();
        context.globalAlpha = 1;
        context.shadowColor = PALETTE.shard;
        context.shadowBlur = 14;
        context.fillStyle = PALETTE.shard;
        context.save();
        context.translate(cx, cy);
        context.rotate(item.angle);
        diamond(context, 0, 0, item.width / 2);
        context.fill();
        context.restore();
        context.shadowBlur = 0;
      } else if (item.kind === KIND_SUPERNOVA) {
        context.shadowColor = PALETTE.supernova;
        context.shadowBlur = 22;
        context.fillStyle = PALETTE.supernova;
        star5(context, cx, cy, item.width / 2 + 4, item.width / 4, item.angle);
        context.fill();
        context.shadowBlur = 0;
        context.fillStyle = '#fff8e0';
        star5(context, cx, cy, item.width / 4, item.width / 8, item.angle);
        context.fill();
      } else if (item.kind === KIND_DEBRIS) {
        context.shadowColor = PALETTE.debris;
        context.shadowBlur = 12;
        context.fillStyle = PALETTE.debris;
        rock(context, cx, cy, item.width / 2, item.angle);
        context.fill();
        context.shadowBlur = 0;
        context.fillStyle = '#ffd9d9';
        context.beginPath();
        context.arc(cx - item.width / 6, cy - item.width / 6, Math.max(2, item.width / 10), 0, Math.PI * 2);
        context.fill();
      }
    }

    drawCraft(state.craft, now);

    if (state.pulseFlash > 0) {
      const cx = state.craft.x + state.craft.width / 2;
      const cy = state.craft.y + state.craft.height / 2;
      const radius = (1 - state.pulseFlash) * PULSE.radius;
      context.globalAlpha = state.pulseFlash * 0.8;
      context.strokeStyle = PALETTE.shard;
      context.lineWidth = 4;
      context.beginPath();
      context.arc(cx, cy, radius, 0, Math.PI * 2);
      context.stroke();
      context.globalAlpha = state.pulseFlash * 0.25;
      context.fillStyle = PALETTE.shard;
      context.beginPath();
      context.arc(cx, cy, radius, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 1;
    }

    particles.draw(context);
  }

  function drawCraft(craft, now) {
    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    if (craft.invulnerable > 0 && Math.floor(craft.invulnerable * 10) % 2 === 0) return;
    const cx = craft.x + craft.width / 2;
    const cy = craft.y + craft.height / 2;
    context.save();
    context.translate(cx, cy);
    // Thruster flame, flickering with time.
    const flame = 9 + Math.sin(now * 31) * 3;
    context.fillStyle = PALETTE.craftTrim;
    context.beginPath();
    context.moveTo(-6, CRAFT.height / 2 - 2);
    context.lineTo(0, CRAFT.height / 2 + flame);
    context.lineTo(6, CRAFT.height / 2 - 2);
    context.closePath();
    context.fill();
    // The hull: a sleek dart pointing up, magenta with a gold trim.
    context.shadowColor = PALETTE.craft;
    context.shadowBlur = 16;
    context.fillStyle = PALETTE.craft;
    context.beginPath();
    context.moveTo(0, -CRAFT.height / 2);
    context.lineTo(CRAFT.width / 2, CRAFT.height / 2 - 4);
    context.lineTo(CRAFT.width / 4, CRAFT.height / 2 - 10);
    context.lineTo(-CRAFT.width / 4, CRAFT.height / 2 - 10);
    context.lineTo(-CRAFT.width / 2, CRAFT.height / 2 - 4);
    context.closePath();
    context.fill();
    context.shadowBlur = 0;
    // The cargo net: two arms and a shallow curve that catches what falls.
    context.strokeStyle = PALETTE.craftTrim;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(-CRAFT.width / 2 - 6, -CRAFT.height / 2 + 8);
    context.lineTo(-CRAFT.width / 2 + 2, -CRAFT.height / 2 - 8);
    context.moveTo(CRAFT.width / 2 + 6, -CRAFT.height / 2 + 8);
    context.lineTo(CRAFT.width / 2 - 2, -CRAFT.height / 2 - 8);
    context.stroke();
    context.strokeStyle = PALETTE.craft;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-CRAFT.width / 2 + 2, -CRAFT.height / 2 - 8);
    context.quadraticCurveTo(0, -CRAFT.height / 2 + 4, CRAFT.width / 2 - 2, -CRAFT.height / 2 - 8);
    context.stroke();
    // The cockpit light.
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(0, -2, 3.5, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    // Score, top centre: the label small, the number large.
    text('SCORE', FIELD.width / 2, 12, 14, PALETTE.muted, 'center');
    text(scoreLabel(state.score), FIELD.width / 2, 28, 36, PALETTE.text, 'center', '700');
    // Hulls, top left: the label and a little ship per hull left.
    text('HULL', 24, 12, 14, PALETTE.muted, 'left');
    for (let hull = 0; hull < HULLS; hull += 1) {
      const x = 24 + hull * (HULL_SIZE + HULL_GAP);
      const y = 40;
      context.fillStyle = hull < state.hulls ? PALETTE.craft : '#2a3040';
      context.beginPath();
      context.moveTo(x + HULL_SIZE / 2, y);
      context.lineTo(x + HULL_SIZE, y + HULL_SIZE);
      context.lineTo(x, y + HULL_SIZE);
      context.closePath();
      context.fill();
    }
    // Pulse charges, under the hulls.
    text('PULSE', 24, 62, 14, PALETTE.muted, 'left');
    for (let charge = 0; charge < PULSE.max; charge += 1) {
      const x = 30 + charge * 22;
      const y = 88;
      context.fillStyle = charge < state.pulses ? PALETTE.shard : '#2a3040';
      context.beginPath();
      context.arc(x, y, 6, 0, Math.PI * 2);
      context.fill();
    }
    // Wave, top right.
    text('WAVE', FIELD.width - 24, 12, 14, PALETTE.muted, 'right');
    text(waveLabel(state.wave), FIELD.width - 24, 28, 36, PALETTE.text, 'right', '700');
    // Combo, under the score, gold when it is above one.
    if (state.combo > 1) {
      text(comboLabel(state.combo), FIELD.width / 2, 70, 20, PALETTE.gold, 'center', '700');
    }
    // Wave banner, fading in the centre when a wave starts.
    if (state.banner > 0) {
      const alpha = Math.min(1, state.banner / 1.2);
      context.globalAlpha = alpha;
      text(`WAVE ${state.bannerWave}`, FIELD.width / 2, 250, 44, PALETTE.text, 'center', '700');
      text(WAVE_NAMES[(state.bannerWave - 1) % WAVE_NAMES.length], FIELD.width / 2, 300, 22, PALETTE.gold, 'center');
      context.globalAlpha = 1;
    }
    // The controls, small and muted along the bottom.
    text('Move with ← → or the mouse · Space fires the pulse · P pauses · M mutes', FIELD.width / 2, FIELD.height - 22, 15, PALETTE.muted, 'center');
  }

  function drawPanel(title, lines, prompt, accent) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = accent || PALETTE.shard;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 52, PALETTE.text, 'center', '800');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.gold, 'center');
  }

  const TITLE_LINES = [
    'Harvest the falling stars. Dodge the void debris.',
    'Catch shards to build your combo — a missed shard resets it.',
    'A golden supernova refills your pulse. Space fires it.',
    'Move with ← → or the mouse · P pauses · M mutes',
    '',
  ];
  const PAUSED_LINES = ['The stars will wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, bestWave) {
    const now = performance.now() / 1000;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    // Screen shake after a hit: a small wobble that dies with state.shake.
    const shakeX = state.shake > 0 ? Math.sin(now * 47) * state.shake * 9 : 0;
    const shakeY = state.shake > 0 ? Math.cos(now * 39) * state.shake * 9 : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawField(state, now);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = bestLabel(best);
      drawPanel('EMBERLINE', TITLE_LINES, 'Press Space or click to start', PALETTE.shard);
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('PAUSED', PAUSED_LINES, 'Press P to resume', PALETTE.muted);
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = bestLabel(best);
      OVER_LINES[2] = waveBestLabel(bestWave);
      drawPanel('GAME OVER', OVER_LINES, 'Press Space or click to play again', PALETTE.debris);
    }
  }

  /** The pointer's client x in field coordinates, for steering the craft with the mouse. */
  function toFieldX(clientX) {
    return (clientX * view.ratio - view.x) / view.scale;
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toFieldX };
}
