// gather.js — chopping, quarrying, picking. One click swings the axe toward
// the mouse; if a node is in range and roughly in that direction, it takes
// a hit and drops its yield. Wolves take the same swing.

import { CONFIG } from './config.js';
import { addItem } from './player.js';
import { damageWolf, burst } from './enemies.js';
import { sfx } from './audio.js';

const NODE_RADIUS = { tree: 26, rock: 28, bush: 24, grass: 18 };

/** The player's attack: hit a wolf, a node, or just swing at air. */
export function attack(G) {
  const p = G.player;
  if (p.attackCd > 0 || G.mode !== 'playing') return;
  const range = p.spear ? 100 : CONFIG.player.attackRange;
  const dmg = p.spear ? CONFIG.wolf.spearDamage : CONFIG.player.attackDamage;
  p.attackCd = p.spear ? 0.3 : CONFIG.player.attackCooldown;
  p.swing = 1;
  p.swingId += 1;
  sfx('swing');

  const ax = p.x + p.faceX * range * 0.6;
  const ay = p.y + p.faceY * range * 0.6;

  // Wolves first — the swing is a weapon, not just a tool.
  let bestWolf = null, bestD = Infinity;
  for (const w of G.wolves) {
    if (w.dead) continue;
    const d = Math.hypot(w.x - ax, w.y - ay);
    if (d < range * 0.75 + CONFIG.wolf.radius && d < bestD) { bestWolf = w; bestD = d; }
  }
  if (bestWolf) {
    damageWolf(G, bestWolf, dmg, p.x, p.y);
    burst(G, bestWolf.x, bestWolf.y, 6, '#ffb347');
    return;
  }

  // Then the nearest node in the swing arc.
  let bestNode = null;
  for (const n of G.world.nodes) {
    const d = Math.hypot(n.x - ax, n.y - ay);
    const reach = range * 0.7 + NODE_RADIUS[n.kind];
    if (d < reach && d < bestD) { bestNode = n; bestD = d; }
  }
  if (bestNode) {
    hitNode(G, bestNode);
    return;
  }
}

/** One hit on a resource node: yield, shake, particles, maybe depletion. */
export function hitNode(G, node) {
  const p = G.player;
  node.hp -= 1;
  node.shake = 1;
  G.stats.gathered += 1;
  const def = CONFIG.nodes[node.kind];
  for (const [item, n] of Object.entries(def.yield)) {
    addItem(p, item, n);
    G.floaters.push({
      x: node.x + (Math.random() * 24 - 12), y: node.y - 30,
      text: `+${n} ${item === 'wood' ? '木材' : item === 'stone' ? '石料' : item === 'berry' ? '浆果' : '纤维'}`,
      color: '#ffe9a8', ttl: 1.1,
    });
  }
  const colors = { tree: '#c98f4e', rock: '#9aa3ad', bush: '#e0526e', grass: '#8fce6a' };
  burst(G, node.x, node.y - 10, 7, colors[node.kind]);
  sfx(node.kind === 'rock' ? 'stone' : node.kind === 'bush' || node.kind === 'grass' ? 'pickup' : 'chop');

  if (node.hp <= 0) {
    node.dead = true;
    burst(G, node.x, node.y, 14, colors[node.kind]);
    G.messages.push({ text: `${def.label}采集完了`, ttl: 1.6 });
    G.world.nodes = G.world.nodes.filter((n) => !n.dead);
  }
}

/** Passive pickup: berries lying near the player drift into the pack. */
export function updatePickups(G, dt) {
  // (Kept for future ground drops; gathering currently banks straight into
  // the inventory on hit, so this only animates the floater text.)
  for (const f of G.floaters) { f.ttl -= dt; f.y -= 22 * dt; }
  G.floaters = G.floaters.filter((f) => f.ttl > 0);
  for (const pt of G.particles) {
    pt.ttl -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 160 * dt;
  }
  G.particles = G.particles.filter((pt) => pt.ttl > 0);
}
