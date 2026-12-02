// Screenshot staging: drive the real game with an autopilot until each
// scene is busy enough to photograph, then hand the frozen state to main.js.
// Every scene runs the actual world rules — nothing here is faked.
import { CONFIG, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './config.js';

const DT = CONFIG.FIXED_DT;

function aliveCount(list) {
  let n = 0;
  for (const item of list) if (item.alive) n++;
  return n;
}

// Autopilot: dodge the nearest threat, otherwise sit under the nearest
// enemy and shoot it. `dangerRadius` tunes how careful it is — the game-over
// scene uses a careless one so the ship eventually dies.
function autopilot(world, dangerRadius) {
  const state = world.state;
  const ship = state.ship;
  let threat = null;
  let threatDist = Infinity;
  for (const e of state.enemies) {
    if (!e.alive) continue;
    const d = Math.hypot(e.x - ship.x, e.y - ship.y);
    if (d < threatDist) { threatDist = d; threat = e; }
  }
  for (const b of state.enemyBullets) {
    if (!b.alive) continue;
    const d = Math.hypot(b.x - ship.x, b.y - ship.y);
    if (d < threatDist) { threatDist = d; threat = b; }
  }
  let steer = { x: 0, y: 0 };
  let dash = false;
  if (threat && threatDist < dangerRadius) {
    // Run directly away from the threat.
    let dx = ship.x - threat.x;
    let dy = ship.y - threat.y;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    steer = { x: dx, y: dy };
    if (threatDist < 70) dash = true;
  } else {
    // No close threat: get under the nearest enemy and shoot.
    let target = null;
    let best = Infinity;
    for (const e of state.enemies) {
      if (!e.alive) continue;
      const d = Math.abs(e.x - ship.x) + Math.abs(e.y - ship.y);
      if (d < best) { best = d; target = e; }
    }
    if (target) {
      const dx = target.x - ship.x;
      steer = {
        x: dx > 12 ? 1 : dx < -12 ? -1 : 0,
        y: ship.y < CONFIG.FIELD_HEIGHT - 110 ? 0.6 : 0,
      };
    } else {
      // Nothing to shoot: chase the nearest shard, else drift home.
      let shard = null;
      let shardBest = Infinity;
      for (const p of state.pickups) {
        if (!p.alive) continue;
        const d = Math.hypot(p.x - ship.x, p.y - ship.y);
        if (d < shardBest) { shardBest = d; shard = p; }
      }
      if (shard) {
        const dx = shard.x - ship.x;
        const dy = shard.y - ship.y;
        const len = Math.hypot(dx, dy) || 1;
        steer = { x: dx / len, y: dy / len };
      } else {
        const dx = CONFIG.FIELD_WIDTH / 2 - ship.x;
        const dy = CONFIG.FIELD_HEIGHT - 110 - ship.y;
        steer = {
          x: dx > 12 ? 1 : dx < -12 ? -1 : 0,
          y: dy > 12 ? 1 : dy < -12 ? -1 : 0,
        };
      }
    }
  }
  return { steer, firing: true, dash };
}

export function stageShot(name, world) {
  const state = world.state;
  if (name === 'start') {
    // Title backdrop: four seconds of harmless drifting rocks.
    for (let i = 0; i < 4 / DT; i++) {
      world.step(DT, { x: 0, y: 0 }, false, false, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }

  world.reset();
  if (name === 'play') {
    // Play until wave 3 with at least 6 enemies on screen (max 90s), so
    // the frame is busy: bullets, explosions and a visible combo.
    for (let i = 0; i < 90 / DT; i++) {
      const { steer, firing, dash } = autopilot(world, 170);
      world.step(DT, steer, firing, dash, false);
      if (state.over) break;
      if (state.wave >= 3 && aliveCount(state.enemies) >= 6) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }

  if (name === 'elite') {
    // Play until an elite is hovering in view (max 240s). While an elite
    // is still falling in, the autopilot holds far to the left so its
    // bullets cannot kill the elite before it reaches its hover height.
    for (let i = 0; i < 240 / DT; i++) {
      const fallingElite = state.enemies.find(
        (e) => e.alive && e.kind === 'elite' && e.y <= 170,
      );
      if (fallingElite) {
        const dx = 180 - state.ship.x;
        const dy = CONFIG.FIELD_HEIGHT - 110 - state.ship.y;
        world.step(
          DT,
          {
            x: dx > 12 ? 1 : dx < -12 ? -1 : 0,
            y: dy > 12 ? 1 : dy < -12 ? -1 : 0,
          },
          true,
          false,
          false,
        );
      } else {
        const { steer, firing, dash } = autopilot(world, 200);
        world.step(DT, steer, firing, dash, false);
      }
      if (state.over) break;
      const elite = state.enemies.find(
        (e) => e.alive && e.kind === 'elite' && e.y > 170,
      );
      if (elite) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }

  if (name === 'end') {
    // Careless autopilot: dodge only inside 90px until the ship dies.
    // If it somehow survives 240s, stop dodging entirely (radius 0, no
    // dash) so the death that the game-over screen shows is real.
    for (let i = 0; i < 240 / DT; i++) {
      const { steer, firing, dash } = autopilot(world, 90);
      world.step(DT, steer, firing, dash, false);
      if (state.over) break;
    }
    if (!state.over) {
      for (let i = 0; i < 360 / DT; i++) {
        const { steer, firing } = autopilot(world, 0);
        world.step(DT, steer, firing, false, false);
        if (state.over) break;
      }
    }
    return { screen: SCREEN_OVER, best: state.score };
  }

  return { screen: SCREEN_TITLE, best: 0 };
}
