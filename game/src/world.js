// world.js — the Emberwood itself: terrain, resource nodes, the day/night
// clock and the rain. The world is generated from a seed so every run
// (and every screenshot scene) starts from the same forest.

import { CONFIG, makeRng, phaseAt } from './config.js';

export function createWorld(seed = 20261201) {
  const rng = makeRng(seed);
  const W = CONFIG.worldWidth;
  const H = CONFIG.worldHeight;
  const nodes = [];
  const decor = []; // grass tufts, flowers, stumps, pebbles — pure scenery
  const clear = (x, y, r) => {
    const dx = x - W / 2, dy = y - H / 2;
    return dx * dx + dy * dy < r * r;
  };

  const scatter = (kind, count, minGap) => {
    let placed = 0, guard = 0;
    while (placed < count && guard++ < count * 40) {
      const x = 60 + rng() * (W - 120);
      const y = 60 + rng() * (H - 120);
      if (clear(x, y, 170)) continue; // keep the spawn clearing open
      if (nodes.some((n) => (n.x - x) ** 2 + (n.y - y) ** 2 < minGap * minGap)) continue;
      nodes.push({ kind, x, y, hp: CONFIG.nodes[kind].hits, max: CONFIG.nodes[kind].hits, wobble: rng() * Math.PI * 2, size: 0.85 + rng() * 0.35 });
      placed++;
    }
  };

  scatter('tree', 46, 90);
  scatter('rock', 22, 110);
  scatter('bush', 18, 120);
  scatter('grass', 30, 80);

  for (let i = 0; i < 260; i++) {
    decor.push({
      kind: rng() < 0.55 ? 'tuft' : rng() < 0.5 ? 'flower' : rng() < 0.5 ? 'pebble' : 'stump',
      x: rng() * W, y: rng() * H,
      s: 0.7 + rng() * 0.8, rot: rng() * Math.PI * 2,
    });
  }
  // A few dirt clearings so the forest floor is not one flat colour.
  const patches = [];
  for (let i = 0; i < 26; i++) {
    patches.push({ x: rng() * W, y: rng() * H, r: 40 + rng() * 90, tone: rng() });
  }

  return {
    seed, nodes, decor, patches,
    rain: { active: false, intensity: 0, timer: 14, nextCheck: 0 },
    spawn: { x: W / 2, y: H / 2 },
  };
}

/** Advance the clock, rain and node regrowth. `events` collects toasts/sounds. */
export function updateWorld(G, dt) {
  const rain = G.world.rain;
  rain.timer -= dt;
  if (!rain.active) {
    rain.nextCheck -= dt;
    if (rain.nextCheck <= 0) {
      rain.nextCheck = 1;
      if (Math.random() < CONFIG.rain.chancePerSecond) {
        rain.active = true;
        rain.intensity = 0.5 + Math.random() * 0.5;
        rain.timer = CONFIG.rain.minLength + Math.random() * (CONFIG.rain.maxLength - CONFIG.rain.minLength);
        G.messages.push({ text: '下雨了——雨声会掩盖狼的脚步', ttl: 3 });
      }
    }
  } else if (rain.timer <= 0) {
    rain.active = false;
    rain.nextCheck = 8 + Math.random() * 20;
  }

  // The forest slowly regrows: a new node sprouts every ~25 s, up to a cap.
  G.regrowTimer -= dt;
  if (G.regrowTimer <= 0) {
    G.regrowTimer = 22 + Math.random() * 10;
    if (G.world.nodes.length < 120) {
      const kinds = ['tree', 'tree', 'grass', 'bush', 'rock'];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      const x = 80 + Math.random() * (CONFIG.worldWidth - 160);
      const y = 80 + Math.random() * (CONFIG.worldHeight - 160);
      const px = G.player.x, py = G.player.y;
      if ((x - px) ** 2 + (y - py) ** 2 > 300 * 300) {
        G.world.nodes.push({ kind, x, y, hp: CONFIG.nodes[kind].hits, max: CONFIG.nodes[kind].hits, wobble: Math.random() * 6, size: 0.9, sprout: 1, born: G.time });
      }
    }
  }

  // Phase-change banners and sounds.
  const phase = phaseAt(G.time);
  if (phase.name !== G.phase) {
    G.phase = phase.name;
    if (phase.name === 'dusk') {
      G.messages.push({ text: '黄昏降临——狼群就要出没了，生起篝火！', ttl: 4 });
      G.sfx('dusk');
    } else if (phase.name === 'night') {
      G.messages.push({ text: '夜幕降临，烬狼出没', ttl: 4 });
    } else if (phase.name === 'dawn') {
      G.messages.push({ text: '黎明了——你活过了这个夜晚', ttl: 4 });
      G.sfx('dawn');
    }
  }
}

/** Rain shrinks firelight a little; wolves move a touch slower in rain. */
export function firelightFactor(G) {
  return G.world.rain.active ? 0.85 : 1;
}
