// The wave director: decides what falls, how fast, and in what pattern.
//
// Every wave lasts WAVE_SECONDS. Embers (worth collecting) and shards
// (worth dodging) rain from the top of the arena. Each new wave falls a
// little faster and a little thicker, and from wave 2 the rain gains a
// pattern — a slanted drift, a pair of streams, or a sweeping curtain —
// so the escalation is readable: you can see what the wave is doing and
// plan a line through it.

export const WAVE_SECONDS = 24;

const PATTERNS = ['rain', 'drift', 'streams', 'curtain'];

export function patternForWave(wave) {
  if (wave <= 1) return 'rain';
  return PATTERNS[(wave - 1) % PATTERNS.length];
}

export function wavePlan(wave) {
  return {
    wave,
    pattern: patternForWave(wave),
    // Seconds between spawns; both shrink as waves climb.
    emberEvery: Math.max(0.55, 1.15 - wave * 0.06),
    shardEvery: Math.max(0.34, 1.05 - wave * 0.09),
    // Fall speeds in px/s, as [min, max] ranges.
    emberSpeed: [70, 120 + wave * 6],
    shardSpeed: [110 + wave * 14, 170 + wave * 20],
    // Sideways slant for drift/curtain patterns, px/s.
    slant: wave % 2 === 0 ? 46 : -46,
  };
}

export class WaveDirector {
  constructor(width) {
    this.width = width;
    this.plan = wavePlan(1);
    this.timeLeft = WAVE_SECONDS;
    this.emberClock = 0.2;
    this.shardClock = 0.9;
    this.curtainX = width * 0.2;
  }

  startWave(wave) {
    this.plan = wavePlan(wave);
    this.timeLeft = WAVE_SECONDS;
    this.emberClock = 0.2;
    this.shardClock = 0.9;
    this.curtainX = this.width * (wave % 2 === 0 ? 0.8 : 0.2);
  }

  // Advance the clocks; returns spawn orders {kind, x, vx} for this frame.
  update(dt, rand) {
    const spawns = [];
    this.timeLeft -= dt;
    this.emberClock -= dt;
    this.shardClock -= dt;
    const plan = this.plan;

    if (this.emberClock <= 0) {
      this.emberClock = plan.emberEvery * (0.7 + rand() * 0.6);
      spawns.push({ kind: 'ember', x: 30 + rand() * (this.width - 60), vx: 0 });
    }
    if (this.shardClock <= 0) {
      this.shardClock = plan.shardEvery * (0.7 + rand() * 0.6);
      for (const x of this.shardXs(rand)) {
        spawns.push({ kind: 'shard', x, vx: this.shardVx() });
      }
    }
    return spawns;
  }

  shardXs(rand) {
    const w = this.width;
    switch (this.plan.pattern) {
      case 'streams': {
        const left = 60 + rand() * (w * 0.3);
        const right = w - 60 - rand() * (w * 0.3);
        return rand() < 0.5 ? [left, right] : [left + 40, right - 40];
      }
      case 'curtain': {
        this.curtainX += this.plan.slant * 0.9;
        if (this.curtainX < 50) this.curtainX = 50;
        if (this.curtainX > w - 50) this.curtainX = w - 50;
        return [this.curtainX];
      }
      default:
        return [26 + rand() * (w - 52)];
    }
  }

  shardVx() {
    if (this.plan.pattern === 'drift' || this.plan.pattern === 'curtain') {
      return this.plan.slant;
    }
    return 0;
  }

  get finished() {
    return this.timeLeft <= 0;
  }
}
