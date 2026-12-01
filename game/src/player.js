// player.js — the ember warden: movement, hunger, health, eating and the
// swing of the axe / spear. Collision is a circle against nodes, walls and
// the world edge.

import { CONFIG, ITEM_LABELS } from './config.js';
import { sfx } from './audio.js';

export function createPlayer(x, y) {
  return {
    x, y, radius: CONFIG.player.radius,
    vx: 0, vy: 0,
    faceX: 0, faceY: 1, // aim direction (toward the mouse)
    hp: CONFIG.player.maxHp,
    hunger: CONFIG.player.maxHunger,
    inv: { wood: 0, stone: 0, berry: 0, fiber: 0, meat: 0 },
    spear: false,
    torch: false,
    attackCd: 0,
    swing: 0, // 0..1 swing animation progress
    swingId: 0,
    hurtCd: 0,
    flash: 0, // red damage flash timer
    steps: 0,
  };
}

export function addItem(player, item, n) {
  player.inv[item] = (player.inv[item] || 0) + n;
}

export function hasCost(player, cost) {
  return Object.entries(cost).every(([item, n]) => (player.inv[item] || 0) >= n);
}

export function payCost(player, cost) {
  for (const [item, n] of Object.entries(cost)) player.inv[item] -= n;
}

/** Eat the best food on hand: meat first if hurt, else berries. */
export function eatFood(G) {
  const p = G.player;
  const food = CONFIG.food;
  let choice = null;
  if (p.inv.meat > 0 && p.hp < CONFIG.player.maxHp - 10) choice = 'meat';
  else if (p.inv.berry > 0) choice = 'berry';
  else if (p.inv.meat > 0) choice = 'meat';
  if (!choice) {
    G.messages.push({ text: '背包里没有吃的——去摘些浆果', ttl: 2.5 });
    sfx('error');
    return;
  }
  p.inv[choice] -= 1;
  p.hunger = Math.min(CONFIG.player.maxHunger, p.hunger + food[choice].hunger);
  p.hp = Math.min(CONFIG.player.maxHp, p.hp + food[choice].hp);
  G.messages.push({ text: `吃了${food[choice].label}（饥饿 +${food[choice].hunger}）`, ttl: 2 });
  G.floaters.push({ x: p.x, y: p.y - 30, text: `+${food[choice].hunger} 饥饿`, color: '#ffd166', ttl: 1.2 });
  sfx('eat');
}

export function hurtPlayer(G, dmg, fromX, fromY) {
  const p = G.player;
  if (p.hurtCd > 0 || G.mode !== 'playing') return;
  p.hp -= dmg;
  p.hurtCd = 0.6;
  p.flash = 0.35;
  const dx = p.x - fromX, dy = p.y - fromY;
  const d = Math.hypot(dx, dy) || 1;
  p.x += (dx / d) * 14;
  p.y += (dy / d) * 14;
  G.shake = Math.max(G.shake, 5);
  G.floaters.push({ x: p.x, y: p.y - 28, text: `-${dmg}`, color: '#ff5d5d', ttl: 1 });
  sfx('hurt');
  if (p.hp <= 0) {
    p.hp = 0;
    G.mode = 'over';
    G.endReason = '被烬狼围攻，倒在了黎明之前';
  }
}

/** Move the player, resolve collisions, drain hunger and heal. */
export function updatePlayer(G, dt, move, aimX, aimY) {
  const p = G.player;
  const cfg = CONFIG.player;
  p.attackCd = Math.max(0, p.attackCd - dt);
  p.hurtCd = Math.max(0, p.hurtCd - dt);
  p.flash = Math.max(0, p.flash - dt);
  if (p.swing > 0) p.swing = Math.max(0, p.swing - dt / 0.28);

  // Aim follows the mouse.
  const ax = aimX - p.x, ay = aimY - p.y;
  const ad = Math.hypot(ax, ay);
  if (ad > 4) { p.faceX = ax / ad; p.faceY = ay / ad; }

  const speed = cfg.speed;
  let nx = p.x + move.x * speed * dt;
  let ny = p.y + move.y * speed * dt;
  nx = Math.max(p.radius + 8, Math.min(CONFIG.worldWidth - p.radius - 8, nx));
  ny = Math.max(p.radius + 8, Math.min(CONFIG.worldHeight - p.radius - 8, ny));

  // Circle collision against solid nodes (trees, rocks) and walls.
  const solids = [];
  for (const n of G.world.nodes) {
    if (n.kind === 'tree' || n.kind === 'rock') solids.push({ x: n.x, y: n.y, r: n.kind === 'tree' ? 20 : 24 });
  }
  for (const b of G.buildings) {
    if (b.kind === 'wall') solids.push({ x: b.x, y: b.y, r: 26 });
    if (b.kind === 'campfire') solids.push({ x: b.x, y: b.y, r: 20 });
  }
  for (const s of solids) {
    const dx = nx - s.x, dy = ny - s.y;
    const d = Math.hypot(dx, dy);
    const min = p.radius * 0.7 + s.r;
    if (d > 0.01 && d < min) { nx = s.x + (dx / d) * min; ny = s.y + (dy / d) * min; }
  }
  const moved = Math.hypot(nx - p.x, ny - p.y);
  p.x = nx; p.y = ny;
  p.vx = move.x * speed; p.vy = move.y * speed;
  p.steps += moved;

  // Hunger drains; starving drains health.
  p.hunger = Math.max(0, p.hunger - cfg.hungerDrain * dt);
  if (p.hunger <= 0) {
    p.hp -= cfg.starveDamage * dt;
    if (p.hp <= 0) {
      p.hp = 0;
      G.mode = 'over';
      G.endReason = '饥饿难耐，倒在了林间小径上';
    }
  }

  // Healing: campfire warmth, or a full belly.
  let nearFire = false;
  for (const b of G.buildings) {
    if (b.kind === 'campfire' && Math.hypot(p.x - b.x, p.y - b.y) < 120) nearFire = true;
  }
  if (nearFire && p.hp < cfg.maxHp) p.hp = Math.min(cfg.maxHp, p.hp + cfg.campfireHeal * dt);
  else if (p.hunger > 70 && p.hp < cfg.maxHp) p.hp = Math.min(cfg.maxHp, p.hp + cfg.wellFedHeal * dt);

  if (p.hunger < 25 && !p.lowHungerWarned) {
    p.lowHungerWarned = true;
    G.messages.push({ text: '饥饿难耐——快吃点东西（空格）', ttl: 3 });
  }
  if (p.hunger > 40) p.lowHungerWarned = false;
}
