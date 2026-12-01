// enemies.js — the ember wolves. They only hunt at night, circle the
// campfire's light instead of entering it, and shy away from a lit torch.
// Killing one drops meat: danger converted into dinner.

import { CONFIG } from './config.js';
import { addItem, hurtPlayer } from './player.js';
import { sfx } from './audio.js';

export function spawnWolf(G, x, y) {
  G.wolves.push({
    x, y, hp: CONFIG.wolf.hp, max: CONFIG.wolf.hp,
    state: 'stalk', // stalk → chase → bite, flee when fire is near
    biteCd: 0,
    growlCd: 2 + Math.random() * 4,
    wanderA: Math.random() * Math.PI * 2,
    wobble: Math.random() * Math.PI * 2,
    flash: 0,
    dead: false,
  });
}

/** Spawn a pack at the world edge, off-screen from the player. */
export function spawnPack(G, count) {
  const p = G.player;
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = 620 + Math.random() * 220;
    const x = Math.max(40, Math.min(CONFIG.worldWidth - 40, p.x + Math.cos(a) * d));
    const y = Math.max(40, Math.min(CONFIG.worldHeight - 40, p.y + Math.sin(a) * d));
    spawnWolf(G, x, y);
  }
  G.messages.push({ text: `狼嚎从${count > 1 ? '四面八方' : '远处'}传来——烬狼来了！`, ttl: 3 });
  sfx('growl');
}

/** Is this point inside any light the wolves fear? */
export function lightAt(G, x, y) {
  let best = 0;
  for (const b of G.buildings) {
    if (b.kind === 'campfire') {
      const d = Math.hypot(x - b.x, y - b.y);
      if (d < CONFIG.wolf.fearRadius) best = Math.max(best, CONFIG.wolf.fearRadius - d);
    }
  }
  if (G.player.torch) {
    const d = Math.hypot(x - G.player.x, y - G.player.y);
    if (d < CONFIG.wolf.torchFearRadius) best = Math.max(best, CONFIG.wolf.torchFearRadius - d);
  }
  return best;
}

export function updateWolves(G, dt) {
  const p = G.player;
  const cfg = CONFIG.wolf;
  const rainSlow = G.world.rain.active ? 0.92 : 1;

  // Night packs: a trickle of new wolves while the night lasts.
  if (G.phase === 'night') {
    G.wolfTimer -= dt;
    if (G.wolfTimer <= 0 && G.wolves.length < cfg.maxPack) {
      G.wolfTimer = 16 + Math.random() * 10;
      spawnPack(G, 1);
    }
  }

  for (const w of G.wolves) {
    if (w.dead) continue;
    w.biteCd = Math.max(0, w.biteCd - dt);
    w.flash = Math.max(0, w.flash - dt);
    w.growlCd -= dt;
    const dx = p.x - w.x, dy = p.y - w.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist, uy = dy / dist;

    // Firelight repels: a wolf inside the fear radius backs off.
    const fear = lightAt(G, w.x, w.y);
    if (fear > 0) {
      w.state = 'flee';
      w.x -= ux * cfg.speed * 0.9 * dt * rainSlow;
      w.y -= uy * cfg.speed * 0.9 * dt * rainSlow;
      if (fear < 12) w.state = 'stalk'; // circling the edge of the light
      continue;
    }

    if (G.phase === 'night' || dist < 260) {
      w.state = 'chase';
      const sp = dist < 320 ? cfg.chaseSpeed : cfg.speed;
      w.x += ux * sp * dt * rainSlow;
      w.y += uy * sp * dt * rainSlow;
      if (w.growlCd <= 0 && dist < 420) {
        w.growlCd = 5 + Math.random() * 5;
        sfx('growl');
      }
    } else {
      // Daytime: wolves slink away to the treeline.
      w.state = 'stalk';
      w.wanderA += dt * 0.4;
      w.x += Math.cos(w.wanderA) * 40 * dt;
      w.y += Math.sin(w.wanderA) * 40 * dt;
      if (dist > 900) w.dead = true; // wandered off, despawn quietly
    }

    // Bite when close enough.
    if (dist < cfg.attackRange && w.biteCd <= 0 && G.mode === 'playing') {
      w.biteCd = cfg.biteCooldown;
      hurtPlayer(G, cfg.biteDamage, w.x, w.y);
    }

    // Keep wolves out of walls and campfires.
    for (const b of G.buildings) {
      if (b.kind !== 'wall' && b.kind !== 'campfire') continue;
      const bx = w.x - b.x, by = w.y - b.y;
      const bd = Math.hypot(bx, by);
      const min = cfg.radius + (b.kind === 'wall' ? 26 : 20);
      if (bd > 0.01 && bd < min) { w.x = b.x + (bx / bd) * min; w.y = b.y + (by / bd) * min; }
    }
    w.x = Math.max(20, Math.min(CONFIG.worldWidth - 20, w.x));
    w.y = Math.max(20, Math.min(CONFIG.worldHeight - 20, w.y));
  }

  G.wolves = G.wolves.filter((w) => !w.dead);
}

/** Damage a wolf; returns true if it died. */
export function damageWolf(G, w, dmg, fromX, fromY) {
  w.hp -= dmg;
  w.flash = 0.25;
  const dx = w.x - fromX, dy = w.y - fromY;
  const d = Math.hypot(dx, dy) || 1;
  w.x += (dx / d) * 18;
  w.y += (dy / d) * 18;
  G.floaters.push({ x: w.x, y: w.y - 22, text: `-${dmg}`, color: '#ffd166', ttl: 0.9 });
  if (w.hp <= 0) {
    w.dead = true;
    G.kills += 1;
    addItem(G.player, 'meat', 2);
    G.floaters.push({ x: w.x, y: w.y - 40, text: '+2 兽肉', color: '#d97b4f', ttl: 1.6 });
    G.messages.push({ text: '击退一头烬狼，得到 2 份兽肉', ttl: 2.5 });
    burst(G, w.x, w.y, 10, '#8b93a1');
    sfx('wolfDie');
    return true;
  }
  return false;
}

/** Small particle burst helper (shared with gather). */
export function burst(G, x, y, n, color) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 120;
    G.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
      ttl: 0.5 + Math.random() * 0.4, max: 0.9, color,
      size: 2 + Math.random() * 3,
    });
  }
}
