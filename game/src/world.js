// Starfall Courier — pure game rules. No drawing, no browser APIs, no
// allocation after startup: every entity lives in a fixed pool and is
// recycled by flipping its `alive` flag.
import {
  CONFIG,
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

const ENEMY_POOL = 48;
const BULLET_POOL = 64;
const ENEMY_BULLET_POOL = 32;
const PICKUP_POOL = 24;
const PARTICLE_POOL = 240;
const FLOATER_POOL = 16;

function makeEnemy() {
  return {
    alive: false, kind: 'rockSmall', x: 0, y: 0, vx: 0, vy: 0,
    hp: 1, radius: 18, score: 30, t: 0, phase: 0, baseX: 0,
    fireTimer: 0, grazed: false, spin: 0, spinSpeed: 0,
  };
}

function makeBullet() {
  return { alive: false, x: 0, y: 0, vx: 0, vy: 0, radius: 5 };
}

function makePickup() {
  return { alive: false, kind: 'shard', x: 0, y: 0, vy: 130, t: 0 };
}

function makeParticle() {
  return { alive: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, color: '#ffffff' };
}

function makeFloater() {
  return { alive: false, x: 0, y: 0, text: '', life: 0, maxLife: 1, color: '#ffffff' };
}

export function createWorld(random) {
  const enemies = [];
  const bullets = [];
  const enemyBullets = [];
  const pickups = [];
  const particles = [];
  const floaters = [];
  for (let i = 0; i < ENEMY_POOL; i++) enemies.push(makeEnemy());
  for (let i = 0; i < BULLET_POOL; i++) bullets.push(makeBullet());
  for (let i = 0; i < ENEMY_BULLET_POOL; i++) enemyBullets.push(makeBullet());
  for (let i = 0; i < PICKUP_POOL; i++) pickups.push(makePickup());
  for (let i = 0; i < PARTICLE_POOL; i++) particles.push(makeParticle());
  for (let i = 0; i < FLOATER_POOL; i++) floaters.push(makeFloater());

  const state = {
    time: 0,
    score: 0,
    best: 0,
    combo: 0,
    comboTimer: 0,
    kills: 0,
    shards: 0,
    grazes: 0,
    wave: 1,
    waveState: 'rest',
    restTimer: CONFIG.WAVE_REST,
    spawnQueue: [],
    spawnTimer: 0,
    over: false,
    hitStop: 0,
    shake: 0,
    harmlessTimer: 0,
    ship: {
      x: CONFIG.FIELD_WIDTH / 2,
      y: CONFIG.FIELD_HEIGHT - 110,
      lives: CONFIG.START_LIVES,
      invincible: 0,
      shield: false,
      dashTime: 0,
      dashCooldown: 0,
      overload: 0,
      fireTimer: 0,
      dirX: 0,
      dirY: -1,
      trail: 0,
    },
    enemies,
    bullets,
    enemyBullets,
    pickups,
    particles,
    floaters,
  };

  function multiplier() {
    return Math.min(
      CONFIG.MAX_MULTIPLIER,
      1 + Math.floor(state.combo / CONFIG.COMBO_PER_MULTIPLIER),
    );
  }

  function addScore(base, x, y, color) {
    const gained = base * multiplier();
    state.score += gained;
    state.combo += 1;
    state.comboTimer = CONFIG.COMBO_WINDOW;
    addFloater(x, y, `+${gained}`, color || '#ffe94d');
    return gained;
  }

  function addFloater(x, y, text, color) {
    for (const f of floaters) {
      if (!f.alive) {
        f.alive = true;
        f.x = x;
        f.y = y;
        f.text = text;
        f.life = 0.9;
        f.maxLife = 0.9;
        f.color = color;
        return;
      }
    }
  }

  function burst(x, y, color, count, speed) {
    let made = 0;
    for (const p of particles) {
      if (made >= count) break;
      if (p.alive) continue;
      p.alive = true;
      p.x = x;
      p.y = y;
      const angle = random() * Math.PI * 2;
      const v = speed * (0.3 + random() * 0.7);
      p.vx = Math.cos(angle) * v;
      p.vy = Math.sin(angle) * v;
      p.life = 0.4 + random() * 0.4;
      p.maxLife = p.life;
      p.size = 2 + random() * 3;
      p.color = color;
      made++;
    }
  }

  function spawnEnemy(kind, x) {
    for (const e of enemies) {
      if (e.alive) continue;
      const def = CONFIG.ENEMIES[kind];
      e.alive = true;
      e.kind = kind;
      e.x = x !== undefined ? x : 60 + random() * (CONFIG.FIELD_WIDTH - 120);
      e.y = -def.radius - random() * 40;
      e.hp = def.hp;
      e.radius = def.radius;
      e.score = def.score;
      const speedBonus = Math.min(
        CONFIG.WAVE_SPEED_MAX_BONUS,
        (state.wave - 1) * CONFIG.WAVE_SPEED_PER_WAVE,
      );
      e.vy = def.speed + speedBonus;
      e.vx = kind === 'rockBig' || kind === 'rockSmall'
        ? (random() - 0.5) * 50
        : 0;
      e.t = 0;
      e.phase = random() * Math.PI * 2;
      e.baseX = e.x;
      e.fireTimer = 1 + random();
      e.grazed = false;
      e.spin = random() * Math.PI * 2;
      e.spinSpeed = (kind === 'rockSmall' ? 3 : 1.2) * (random() < 0.5 ? -1 : 1);
      return e;
    }
    return null;
  }

  function buildWave(n) {
    const queue = [];
    const rocks = CONFIG.WAVE_BASE_ROCKS + CONFIG.WAVE_ROCKS_PER_WAVE * (n - 1);
    for (let i = 0; i < rocks; i++) {
      queue.push(random() < 0.35 ? 'rockBig' : 'rockSmall');
    }
    if (n >= CONFIG.WAVE_WEAVER_FROM) {
      for (let i = 0; i < n - 1; i++) queue.push('weaver');
    }
    if (n >= CONFIG.WAVE_SHOOTER_FROM) {
      for (let i = 0; i < n - 2; i++) queue.push('shooter');
    }
    if (n % CONFIG.WAVE_ELITE_EVERY === 0) queue.push('elite');
    // Shuffle so the wave never arrives in a predictable order.
    for (let i = queue.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      const tmp = queue[i];
      queue[i] = queue[j];
      queue[j] = tmp;
    }
    return queue;
  }

  function startWave(n) {
    state.wave = n;
    state.spawnQueue = buildWave(n);
    state.spawnTimer = 0;
    state.waveState = 'spawning';
  }

  function spawnPickup(kind, x, y) {
    for (const p of pickups) {
      if (p.alive) continue;
      p.alive = true;
      p.kind = kind;
      p.x = x;
      p.y = y;
      p.vy = CONFIG.SHARD_SPEED;
      p.t = 0;
      return;
    }
  }

  function dropLoot(enemy) {
    if (enemy.kind === 'elite') {
      spawnPickup('life', enemy.x, enemy.y);
      spawnPickup('shard', enemy.x - 36, enemy.y);
      spawnPickup('shard', enemy.x + 36, enemy.y);
      return;
    }
    if (random() >= CONFIG.DROP_CHANCE) return;
    const roll = random();
    if (roll < 0.06) spawnPickup('life', enemy.x, enemy.y);
    else if (roll < 0.22) spawnPickup('shield', enemy.x, enemy.y);
    else if (roll < 0.34) spawnPickup('overload', enemy.x, enemy.y);
    else spawnPickup('shard', enemy.x, enemy.y);
  }

  function killEnemy(enemy, events) {
    enemy.alive = false;
    state.kills += 1;
    const def = CONFIG.ENEMIES[enemy.kind];
    burst(enemy.x, enemy.y, def.color, enemy.kind === 'elite' ? 36 : 16, enemy.kind === 'elite' ? 320 : 220);
    burst(enemy.x, enemy.y, '#ffffff', 6, 140);
    addScore(enemy.score, enemy.x, enemy.y, '#ffe94d');
    dropLoot(enemy);
    state.hitStop = CONFIG.HIT_STOP;
    return events | EVENT_KILL;
  }

  function fireBullet(x, y, vx, vy, pool, radius) {
    for (const b of pool) {
      if (b.alive) continue;
      b.alive = true;
      b.x = x;
      b.y = y;
      b.vx = vx;
      b.vy = vy;
      b.radius = radius;
      return;
    }
  }

  function playerFire() {
    const ship = state.ship;
    const spread = ship.overload > 0;
    fireBullet(ship.x, ship.y - 20, 0, -CONFIG.BULLET_SPEED, bullets, CONFIG.BULLET_RADIUS);
    if (spread) {
      fireBullet(ship.x - 12, ship.y - 12, -90, -CONFIG.BULLET_SPEED, bullets, CONFIG.BULLET_RADIUS);
      fireBullet(ship.x + 12, ship.y - 12, 90, -CONFIG.BULLET_SPEED, bullets, CONFIG.BULLET_RADIUS);
    }
  }

  function damageShip(events) {
    const ship = state.ship;
    if (ship.invincible > 0 || ship.dashTime > 0) return events;
    if (ship.shield) {
      ship.shield = false;
      ship.invincible = CONFIG.INVINCIBLE_TIME;
      state.shake = CONFIG.SHAKE;
      burst(ship.x, ship.y, '#6ee7ff', 18, 240);
      return events | EVENT_SHIELD;
    }
    ship.lives -= 1;
    ship.invincible = CONFIG.INVINCIBLE_TIME;
    state.shake = CONFIG.SHAKE;
    burst(ship.x, ship.y, CONFIG.COLORS.ship, 26, 300);
    if (ship.lives <= 0) {
      state.over = true;
      return events | EVENT_HIT | EVENT_OVER;
    }
    return events | EVENT_HIT;
  }

  function reset() {
    state.time = 0;
    state.score = 0;
    state.combo = 0;
    state.comboTimer = 0;
    state.kills = 0;
    state.shards = 0;
    state.grazes = 0;
    state.wave = 1;
    state.waveState = 'rest';
    state.restTimer = CONFIG.WAVE_REST;
    state.spawnQueue = [];
    state.spawnTimer = 0;
    state.over = false;
    state.hitStop = 0;
    state.shake = 0;
    state.harmlessTimer = 0;
    const ship = state.ship;
    ship.x = CONFIG.FIELD_WIDTH / 2;
    ship.y = CONFIG.FIELD_HEIGHT - 110;
    ship.lives = CONFIG.START_LIVES;
    ship.invincible = 0;
    ship.shield = false;
    ship.dashTime = 0;
    ship.dashCooldown = 0;
    ship.overload = 0;
    ship.fireTimer = 0;
    ship.dirX = 0;
    ship.dirY = -1;
    for (const list of [enemies, bullets, enemyBullets, pickups, particles, floaters]) {
      for (const item of list) item.alive = false;
    }
  }

  function step(dt, steer, firing, dash, harmless) {
    let events = 0;
    state.time += dt;

    if (harmless) {
      // Title-screen backdrop: rocks drift down, nothing collides or scores.
      state.harmlessTimer -= dt;
      if (state.harmlessTimer <= 0) {
        state.harmlessTimer = 0.7;
        spawnEnemy(random() < 0.4 ? 'rockBig' : 'rockSmall');
      }
      for (const e of enemies) {
        if (!e.alive) continue;
        e.t += dt;
        e.y += e.vy * dt;
        e.x += e.vx * dt;
        e.spin += e.spinSpeed * dt;
        if (e.x < e.radius) { e.x = e.radius; e.vx = Math.abs(e.vx); }
        if (e.x > CONFIG.FIELD_WIDTH - e.radius) { e.x = CONFIG.FIELD_WIDTH - e.radius; e.vx = -Math.abs(e.vx); }
        if (e.y > CONFIG.FIELD_HEIGHT + 60) e.alive = false;
      }
      updateParticles(dt);
      return events;
    }

    if (state.over) {
      updateParticles(dt);
      return events;
    }

    if (state.hitStop > 0) {
      state.hitStop -= dt;
      return events;
    }

    const ship = state.ship;

    // --- Combo decay.
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }

    // --- Wave flow.
    if (state.waveState === 'rest') {
      state.restTimer -= dt;
      if (state.restTimer <= 0) {
        startWave(state.wave);
        events |= EVENT_WAVE;
      }
    } else if (state.waveState === 'spawning') {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0 && state.spawnQueue.length > 0) {
        const kind = state.spawnQueue.shift();
        if (kind === 'elite') {
          spawnEnemy('elite', CONFIG.FIELD_WIDTH / 2);
        } else {
          spawnEnemy(kind);
        }
        const interval = Math.max(
          CONFIG.WAVE_SPAWN_INTERVAL_MIN,
          CONFIG.WAVE_SPAWN_INTERVAL -
            (state.wave - 1) * CONFIG.WAVE_SPAWN_INTERVAL_STEP,
        );
        state.spawnTimer = interval;
      }
      if (state.spawnQueue.length === 0 && !enemies.some((e) => e.alive)) {
        state.waveState = 'rest';
        state.restTimer = CONFIG.WAVE_REST;
        state.score += CONFIG.WAVE_CLEAR_SCORE * state.wave;
        addFloater(CONFIG.FIELD_WIDTH / 2, 300, `WAVE ${state.wave} CLEAR +${CONFIG.WAVE_CLEAR_SCORE * state.wave}`, '#2effc4');
        state.wave += 1;
      }
    }

    // --- Ship movement and dash.
    if (ship.dashCooldown > 0) ship.dashCooldown -= dt;
    if (ship.invincible > 0) ship.invincible -= dt;
    if (ship.overload > 0) ship.overload -= dt;

    let mx = steer.x;
    let my = steer.y;
    const len = Math.hypot(mx, my);
    if (len > 0) {
      mx /= len;
      my /= len;
      ship.dirX = mx;
      ship.dirY = my;
    }
    if (dash && ship.dashCooldown <= 0 && ship.dashTime <= 0) {
      ship.dashTime = CONFIG.DASH_TIME;
      ship.dashCooldown = CONFIG.DASH_COOLDOWN;
      events |= EVENT_DASH;
      burst(ship.x, ship.y + 14, '#2effc4', 10, 160);
    }
    if (ship.dashTime > 0) {
      ship.dashTime -= dt;
      ship.x += ship.dirX * CONFIG.DASH_SPEED * dt;
      ship.y += ship.dirY * CONFIG.DASH_SPEED * dt;
    } else {
      ship.x += mx * CONFIG.SHIP_SPEED * dt;
      ship.y += my * CONFIG.SHIP_SPEED * dt;
    }
    ship.x = Math.max(20, Math.min(CONFIG.FIELD_WIDTH - 20, ship.x));
    ship.y = Math.max(20, Math.min(CONFIG.FIELD_HEIGHT - 20, ship.y));

    // --- Player fire.
    ship.fireTimer -= dt;
    if (firing && ship.fireTimer <= 0) {
      playerFire();
      ship.fireTimer = ship.overload > 0
        ? CONFIG.FIRE_INTERVAL * 0.45
        : CONFIG.FIRE_INTERVAL;
      events |= EVENT_SHOOT;
    }

    // --- Bullets.
    for (const b of bullets) {
      if (!b.alive) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -20 || b.x < -20 || b.x > CONFIG.FIELD_WIDTH + 20) b.alive = false;
    }

    // --- Enemies.
    for (const e of enemies) {
      if (!e.alive) continue;
      e.t += dt;
      e.spin += e.spinSpeed * dt;
      if (e.kind === 'rockBig' || e.kind === 'rockSmall') {
        e.y += e.vy * dt;
        e.x += e.vx * dt;
        if (e.x < e.radius) { e.x = e.radius; e.vx = Math.abs(e.vx); }
        if (e.x > CONFIG.FIELD_WIDTH - e.radius) { e.x = CONFIG.FIELD_WIDTH - e.radius; e.vx = -Math.abs(e.vx); }
      } else if (e.kind === 'weaver') {
        e.y += e.vy * dt;
        e.x = e.baseX + Math.sin(e.t * 2.4 + e.phase) * 130;
        e.x = Math.max(e.radius, Math.min(CONFIG.FIELD_WIDTH - e.radius, e.x));
      } else if (e.kind === 'shooter') {
        if (e.y < CONFIG.SHOOTER_HOVER_Y) {
          e.y += e.vy * dt;
        } else {
          e.x = e.baseX + Math.sin(e.t * 1.6 + e.phase) * 90;
          e.x = Math.max(e.radius, Math.min(CONFIG.FIELD_WIDTH - e.radius, e.x));
          e.fireTimer -= dt;
          if (e.fireTimer <= 0) {
            e.fireTimer = CONFIG.SHOOTER_FIRE_INTERVAL;
            const dx = ship.x - e.x;
            const dy = ship.y - e.y;
            const d = Math.hypot(dx, dy) || 1;
            fireBullet(e.x, e.y + e.radius, (dx / d) * CONFIG.ENEMY_BULLET_SPEED, (dy / d) * CONFIG.ENEMY_BULLET_SPEED, enemyBullets, CONFIG.ENEMY_BULLET_RADIUS);
          }
        }
      } else if (e.kind === 'elite') {
        if (e.y < CONFIG.ELITE_HOVER_Y) {
          e.y += e.vy * dt;
        } else {
          e.x = CONFIG.FIELD_WIDTH / 2 + Math.sin(e.t * 1.1 + e.phase) * 220;
          e.fireTimer -= dt;
          if (e.fireTimer <= 0) {
            e.fireTimer = CONFIG.ELITE_FIRE_INTERVAL;
            const dx = ship.x - e.x;
            const dy = ship.y - e.y;
            const d = Math.hypot(dx, dy) || 1;
            fireBullet(e.x, e.y + e.radius, (dx / d) * CONFIG.ELITE_BULLET_SPEED, (dy / d) * CONFIG.ELITE_BULLET_SPEED, enemyBullets, CONFIG.ENEMY_BULLET_RADIUS);
            fireBullet(e.x - 30, e.y + 20, -0.45 * CONFIG.ELITE_BULLET_SPEED, 0.89 * CONFIG.ELITE_BULLET_SPEED, enemyBullets, CONFIG.ENEMY_BULLET_RADIUS);
            fireBullet(e.x + 30, e.y + 20, 0.45 * CONFIG.ELITE_BULLET_SPEED, 0.89 * CONFIG.ELITE_BULLET_SPEED, enemyBullets, CONFIG.ENEMY_BULLET_RADIUS);
          }
        }
      }
      if (e.y > CONFIG.FIELD_HEIGHT + 80) e.alive = false;

      // Graze: close pass without a hit pays for the risk.
      if (!e.grazed && ship.invincible <= 0) {
        const dx = e.x - ship.x;
        const dy = e.y - ship.y;
        const d = Math.hypot(dx, dy);
        if (d < e.radius + CONFIG.SHIP_RADIUS + CONFIG.GRAZE_DISTANCE && d > e.radius + CONFIG.SHIP_RADIUS) {
          e.grazed = true;
          state.grazes += 1;
          state.score += CONFIG.GRAZE_SCORE;
          state.combo += 1;
          state.comboTimer = CONFIG.COMBO_WINDOW;
          addFloater(ship.x, ship.y - 28, `GRAZE +${CONFIG.GRAZE_SCORE}`, '#8fd8ff');
          events |= EVENT_GRAZE;
        }
      }
    }

    // --- Enemy bullets.
    for (const b of enemyBullets) {
      if (!b.alive) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -20 || b.y > CONFIG.FIELD_HEIGHT + 20 || b.x < -20 || b.x > CONFIG.FIELD_WIDTH + 20) {
        b.alive = false;
      }
    }

    // --- Pickups.
    for (const p of pickups) {
      if (!p.alive) continue;
      p.t += dt;
      p.y += p.vy * dt;
      if (p.y > CONFIG.FIELD_HEIGHT + 30) p.alive = false;
    }

    // --- Bullet vs enemy.
    for (const b of bullets) {
      if (!b.alive) continue;
      for (const e of enemies) {
        if (!e.alive) continue;
        const dx = b.x - e.x;
        const dy = b.y - e.y;
        const rr = b.radius + e.radius;
        if (dx * dx + dy * dy < rr * rr) {
          b.alive = false;
          e.hp -= 1;
          burst(b.x, b.y, '#ffe94d', 3, 120);
          if (e.hp <= 0) events = killEnemy(e, events);
          break;
        }
      }
    }

    // --- Ship vs enemy.
    if (ship.invincible <= 0 && ship.dashTime <= 0) {
      for (const e of enemies) {
        if (!e.alive) continue;
        const dx = e.x - ship.x;
        const dy = e.y - ship.y;
        const rr = e.radius + CONFIG.SHIP_RADIUS;
        if (dx * dx + dy * dy < rr * rr) {
          events = killEnemy(e, events);
          events = damageShip(events);
          break;
        }
      }
    }

    // --- Ship vs enemy bullets.
    if (ship.invincible <= 0 && ship.dashTime <= 0) {
      for (const b of enemyBullets) {
        if (!b.alive) continue;
        const dx = b.x - ship.x;
        const dy = b.y - ship.y;
        const rr = b.radius + CONFIG.SHIP_RADIUS;
        if (dx * dx + dy * dy < rr * rr) {
          b.alive = false;
          events = damageShip(events);
          break;
        }
      }
    }

    // --- Ship vs pickups.
    for (const p of pickups) {
      if (!p.alive) continue;
      const dx = p.x - ship.x;
      const dy = p.y - ship.y;
      const rr = CONFIG.SHARD_RADIUS + 14 + CONFIG.SHIP_RADIUS;
      if (dx * dx + dy * dy < rr * rr) {
        p.alive = false;
        if (p.kind === 'shard') {
          state.shards += 1;
          addScore(CONFIG.SHARD_SCORE, p.x, p.y, '#8fd8ff');
          events |= EVENT_SHARD;
        } else if (p.kind === 'life') {
          ship.lives = Math.min(CONFIG.MAX_LIVES, ship.lives + 1);
          addFloater(p.x, p.y, '+1 LIFE', '#ff7ad9');
          events |= EVENT_POWER;
        } else if (p.kind === 'shield') {
          ship.shield = true;
          addFloater(p.x, p.y, 'SHIELD', '#6ee7ff');
          events |= EVENT_SHIELD;
        } else if (p.kind === 'overload') {
          ship.overload = CONFIG.OVERLOAD_TIME;
          addFloater(p.x, p.y, 'OVERLOAD!', '#ffe94d');
          events |= EVENT_POWER;
        }
      }
    }

    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 40);
    updateParticles(dt);
    return events;
  }

  function updateParticles(dt) {
    for (const p of particles) {
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) { p.alive = false; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      p.vy *= 0.98;
    }
    for (const f of floaters) {
      if (!f.alive) continue;
      f.life -= dt;
      if (f.life <= 0) { f.alive = false; continue; }
      f.y -= 40 * dt;
    }
  }

  return { state, reset, step, multiplier };
}
