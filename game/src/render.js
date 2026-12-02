// Starfall Courier — canvas drawing. One job: turn a world state into a
// frame. Reads the state, draws the starfield, entities, HUD and the four
// screens (title / play / paused / game over).
import { CONFIG, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER } from './config.js';

function makeStars(random) {
  const stars = [];
  for (let i = 0; i < 130; i++) {
    stars.push({
      x: random() * CONFIG.FIELD_WIDTH,
      y: random() * CONFIG.FIELD_HEIGHT,
      r: 0.6 + random() * 1.8,
      phase: random() * Math.PI * 2,
      speed: 0.6 + random() * 2.2,
    });
  }
  return stars;
}

function makeNebulae() {
  return [
    { x: 220, y: 150, r: 260, color: 'rgba(46, 80, 180, 0.20)' },
    { x: 1050, y: 420, r: 300, color: 'rgba(150, 40, 140, 0.16)' },
    { x: 640, y: 640, r: 240, color: 'rgba(20, 140, 120, 0.14)' },
  ];
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  // Fixed-seed decoration so the backdrop is identical every run.
  let seed = 1337;
  const decorRandom = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const stars = makeStars(decorRandom);
  const nebulae = makeNebulae();

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const scale = Math.min(
      canvas.clientWidth / CONFIG.FIELD_WIDTH,
      canvas.clientHeight / CONFIG.FIELD_HEIGHT,
    ) || 1;
    canvas.width = Math.floor(CONFIG.FIELD_WIDTH * scale * dpr);
    canvas.height = Math.floor(CONFIG.FIELD_HEIGHT * scale * dpr);
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  }

  function polygon(x, y, radius, sides, rotation) {
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = rotation + (i / sides) * Math.PI * 2;
      const px = x + Math.cos(a) * radius;
      const py = y + Math.sin(a) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawStarShape(x, y, r, rotation) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = rotation + (i / 8) * Math.PI * 2;
      const rad = i % 2 === 0 ? r : r * 0.45;
      const px = x + Math.cos(a) * rad;
      const py = y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawBackground(time) {
    ctx.fillStyle = CONFIG.COLORS.background;
    ctx.fillRect(0, 0, CONFIG.FIELD_WIDTH, CONFIG.FIELD_HEIGHT);
    for (const n of nebulae) {
      const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
      g.addColorStop(0, n.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
    }
    for (const s of stars) {
      const alpha = 0.35 + 0.65 * Math.abs(Math.sin(time * s.speed + s.phase));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPickup(p, time) {
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.kind === 'shard') {
      ctx.rotate(time * 2 + p.t);
      ctx.fillStyle = CONFIG.COLORS.shard;
      drawStarShape(0, 0, CONFIG.SHARD_RADIUS, 0);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      drawStarShape(0, 0, 5, 0);
      ctx.fill();
    } else if (p.kind === 'shield') {
      ctx.strokeStyle = '#6ee7ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#6ee7ff';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'life') {
      ctx.fillStyle = '#ff7ad9';
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.bezierCurveTo(-14, -4, -8, -14, 0, -6);
      ctx.bezierCurveTo(8, -14, 14, -4, 0, 8);
      ctx.fill();
    } else if (p.kind === 'overload') {
      ctx.fillStyle = '#ffe94d';
      ctx.beginPath();
      ctx.moveTo(4, -14);
      ctx.lineTo(-6, 2);
      ctx.lineTo(0, 2);
      ctx.lineTo(-4, 14);
      ctx.lineTo(7, -3);
      ctx.lineTo(1, -3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawEnemy(e, time) {
    const def = CONFIG.ENEMIES[e.kind];
    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.kind === 'rockBig' || e.kind === 'rockSmall') {
      ctx.rotate(e.spin);
      ctx.fillStyle = def.color;
      polygon(0, 0, e.radius, e.kind === 'rockBig' ? 9 : 7, 0);
      ctx.fill();
      ctx.fillStyle = 'rgba(60, 35, 10, 0.55)';
      ctx.beginPath();
      ctx.arc(-e.radius * 0.3, -e.radius * 0.2, e.radius * 0.22, 0, Math.PI * 2);
      ctx.arc(e.radius * 0.35, e.radius * 0.3, e.radius * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 220, 160, 0.5)';
      ctx.lineWidth = 2;
      polygon(0, 0, e.radius, e.kind === 'rockBig' ? 9 : 7, 0);
      ctx.stroke();
    } else if (e.kind === 'weaver') {
      ctx.rotate(e.spin * 0.5);
      ctx.fillStyle = def.color;
      polygon(0, 0, e.radius, 4, Math.PI / 4);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      polygon(0, 0, e.radius * 0.4, 4, Math.PI / 4);
      ctx.fill();
    } else if (e.kind === 'shooter') {
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd9a8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#1a0d00';
      ctx.beginPath();
      ctx.arc(0, 8, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe94d';
      ctx.beginPath();
      ctx.arc(0, 8, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'elite') {
      const pulse = 1 + 0.08 * Math.sin(time * 5);
      ctx.fillStyle = def.color;
      polygon(0, 0, e.radius * pulse, 6, e.spin * 0.2);
      ctx.fill();
      ctx.strokeStyle = '#ffb3c0';
      ctx.lineWidth = 3;
      polygon(0, 0, e.radius * pulse, 6, e.spin * 0.2);
      ctx.stroke();
      const core = 12 + 5 * Math.sin(time * 6);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, core, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(0, 0, core * 0.5, 0, Math.PI * 2);
      ctx.fill();
      // Health bar.
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(-40, -e.radius - 16, 80, 7);
      ctx.fillStyle = '#ff2e4d';
      ctx.fillRect(-40, -e.radius - 16, 80 * Math.max(0, e.hp / 14), 7);
    }
    ctx.restore();
  }

  function drawShip(ship, time) {
    ctx.save();
    ctx.translate(ship.x, ship.y);
    // Engine flame.
    const flame = 14 + 8 * Math.sin(time * 30) + (ship.dashTime > 0 ? 18 : 0);
    ctx.fillStyle = '#ff9a2e';
    ctx.beginPath();
    ctx.moveTo(-6, 14);
    ctx.lineTo(0, 14 + flame);
    ctx.lineTo(6, 14);
    ctx.closePath();
    ctx.fill();
    // Blink while invincible.
    if (ship.invincible > 0 && Math.floor(time * 12) % 2 === 0) {
      ctx.globalAlpha = 0.35;
    }
    ctx.fillStyle = CONFIG.COLORS.ship;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(14, 12);
    ctx.lineTo(5, 8);
    ctx.lineTo(0, 12);
    ctx.lineTo(-5, 8);
    ctx.lineTo(-14, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0b2a22';
    ctx.beginPath();
    ctx.arc(0, -2, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    if (ship.shield) {
      ctx.strokeStyle = 'rgba(110, 231, 255, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 28 + 2 * Math.sin(time * 4), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHud(state, screen, best, muted) {
    const ship = state.ship;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    // Score, centred at the top.
    ctx.fillStyle = CONFIG.COLORS.text;
    ctx.font = 'bold 34px monospace';
    ctx.fillText(String(state.score).padStart(6, '0'), CONFIG.FIELD_WIDTH / 2, 10);
    // Combo under the score.
    if (state.combo >= 2) {
      const mult = 1 + Math.floor(state.combo / CONFIG.COMBO_PER_MULTIPLIER);
      ctx.font = 'bold 18px monospace';
      ctx.fillStyle = '#ffe94d';
      ctx.fillText(`COMBO x${Math.min(CONFIG.MAX_MULTIPLIER, mult)}  ${state.combo}`, CONFIG.FIELD_WIDTH / 2, 48);
      ctx.fillStyle = 'rgba(255, 233, 77, 0.35)';
      ctx.fillRect(CONFIG.FIELD_WIDTH / 2 - 50, 70, 100, 4);
      ctx.fillStyle = '#ffe94d';
      ctx.fillRect(
        CONFIG.FIELD_WIDTH / 2 - 50, 70,
        100 * Math.max(0, state.comboTimer / CONFIG.COMBO_WINDOW), 4,
      );
    }
    // Lives, top left, as little ships.
    ctx.textAlign = 'left';
    ctx.fillStyle = CONFIG.COLORS.text;
    ctx.font = 'bold 16px monospace';
    ctx.fillText('LIVES', 16, 12);
    for (let i = 0; i < ship.lives; i++) {
      ctx.save();
      ctx.translate(28 + i * 28, 52);
      ctx.fillStyle = CONFIG.COLORS.ship;
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(7, 7);
      ctx.lineTo(0, 4);
      ctx.lineTo(-7, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Wave, top right.
    ctx.textAlign = 'right';
    ctx.fillStyle = CONFIG.COLORS.text;
    ctx.font = 'bold 20px monospace';
    ctx.fillText(`WAVE ${state.wave}`, CONFIG.FIELD_WIDTH - 16, 12);
    ctx.font = '16px monospace';
    ctx.fillStyle = CONFIG.COLORS.dimText;
    ctx.fillText(`BEST ${Math.max(best, state.score)}`, CONFIG.FIELD_WIDTH - 16, 38);
    // Dash cooldown + overload, bottom left.
    ctx.textAlign = 'left';
    ctx.font = 'bold 16px monospace';
    if (ship.dashCooldown > 0) {
      ctx.fillStyle = CONFIG.COLORS.dimText;
      ctx.fillText(`DASH CHARGING ${ship.dashCooldown.toFixed(1)}s`, 16, CONFIG.FIELD_HEIGHT - 30);
    } else {
      ctx.fillStyle = CONFIG.COLORS.accent;
      ctx.fillText('DASH READY [SHIFT]', 16, CONFIG.FIELD_HEIGHT - 30);
    }
    if (ship.overload > 0) {
      ctx.fillStyle = '#ffe94d';
      ctx.fillText(`OVERLOAD ${ship.overload.toFixed(1)}s`, 16, CONFIG.FIELD_HEIGHT - 54);
    }
    if (muted) {
      ctx.textAlign = 'right';
      ctx.fillStyle = CONFIG.COLORS.dimText;
      ctx.font = '14px monospace';
      ctx.fillText('MUTED [M]', CONFIG.FIELD_WIDTH - 16, CONFIG.FIELD_HEIGHT - 26);
    }
    // Wave banner during the rest between waves.
    if (screen === SCREEN_PLAY && state.waveState === 'rest' && !state.over) {
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(5, 8, 22, 0.45)';
      ctx.fillRect(0, 280, CONFIG.FIELD_WIDTH, 110);
      ctx.fillStyle = CONFIG.COLORS.text;
      ctx.font = 'bold 52px monospace';
      ctx.fillText(`WAVE ${state.wave}`, CONFIG.FIELD_WIDTH / 2, 292);
      if (state.wave % CONFIG.WAVE_ELITE_EVERY === 0) {
        ctx.fillStyle = CONFIG.COLORS.danger;
        ctx.font = 'bold 20px monospace';
        ctx.fillText('WARNING: SOMETHING BIG IS COMING', CONFIG.FIELD_WIDTH / 2, 352);
      }
    }
  }

  function drawPanel(title, lines, accent) {
    ctx.fillStyle = 'rgba(3, 6, 18, 0.72)';
    ctx.fillRect(0, 0, CONFIG.FIELD_WIDTH, CONFIG.FIELD_HEIGHT);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = accent || CONFIG.COLORS.text;
    ctx.font = 'bold 56px monospace';
    ctx.fillText(title, CONFIG.FIELD_WIDTH / 2, 150);
    ctx.fillStyle = CONFIG.COLORS.text;
    ctx.font = '20px monospace';
    lines.forEach((line, i) => {
      ctx.fillText(line, CONFIG.FIELD_WIDTH / 2, 250 + i * 34);
    });
  }

  function draw(state, screen, best, time, muted) {
    ctx.save();
    if (state.shake > 0) {
      const s = state.shake;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }
    drawBackground(time);

    for (const p of state.pickups) {
      if (p.alive) drawPickup(p, time);
    }
    for (const e of state.enemies) {
      if (e.alive) drawEnemy(e, time);
    }
    for (const b of state.enemyBullets) {
      if (!b.alive) continue;
      ctx.fillStyle = CONFIG.COLORS.enemyBullet;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const b of state.bullets) {
      if (!b.alive) continue;
      ctx.fillStyle = CONFIG.COLORS.bullet;
      ctx.fillRect(b.x - 2, b.y - 12, 4, 16);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(b.x - 1, b.y - 12, 2, 8);
    }
    for (const p of state.particles) {
      if (!p.alive) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    if (screen !== SCREEN_TITLE && !state.over) {
      drawShip(state.ship, time);
    }
    for (const f of state.floaters) {
      if (!f.alive) continue;
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.fillStyle = f.color;
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(3, 6, 18, 0.55)';
      ctx.fillRect(0, 0, CONFIG.FIELD_WIDTH, CONFIG.FIELD_HEIGHT);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = CONFIG.COLORS.accent;
      ctx.font = 'bold 64px monospace';
      ctx.fillText('STARFALL', CONFIG.FIELD_WIDTH / 2, 150);
      ctx.fillStyle = CONFIG.COLORS.text;
      ctx.fillText('COURIER', CONFIG.FIELD_WIDTH / 2, 220);
      ctx.font = '20px monospace';
      ctx.fillStyle = CONFIG.COLORS.dimText;
      ctx.fillText('Fly the courier ship KITE-9 through the meteor storm.', CONFIG.FIELD_WIDTH / 2, 310);
      ctx.fillText('Blast rocks, grab star shards, never stop moving.', CONFIG.FIELD_WIDTH / 2, 340);
      ctx.fillStyle = CONFIG.COLORS.text;
      ctx.font = 'bold 22px monospace';
      ctx.fillText('WASD / ARROWS move   SPACE fire   SHIFT dash', CONFIG.FIELD_WIDTH / 2, 410);
      ctx.fillText('P pause   M mute', CONFIG.FIELD_WIDTH / 2, 442);
      ctx.fillStyle = '#ffe94d';
      ctx.font = 'bold 24px monospace';
      ctx.fillText('PRESS SPACE TO LAUNCH', CONFIG.FIELD_WIDTH / 2, 500);
      if (best > 0) {
        ctx.fillStyle = CONFIG.COLORS.dimText;
        ctx.font = '18px monospace';
        ctx.fillText(`BEST ${best}`, CONFIG.FIELD_WIDTH / 2, 548);
      } else {
        ctx.fillStyle = CONFIG.COLORS.dimText;
        ctx.font = '18px monospace';
        ctx.fillText('First flight? The storm is waiting.', CONFIG.FIELD_WIDTH / 2, 548);
      }
    } else {
      drawHud(state, screen, best, muted);
    }

    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', [
        'Take a breath, courier.',
        '',
        'Press P or SPACE to keep flying',
      ]);
    } else if (screen === SCREEN_OVER) {
      const isBest = state.score >= best && state.score > 0;
      const lines = [
        `FINAL SCORE  ${state.score}`,
        `WAVE REACHED  ${state.wave}`,
        `KILLS ${state.kills}   SHARDS ${state.shards}   GRAZES ${state.grazes}`,
        isBest ? '★ NEW BEST! ★' : `BEST  ${best}`,
        '',
        'Press SPACE or R to fly again',
      ];
      drawPanel('GAME OVER', lines, CONFIG.COLORS.danger);
    }
    ctx.restore();
  }

  return { resize, draw };
}
