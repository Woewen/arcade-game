// Starfall Courier — tuning numbers and palette.
// Every balance value lives here so the rest of the game only reads constants.
export const CONFIG = {
  FIELD_WIDTH: 1280,
  FIELD_HEIGHT: 720,
  FIXED_DT: 1 / 60,
  MAX_FRAME_DT: 0.25,

  // Player ship.
  SHIP_SPEED: 420,
  SHIP_RADIUS: 16,
  DASH_SPEED: 980,
  DASH_TIME: 0.22,
  DASH_COOLDOWN: 2.4,
  INVINCIBLE_TIME: 1.6,
  START_LIVES: 3,
  MAX_LIVES: 5,

  // Shooting.
  FIRE_INTERVAL: 0.16,
  BULLET_SPEED: 780,
  BULLET_RADIUS: 5,
  OVERLOAD_TIME: 6,

  // Enemies: radius, hp, speed, score, colour.
  ENEMIES: {
    rockBig: { radius: 34, hp: 3, speed: 95, score: 50, color: '#b08954' },
    rockSmall: { radius: 18, hp: 1, speed: 190, score: 30, color: '#c99a5e' },
    weaver: { radius: 20, hp: 2, speed: 150, score: 80, color: '#ff4fd8' },
    shooter: { radius: 22, hp: 2, speed: 70, score: 120, color: '#ff8c2e' },
    elite: { radius: 52, hp: 14, speed: 55, score: 500, color: '#ff2e4d' },
  },
  ENEMY_BULLET_SPEED: 260,
  ENEMY_BULLET_RADIUS: 8,
  ELITE_BULLET_SPEED: 300,
  ELITE_HOVER_Y: 190,
  SHOOTER_HOVER_Y: 130,
  SHOOTER_FIRE_INTERVAL: 2.1,
  ELITE_FIRE_INTERVAL: 1.4,

  // Pickups and scoring.
  SHARD_RADIUS: 11,
  SHARD_SPEED: 130,
  SHARD_SCORE: 25,
  GRAZE_DISTANCE: 30,
  GRAZE_SCORE: 15,
  COMBO_WINDOW: 3,
  COMBO_PER_MULTIPLIER: 8,
  MAX_MULTIPLIER: 5,
  WAVE_CLEAR_SCORE: 100,

  // Waves.
  WAVE_REST: 2.5,
  WAVE_BASE_ROCKS: 6,
  WAVE_ROCKS_PER_WAVE: 2,
  WAVE_WEAVER_FROM: 2,
  WAVE_SHOOTER_FROM: 3,
  WAVE_ELITE_EVERY: 5,
  WAVE_SPAWN_INTERVAL: 0.55,
  WAVE_SPAWN_INTERVAL_STEP: 0.03,
  WAVE_SPAWN_INTERVAL_MIN: 0.22,
  WAVE_SPEED_PER_WAVE: 12,
  WAVE_SPEED_MAX_BONUS: 120,
  DROP_CHANCE: 0.22,

  // Feel.
  MAX_PARTICLES: 240,
  HIT_STOP: 0.06,
  SHAKE: 10,

  BEST_KEY: 'starfall-courier.best',

  COLORS: {
    background: '#050816',
    ship: '#2effc4',
    bullet: '#ffe94d',
    enemyBullet: '#ff7ad9',
    shard: '#8fd8ff',
    text: '#eaf6ff',
    dimText: '#9fb4c8',
    accent: '#2effc4',
    danger: '#ff2e4d',
  },
};

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

// Event bit flags returned by world.step() so main.js can play sounds.
export const EVENT_HIT = 1 << 0;
export const EVENT_SHARD = 1 << 1;
export const EVENT_KILL = 1 << 2;
export const EVENT_OVER = 1 << 3;
export const EVENT_WAVE = 1 << 4;
export const EVENT_GRAZE = 1 << 5;
export const EVENT_SHIELD = 1 << 6;
export const EVENT_POWER = 1 << 7;
export const EVENT_DASH = 1 << 8;
export const EVENT_SHOOT = 1 << 9;
