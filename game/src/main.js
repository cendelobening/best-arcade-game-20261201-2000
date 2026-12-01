// Emberkeeper — main module: boots the game, owns the state, runs the loop.
//
// One rule, learned in ten seconds: catch the falling embers to feed your
// lantern, and do not let a void shard touch you. Depth comes from the
// combo chain (embers caught in quick succession multiply), the graze
// bonus (a shard that misses by a hair pays 5), and the clean-wave bonus
// (finish a wave untouched and it pays 25 a wave). Three hits and the
// lantern goes out.

import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { WaveDirector } from './waves.js';
import {
  PALETTE, makeStarfield, drawBackground, drawKeeper, drawEmber, drawShard, drawParticle,
} from './sprites.js';

const WIDTH = 960;
const HEIGHT = 640;
const KEEPER_SPEED = 330;
const KEEPER_RADIUS = 13;
const EMBER_RADIUS = 9;
const SHARD_RADIUS = 13;
const GRAZE_DISTANCE = 34; // centre distance that counts as a near miss
const COMBO_WINDOW = 2.6; // seconds to keep the chain alive
const START_LIVES = 3;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const sound = new SoundBank();
const rand = Math.random;

const state = {
  mode: 'title', // 'title' | 'playing' | 'over'
  paused: false,
  score: 0,
  best: 0,
  lives: START_LIVES,
  wave: 1,
  combo: 0,
  comboClock: 0,
  waveHits: 0,
  time: 0,
  banner: 0, // seconds left on the wave banner
  shake: 0,
  keeper: { x: WIDTH / 2, y: HEIGHT - 90 },
  invuln: 0,
  embers: [],
  shards: [],
  particles: [],
  floaters: [],
  director: new WaveDirector(WIDTH),
  stars: makeStarfield(WIDTH, HEIGHT, 110, rand),
};

// A small handle so the maker's screenshot script can stage real states
// (set the wave, drop a shard on the keeper) — the renders are the game's
// own, only the staging is scripted.
window.emberkeeper = { state, damage: () => damageKeeper(), start: () => startRun() };

function multiplier() {
  return Math.min(5, 1 + Math.floor(state.combo / 8));
}

function startRun() {
  state.mode = 'playing';
  state.score = 0;
  state.lives = START_LIVES;
  state.wave = 1;
  state.combo = 0;
  state.comboClock = 0;
  state.waveHits = 0;
  state.embers = [];
  state.shards = [];
  state.particles = [];
  state.floaters = [];
  state.keeper.x = WIDTH / 2;
  state.keeper.y = HEIGHT - 90;
  state.invuln = 0;
  state.director.startWave(1);
  state.banner = 2.2;
  sound.waveStart();
  sound.startMusic();
}

function nextWave() {
  // A wave survived untouched pays a clean bonus; then the rain thickens.
  if (state.waveHits === 0) {
    const bonus = 25 * state.wave;
    state.score += bonus;
    addFloater(WIDTH / 2, HEIGHT / 2 - 60, `CLEAN WAVE +${bonus}`, PALETTE.emberCore);
    sound.waveClear();
  }
  state.wave += 1;
  state.waveHits = 0;
  state.director.startWave(state.wave);
  state.banner = 2.2;
  sound.waveStart();
}

function spawnEntity(order) {
  const plan = state.director.plan;
  if (order.kind === 'ember') {
    const [lo, hi] = plan.emberSpeed;
    state.embers.push({
      x: order.x, y: -16, vx: 0,
      vy: lo + rand() * (hi - lo),
      r: EMBER_RADIUS, seed: rand() * Math.PI * 2,
    });
  } else {
    const [lo, hi] = plan.shardSpeed;
    state.shards.push({
      x: order.x, y: -18, vx: order.vx,
      vy: lo + rand() * (hi - lo),
      r: SHARD_RADIUS, rot: rand() * Math.PI, spin: (rand() - 0.5) * 3,
      grazed: false,
    });
  }
}

function burst(x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = rand() * Math.PI * 2;
    const v = speed * (0.3 + rand() * 0.7);
    state.particles.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30,
      r: 1.5 + rand() * 2.5,
      life: 0.45 + rand() * 0.4, maxLife: 0.85,
      color,
    });
  }
}

function addFloater(x, y, text, color) {
  state.floaters.push({ x, y, text, color, life: 1.1 });
}

function damageKeeper() {
  if (state.invuln > 0 || state.mode !== 'playing') return;
  state.lives -= 1;
  state.waveHits += 1;
  state.combo = 0;
  state.comboClock = 0;
  state.invuln = 2;
  state.shake = 0.35;
  burst(state.keeper.x, state.keeper.y - 6, PALETTE.shard, 26, 240);
  addFloater(state.keeper.x, state.keeper.y - 44, 'SHARD HIT!', '#ff8080');
  sound.hurt();
  if (state.lives <= 0) {
    state.mode = 'over';
    state.best = Math.max(state.best, state.score);
    sound.gameOver();
    sound.stopMusic();
  }
}

function collectEmber(ember) {
  state.combo += 1;
  state.comboClock = COMBO_WINDOW;
  const points = 10 * multiplier();
  state.score += points;
  burst(ember.x, ember.y, PALETTE.ember, 10, 120);
  addFloater(ember.x, ember.y - 14, `+${points}`, PALETTE.emberCore);
  sound.collect(state.combo);
}

function updatePlaying(dt) {
  const k = state.keeper;
  const axis = input.axis();
  if (input.keysActive) {
    const len = Math.hypot(axis.x, axis.y) || 1;
    k.x += (axis.x / len) * KEEPER_SPEED * dt;
    k.y += (axis.y / len) * KEEPER_SPEED * dt;
  } else if (input.pointer.active) {
    // Chase the pointer, arriving without jitter.
    const dx = input.pointer.x - k.x;
    const dy = input.pointer.y - (k.y - 6);
    const d = Math.hypot(dx, dy);
    if (d > 4) {
      const step = Math.min(d, KEEPER_SPEED * 1.15 * dt);
      k.x += (dx / d) * step;
      k.y += (dy / d) * step;
    }
  }
  k.x = Math.max(18, Math.min(WIDTH - 18, k.x));
  k.y = Math.max(70, Math.min(HEIGHT - 26, k.y));

  if (state.invuln > 0) state.invuln -= dt;
  if (state.comboClock > 0) {
    state.comboClock -= dt;
    if (state.comboClock <= 0) state.combo = 0;
  }
  if (state.banner > 0) state.banner -= dt;
  if (state.shake > 0) state.shake -= dt;

  for (const order of state.director.update(dt, rand)) spawnEntity(order);
  if (state.director.finished) nextWave();

  for (const e of state.embers) { e.y += e.vy * dt; e.x += e.vx * dt; }
  for (const s of state.shards) {
    s.y += s.vy * dt;
    s.x += s.vx * dt;
    s.rot += s.spin * dt;
  }
  state.embers = state.embers.filter((e) => e.y < HEIGHT + 24);
  state.shards = state.shards.filter((s) => s.y < HEIGHT + 26 && s.x > -30 && s.x < WIDTH + 30);

  // Collisions: circle against circle, keeper against everything falling.
  for (const e of [...state.embers]) {
    const d = Math.hypot(e.x - k.x, e.y - (k.y - 6));
    if (d < e.r + KEEPER_RADIUS + 4) {
      state.embers.splice(state.embers.indexOf(e), 1);
      collectEmber(e);
    }
  }
  for (const s of state.shards) {
    const d = Math.hypot(s.x - k.x, s.y - (k.y - 6));
    if (d < s.r + KEEPER_RADIUS - 2) {
      state.shards.splice(state.shards.indexOf(s), 1);
      damageKeeper();
    } else if (!s.grazed && d < GRAZE_DISTANCE && s.y < k.y) {
      s.grazed = true;
      state.score += 5;
      addFloater(s.x, s.y - 16, 'GRAZE +5', '#aef3ff');
      sound.graze();
    }
  }
}

function updateParticles(dt) {
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const f of state.floaters) {
    f.y -= 34 * dt;
    f.life -= dt;
  }
  state.floaters = state.floaters.filter((f) => f.life > 0);
}

// ---------- drawing ----------

function drawHud() {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, WIDTH, 52);

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`SCORE ${state.score}`, WIDTH / 2, 36);

  // Lives as little lanterns, top-left corner.
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('LANTERNS', 16, 21);
  for (let i = 0; i < START_LIVES; i += 1) {
    const x = 26 + i * 24;
    const y = 38;
    ctx.globalAlpha = i < state.lives ? 1 : 0.22;
    ctx.strokeStyle = '#c9973f';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x - 5, y - 7, 10, 12);
    ctx.fillStyle = PALETTE.keeperFlame;
    ctx.beginPath();
    ctx.ellipse(x, y, 2.6, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Wave, top-right corner.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.dim;
  ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`WAVE ${state.wave}`, WIDTH - 16, 21);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`BEST ${state.best}`, WIDTH - 16, 42);

  // Combo meter under the score while a chain is alive.
  if (state.combo > 0 && state.mode === 'playing') {
    const w = 150 * Math.max(0, state.comboClock / COMBO_WINDOW);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(WIDTH / 2 - 75, 58, 150, 5);
    ctx.fillStyle = PALETTE.ember;
    ctx.fillRect(WIDTH / 2 - 75, 58, w, 5);
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = PALETTE.emberCore;
    ctx.fillText(`COMBO x${multiplier()} · ${state.combo} CHAIN`, WIDTH / 2, 80);
  }
}

function drawTitle() {
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.emberCore;
  ctx.font = 'bold 64px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('EMBERKEEPER', WIDTH / 2, 218);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Feed the lantern. Dodge the void.', WIDTH / 2, 262);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '18px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Catch embers to build your combo — a near miss pays GRAZE +5.', WIDTH / 2, 316);
  ctx.fillText('Survive a wave untouched for a clean bonus. Three shard hits end the night.', WIDTH / 2, 344);
  ctx.fillStyle = PALETTE.ember;
  ctx.font = 'bold 24px "Segoe UI", system-ui, sans-serif';
  if (Math.sin(state.time * 3) > -0.3) {
    ctx.fillText('PRESS ENTER OR CLICK TO LIGHT THE LANTERN', WIDTH / 2, 420);
  }
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '16px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Move with arrow keys, WASD or the mouse', WIDTH / 2, 452);
}

function drawGameOver() {
  ctx.fillStyle = 'rgba(5, 4, 16, 0.66)';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8080';
  ctx.font = 'bold 58px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('THE LANTERN GOES OUT', WIDTH / 2, 238);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 30px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`FINAL SCORE ${state.score}`, WIDTH / 2, 302);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`You reached wave ${state.wave} · Best ${state.best}`, WIDTH / 2, 340);
  ctx.fillStyle = PALETTE.ember;
  ctx.font = 'bold 22px "Segoe UI", system-ui, sans-serif';
  if (Math.sin(state.time * 3) > -0.3) {
    ctx.fillText('PRESS R OR CLICK TO RELIGHT — INSTANT RESTART', WIDTH / 2, 408);
  }
}

function draw() {
  ctx.save();
  if (state.shake > 0) {
    const m = state.shake * 22;
    ctx.translate((rand() - 0.5) * m, (rand() - 0.5) * m);
  }
  drawBackground(ctx, WIDTH, HEIGHT, state.stars, state.time);

  for (const e of state.embers) drawEmber(ctx, e, state.time);
  for (const s of state.shards) drawShard(ctx, s);

  // Proximity warning: a pulsing red ring under the keeper while the
  // nearest shard is close, so the eye goes to the threat that matters.
  if (state.mode === 'playing' && state.invuln <= 0) {
    let nearest = Infinity;
    for (const s of state.shards) {
      const d = Math.hypot(s.x - state.keeper.x, s.y - (state.keeper.y - 6));
      if (d < nearest) nearest = d;
    }
    if (nearest < 120) {
      const pulse = 0.55 + 0.45 * Math.sin(state.time * 14);
      ctx.strokeStyle = `rgba(255, 77, 109, ${0.35 + 0.4 * pulse * (1 - nearest / 120)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(state.keeper.x, state.keeper.y + 2, KEEPER_RADIUS + 13 + 2 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  const blink = state.invuln > 0 && Math.sin(state.time * 26) > 0;
  if (!blink) drawKeeper(ctx, state.keeper, state.time, state.invuln > 1.6);

  for (const p of state.particles) drawParticle(ctx, p);
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px "Segoe UI", system-ui, sans-serif';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  drawHud();

  if (state.mode === 'playing' && state.banner > 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.emberCore;
    ctx.font = 'bold 44px "Segoe UI", system-ui, sans-serif';
    ctx.globalAlpha = Math.min(1, state.banner);
    ctx.fillText(`WAVE ${state.wave}`, WIDTH / 2, 150);
    ctx.globalAlpha = 1;
  }
  if (state.mode === 'title') drawTitle();
  if (state.mode === 'over') drawGameOver();
  if (state.paused) {
    ctx.fillStyle = 'rgba(5, 4, 16, 0.5)';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 40px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('PAUSED', WIDTH / 2, HEIGHT / 2);
    ctx.fillStyle = PALETTE.dim;
    ctx.font = '17px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('Press P to resume', WIDTH / 2, HEIGHT / 2 + 34);
  }
}

// ---------- the loop ----------

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  state.time += dt;

  if (state.mode === 'title') {
    if (input.take('Enter') || input.take('Pointer')) {
      sound.unlock();
      startRun();
    }
  } else if (state.mode === 'playing') {
    if (input.take('KeyP')) {
      state.paused = !state.paused;
      if (state.paused) sound.stopMusic(); else sound.startMusic();
    }
    if (!state.paused) updatePlaying(dt);
  } else if (state.mode === 'over') {
    if (input.take('KeyR') || input.take('Enter') || input.take('Pointer')) {
      sound.unlock();
      startRun();
    }
  }
  updateParticles(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
