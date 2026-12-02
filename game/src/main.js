// Starfall Courier — startup and main loop.
// One frame: take the input actions exactly once, share them between the
// screen handling and the world step, advance the world in fixed 1/60 steps,
// then draw. Screenshot mode (?shot=) stages a scene instead of playing.
import {
  CONFIG,
  SCREEN_TITLE,
  SCREEN_PLAY,
  SCREEN_PAUSED,
  SCREEN_OVER,
  EVENT_HIT,
  EVENT_SHARD,
  EVENT_KILL,
  EVENT_OVER,
  EVENT_WAVE,
  EVENT_GRAZE,
  EVENT_SHIELD,
  EVENT_POWER,
  EVENT_DASH,
  EVENT_SHOOT,
} from './config.js';
import { createRandom } from './random.js';
import {
  createInput,
  ACTION_CONFIRM,
  ACTION_PAUSE,
  ACTION_MUTE,
  ACTION_DASH,
  ACTION_RESTART,
} from './input.js';
import { createAudio } from './audio.js';
import { createWorld } from './world.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') || '', 10);
const seed = Number.isFinite(seedParam) ? seedParam : (Date.now() % 2147483647);
const shotName = params.get('shot') || '';

const random = createRandom(seed);
const world = createWorld(random);
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();

let screen = SCREEN_TITLE;
let best = 0;
try {
  best = Number.parseInt(window.localStorage.getItem(CONFIG.BEST_KEY) || '0', 10) || 0;
} catch {
  best = 0;
}
let time = 0;

function saveBest() {
  if (world.state.score > best) {
    best = world.state.score;
    try {
      window.localStorage.setItem(CONFIG.BEST_KEY, String(best));
    } catch {
      // Best score is a nicety; a blocked localStorage must not break play.
    }
  }
}

function startGame() {
  world.reset();
  screen = SCREEN_PLAY;
  audio.unlock();
}

function playSounds(events) {
  if (events & EVENT_SHOOT) audio.shoot();
  if (events & EVENT_KILL) audio.explosion(false);
  if (events & EVENT_HIT) audio.hit();
  if (events & EVENT_SHARD) audio.shard(world.state.combo);
  if (events & EVENT_GRAZE) audio.graze();
  if (events & EVENT_DASH) audio.dash();
  if (events & EVENT_WAVE) audio.wave();
  if (events & EVENT_SHIELD) audio.power();
  if (events & EVENT_POWER) audio.power();
  if (events & EVENT_OVER) audio.gameOver();
}

function announce() {
  if (!statusEl) return;
  const s = world.state;
  if (screen === SCREEN_TITLE) {
    statusEl.textContent = 'Starfall Courier. Press Space to launch.';
  } else if (screen === SCREEN_OVER) {
    statusEl.textContent = `Game over. Final score ${s.score}, wave ${s.wave}.`;
  } else if (screen === SCREEN_PAUSED) {
    statusEl.textContent = `Paused. Score ${s.score}, wave ${s.wave}.`;
  } else {
    statusEl.textContent = `Wave ${s.wave}, score ${s.score}, ${s.ship.lives} lives.`;
  }
}

function debugState() {
  const s = world.state;
  let enemies = 0;
  for (const e of s.enemies) if (e.alive) enemies++;
  return {
    screen,
    score: s.score,
    wave: s.wave,
    lives: s.ship.lives,
    combo: s.combo,
    kills: s.kills,
    shards: s.shards,
    enemies,
  };
}

window.__starfall = { state: debugState };

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(CONFIG.MAX_FRAME_DT, (now - (frame.last || now)) / 1000 || 0);
  frame.last = now;
  time += dt;

  // Take the queued actions exactly once per frame and share them.
  const actions = input.takeActions();
  const steer = input.steer();
  const firing = input.firing();
  const dash = (actions & ACTION_DASH) !== 0;

  if (actions & ACTION_MUTE) {
    audio.toggleMute();
  }

  if (screen === SCREEN_TITLE) {
    world.step(dt, { x: 0, y: 0 }, false, false, true);
    if (actions & ACTION_CONFIRM) {
      startGame();
    }
  } else if (screen === SCREEN_PLAY) {
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
    } else {
      let acc = dt;
      while (acc > 0) {
        const stepDt = Math.min(CONFIG.FIXED_DT, acc);
        const events = world.step(stepDt, steer, firing, dash, false);
        playSounds(events);
        acc -= stepDt;
        if (world.state.over) {
          screen = SCREEN_OVER;
          saveBest();
          break;
        }
      }
    }
  } else if (screen === SCREEN_PAUSED) {
    if (actions & ACTION_PAUSE || actions & ACTION_CONFIRM) {
      screen = SCREEN_PLAY;
    }
  } else if (screen === SCREEN_OVER) {
    if (actions & ACTION_RESTART || actions & ACTION_CONFIRM) {
      startGame();
    }
  }

  renderer.draw(world.state, screen, best, time, audio.isMuted());
  announce();
}

if (shotName) {
  // Screenshot mode: stage the scene, draw two frames, signal readiness.
  renderer.resize();
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  if (staged.best) best = Math.max(best, staged.best);
  if (screen === SCREEN_OVER) saveBest();
  renderer.draw(world.state, screen, best, 1.2, false);
  renderer.draw(world.state, screen, best, 1.2, false);
  window.__shotReady = true;
} else {
  renderer.resize();
  window.addEventListener('resize', () => renderer.resize());
  requestAnimationFrame(frame);
}
