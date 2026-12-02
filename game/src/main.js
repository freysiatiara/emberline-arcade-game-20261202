// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the falling pattern. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, BEST_WAVE_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CATCH, EVENT_HIT, EVENT_OVER, EVENT_SUPERNOVA, EVENT_WAVE } from './world.js';
import { createParticles } from './particles.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_PULSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const particles = createParticles(createRandom(seed ^ 0x9e3779b9));
const renderer = createRenderer(canvas, particles);
const audio = createAudio();

function readNumber(key) {
  try {
    return Number.parseInt(window.localStorage.getItem(key) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveNumber(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world, particles);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, scene.bestWave);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readNumber(BEST_KEY);
  let bestWave = readNumber(BEST_WAVE_KEY);
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    particles.clear();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Three hulls.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveNumber(BEST_KEY, best);
    }
    if (world.state.wave > bestWave) {
      bestWave = world.state.wave;
      saveNumber(BEST_WAVE_KEY, bestWave);
    }
    audio.over();
    announce(`Game over. Score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    const wasPlaying = screen === SCREEN_PLAY;
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    // A click also carries the pulse flag: it fires only when the game was already playing,
    // so the click that starts a game never spends a charge.
    if (actions & ACTION_PULSE && wasPlaying && screen === SCREEN_PLAY) {
      if (world.firePulse()) {
        audio.pulse();
        const cx = world.state.craft.x + world.state.craft.width / 2;
        const cy = world.state.craft.y + world.state.craft.height / 2;
        particles.burst(cx, cy, '#4de8ff', 18, 300, 3);
      }
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, 0, null, true);
      particles.step(STEP);
      return;
    }
    const pointer = input.pointerX();
    const pointerFieldX = pointer === null ? null : renderer.toFieldX(pointer);
    const events = world.step(STEP, input.direction(), pointerFieldX, false);
    particles.step(STEP);
    if (events & EVENT_CATCH) {
      audio.catch(world.state.combo);
      const cx = world.state.craft.x + world.state.craft.width / 2;
      particles.burst(cx, world.state.craft.y, '#4de8ff', 14, 260, 3);
    }
    if (events & EVENT_SUPERNOVA) {
      audio.supernova();
      const cx = world.state.craft.x + world.state.craft.width / 2;
      particles.burst(cx, world.state.craft.y, '#ffd166', 22, 340, 3.5);
    }
    if (events & EVENT_HIT) {
      audio.hit();
      const cx = world.state.craft.x + world.state.craft.width / 2;
      const cy = world.state.craft.y + world.state.craft.height / 2;
      particles.burst(cx, cy, '#ff5a5a', 26, 380, 4);
      announce(world.state.hulls === 1 ? 'Hit. 1 hull left.' : `Hit. ${world.state.hulls} hulls left.`);
    }
    if (events & EVENT_WAVE) audio.wave();
    if (events & EVENT_OVER) endGame();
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
    renderer.draw(world.state, screen, best, bestWave);
  }

  // Leaving the tab pauses a running game rather than letting shards fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // The first gesture unlocks audio; M toggles mute.
  window.addEventListener('keydown', () => audio.unlock());
  canvas.addEventListener('pointerdown', () => audio.unlock());
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyM' && !event.repeat) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
  });

  announce('Emberline. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
