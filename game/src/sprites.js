// Drawing for Emberkeeper: the night arena, the keeper, and everything
// that falls. All shapes are drawn with canvas paths — no image files —
// in a fixed palette: warm amber for what you want, cold violet-red for
// what you must not touch, so the nearest threat reads at a glance.

export const PALETTE = {
  nightTop: '#0b0920',
  nightBottom: '#171038',
  ember: '#ffb84d',
  emberCore: '#fff3c4',
  shard: '#ff4d6d',
  shardEdge: '#ffd7de',
  keeperBody: '#ffd98a',
  keeperFlame: '#ff9a3c',
  text: '#f4eedd',
  dim: '#9a8fc7',
  panel: 'rgba(10, 8, 28, 0.72)',
};

export function makeStarfield(width, height, count, rand) {
  const stars = [];
  for (let i = 0; i < count; i += 1) {
    stars.push({
      x: rand() * width,
      y: rand() * height,
      r: rand() * 1.6 + 0.4,
      tw: rand() * Math.PI * 2,
      speed: 6 + rand() * 14,
    });
  }
  return stars;
}

export function drawBackground(ctx, width, height, stars, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, PALETTE.nightTop);
  grad.addColorStop(1, PALETTE.nightBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  for (const s of stars) {
    const y = (s.y + t * s.speed) % height;
    const a = 0.35 + 0.3 * Math.sin(t * 2 + s.tw);
    ctx.globalAlpha = Math.max(0.08, a);
    ctx.fillStyle = '#cfd4ff';
    ctx.fillRect(s.x, y, s.r, s.r);
  }
  ctx.globalAlpha = 1;

  // The far ridge the lantern light never quite reaches.
  ctx.fillStyle = '#0e0a24';
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= width; x += 80) {
    ctx.lineTo(x, height - 26 - 14 * Math.sin(x * 0.011 + 1.7));
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();
}

// The keeper: a brass lantern with a face of light, carried by a small
// hooded figure. `flicker` is a 0..1 wobble; `hurt` flashes it red.
export function drawKeeper(ctx, keeper, t, hurt) {
  const { x, y } = keeper;
  const flicker = 0.85 + 0.15 * Math.sin(t * 11 + x * 0.05);

  // Lantern glow.
  const glow = ctx.createRadialGradient(x, y - 8, 2, x, y - 8, 58 * flicker);
  glow.addColorStop(0, 'rgba(255, 180, 80, 0.5)');
  glow.addColorStop(1, 'rgba(255, 180, 80, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 62, y - 70, 124, 124);

  // Hooded body: a cloak with a bright rim, wide enough to read at speed.
  ctx.fillStyle = hurt ? '#c33' : '#4a3a8f';
  ctx.beginPath();
  ctx.moveTo(x, y + 4);
  ctx.lineTo(x - 17, y + 26);
  ctx.lineTo(x + 17, y + 26);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(214, 196, 255, 0.65)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Lantern cage.
  ctx.strokeStyle = hurt ? '#ff8080' : '#c9973f';
  ctx.lineWidth = 2.2;
  ctx.strokeRect(x - 9, y - 18, 18, 22);
  ctx.beginPath();
  ctx.moveTo(x - 9, y - 18);
  ctx.lineTo(x, y - 26);
  ctx.lineTo(x + 9, y - 18);
  ctx.stroke();

  // The flame inside.
  ctx.fillStyle = hurt ? '#ff5a5a' : PALETTE.keeperFlame;
  ctx.beginPath();
  ctx.ellipse(x, y - 6, 5.4 * flicker, 8 * flicker, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.emberCore;
  ctx.beginPath();
  ctx.ellipse(x, y - 4, 2.3, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawEmber(ctx, ember, t) {
  const pulse = 1 + 0.18 * Math.sin(t * 6 + ember.seed);
  const r = ember.r * pulse;
  const glow = ctx.createRadialGradient(ember.x, ember.y, 1, ember.x, ember.y, r * 2.6);
  glow.addColorStop(0, 'rgba(255, 184, 77, 0.55)');
  glow.addColorStop(1, 'rgba(255, 184, 77, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(ember.x - r * 3, ember.y - r * 3, r * 6, r * 6);
  ctx.fillStyle = PALETTE.ember;
  ctx.beginPath();
  ctx.arc(ember.x, ember.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.emberCore;
  ctx.beginPath();
  ctx.arc(ember.x, ember.y, r * 0.45, 0, Math.PI * 2);
  ctx.fill();
}

// A void shard: a long crystal spike with a bright facet line, drawn
// pointing along its fall. Its rotation is stored on the entity.
export function drawShard(ctx, shard) {
  ctx.save();
  ctx.translate(shard.x, shard.y);
  ctx.rotate(shard.rot);
  const r = shard.r;
  // Outer crystal: narrow, elongated, unmistakably a falling spike.
  ctx.fillStyle = PALETTE.shard;
  ctx.strokeStyle = PALETTE.shardEdge;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.5);
  ctx.lineTo(r * 0.52, -r * 0.3);
  ctx.lineTo(r * 0.34, r * 0.9);
  ctx.lineTo(0, r * 1.35);
  ctx.lineTo(-r * 0.34, r * 0.9);
  ctx.lineTo(-r * 0.52, -r * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Facet: a pale spine and two chips, so it reads as glass, not paper.
  ctx.strokeStyle = 'rgba(255, 215, 222, 0.85)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.28);
  ctx.lineTo(0, r * 1.1);
  ctx.moveTo(0, -r * 0.3);
  ctx.lineTo(r * 0.3, r * 0.28);
  ctx.moveTo(0, -r * 0.3);
  ctx.lineTo(-r * 0.3, r * 0.28);
  ctx.stroke();
  ctx.restore();
}

export function drawParticle(ctx, p) {
  ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}
