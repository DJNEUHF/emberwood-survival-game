// config.js — all tuning numbers for Emberwood live here, so balance can be
// changed without touching game logic. Times are seconds, distances pixels.

export const CONFIG = {
  worldWidth: 2600,
  worldHeight: 1900,
  gameLength: 300, // one full run: 5 minutes from noon to next dawn

  // Day / night rhythm. Night is when the ember wolves hunt.
  phases: [
    { name: 'day', label: '白天', from: 0, to: 110, darkness: 0.0 },
    { name: 'dusk', label: '黄昏', from: 110, to: 140, darkness: 0.28 },
    { name: 'night', label: '夜晚', from: 140, to: 250, darkness: 0.58 },
    { name: 'dawn', label: '黎明', from: 250, to: 300, darkness: 0.12 },
  ],

  player: {
    radius: 16,
    speed: 185,
    maxHp: 100,
    maxHunger: 100,
    hungerDrain: 0.42, // hunger points per second
    starveDamage: 2.5, // hp per second while hunger is 0
    campfireHeal: 1.6, // hp per second standing in campfire light
    wellFedHeal: 0.5, // hp per second while hunger is above 70
    attackRange: 78,
    attackDamage: 8,
    attackCooldown: 0.38,
    pickupRadius: 46,
  },

  // Gathering yields: how many hits a node takes and what each hit gives.
  nodes: {
    tree: { hits: 3, yield: { wood: 3 }, label: '烬松' },
    rock: { hits: 2, yield: { stone: 2 }, label: '灰岩' },
    bush: { hits: 2, yield: { berry: 2 }, label: '浆果丛' },
    grass: { hits: 1, yield: { fiber: 1 }, label: '韧草' },
  },

  // Crafting recipes. Every recipe spends one resource to buy safety.
  recipes: [
    { key: '1', id: 'campfire', name: '篝火', cost: { wood: 5, stone: 3 },
      desc: '光照驱狼，靠近回血', light: 235 },
    { key: '2', id: 'wall', name: '木墙', cost: { wood: 4 },
      desc: '挡住狼群，可围成营地', light: 0 },
    { key: '3', id: 'torch', name: '火把', cost: { wood: 2, fiber: 1 },
      desc: '随身光源，狼不敢靠近', light: 135 },
    { key: '4', id: 'spear', name: '烬矛', cost: { wood: 3, stone: 2 },
      desc: '攻击更远更痛', light: 0 },
  ],

  wolf: {
    radius: 15,
    hp: 30,
    speed: 132,
    chaseSpeed: 168,
    biteDamage: 8,
    biteCooldown: 1.25,
    attackRange: 34,
    spearDamage: 22,
    fearRadius: 250, // wolves will not enter a campfire's light
    torchFearRadius: 95,
    maxPack: 6,
  },

  food: {
    berry: { hunger: 22, hp: 0, label: '浆果' },
    meat: { hunger: 30, hp: 6, label: '兽肉' },
  },

  rain: { chancePerSecond: 0.012, minLength: 9, maxLength: 18 },
};

// Item display names, used by the HUD and the build bar.
export const ITEM_LABELS = {
  wood: '木材', stone: '石料', berry: '浆果', fiber: '纤维', meat: '兽肉',
};

export const ITEM_COLORS = {
  wood: '#c98f4e', stone: '#9aa3ad', berry: '#e0526e', fiber: '#8fce6a', meat: '#d97b4f',
};

/** Deterministic RNG (mulberry32) so screenshot scenes are reproducible. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Which phase the clock is in at elapsed seconds `t`. */
export function phaseAt(t) {
  for (const p of CONFIG.phases) {
    if (t >= p.from && t < p.to) return p;
  }
  return CONFIG.phases[CONFIG.phases.length - 1];
}

/** Smooth darkness 0..1 across phase boundaries. */
export function darknessAt(t) {
  const phases = CONFIG.phases;
  for (let i = 0; i < phases.length; i++) {
    const p = phases[i];
    if (t >= p.from && t < p.to) {
      const next = phases[i + 1];
      const span = p.to - p.from;
      const local = (t - p.from) / span;
      // Ease into the next phase's darkness over the last 25% of this phase.
      if (next && local > 0.75) {
        const k = (local - 0.75) / 0.25;
        return p.darkness + (next.darkness - p.darkness) * k * k;
      }
      return p.darkness;
    }
  }
  return phases[phases.length - 1].darkness;
}
