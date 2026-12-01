// craft.js — the build bar: recipes, affordability, placement rules and the
// ghost preview. Crafting is the game's central trade-off: the same wood
// that walls the camp could have been a torch, and the same stone that
// lights a fire could have been a spear.

import { CONFIG, ITEM_LABELS } from './config.js';
import { hasCost, payCost } from './player.js';
import { sfx } from './audio.js';

export function recipeById(id) {
  return CONFIG.recipes.find((r) => r.id === id);
}

export function costText(recipe) {
  return Object.entries(recipe.cost)
    .map(([item, n]) => `${ITEM_LABELS[item]}${n}`)
    .join(' + ');
}

/** Can this recipe be afforded right now? */
export function canAfford(G, recipe) {
  return hasCost(G.player, recipe.cost);
}

/** Where a building would land: snapped to a 12px grid near the mouse. */
export function ghostPosition(G) {
  const p = G.player;
  const wx = G.camera.x + G.input.mouseX;
  const wy = G.camera.y + G.input.mouseY;
  // Buildings must be placed within reach of the player.
  const dx = wx - p.x, dy = wy - p.y;
  const d = Math.hypot(dx, dy);
  const maxReach = 170;
  let gx = wx, gy = wy;
  if (d > maxReach) { gx = p.x + (dx / d) * maxReach; gy = p.y + (dy / d) * maxReach; }
  return { x: Math.round(gx / 12) * 12, y: Math.round(gy / 12) * 12 };
}

/** Is the ghost spot free of nodes, buildings and the world edge? */
export function placementOk(G, recipe, gx, gy) {
  if (gx < 40 || gy < 40 || gx > CONFIG.worldWidth - 40 || gy > CONFIG.worldHeight - 40) return false;
  for (const n of G.world.nodes) {
    if (Math.hypot(n.x - gx, n.y - gy) < 52) return false;
  }
  for (const b of G.buildings) {
    if (Math.hypot(b.x - gx, b.y - gy) < 56) return false;
  }
  if (Math.hypot(G.player.x - gx, G.player.y - gy) < 40) return false;
  return true;
}

/** Place the selected building, or craft the spear / torch immediately. */
export function tryBuild(G) {
  const recipe = G.buildSel ? recipeById(G.buildSel) : null;
  if (!recipe) return;
  if (!canAfford(G, recipe)) {
    G.messages.push({ text: `材料不够：${recipe.name}需要${costText(recipe)}`, ttl: 2.5 });
    sfx('error');
    return;
  }
  if (recipe.id === 'spear') {
    if (G.player.spear) {
      G.messages.push({ text: '已经有一把烬矛了', ttl: 2 });
      return;
    }
    payCost(G.player, recipe.cost);
    G.player.spear = true;
    G.stats.crafted += 1;
    G.messages.push({ text: '锻出烬矛！攻击更远、伤害更高', ttl: 3 });
    sfx('craft');
    G.buildSel = null;
    return;
  }
  if (recipe.id === 'torch') {
    if (G.player.torch) {
      G.messages.push({ text: '火把已经点着了', ttl: 2 });
      return;
    }
    payCost(G.player, recipe.cost);
    G.player.torch = true;
    G.stats.crafted += 1;
    G.messages.push({ text: '点起火把！狼群不敢靠近这团光', ttl: 3 });
    sfx('craft');
    G.buildSel = null;
    return;
  }
  const g = ghostPosition(G);
  if (!placementOk(G, recipe, g.x, g.y)) {
    G.messages.push({ text: '这里放不下——离树、石头或别的建筑太近', ttl: 2.5 });
    sfx('error');
    return;
  }
  payCost(G.player, recipe.cost);
  G.buildings.push({ kind: recipe.id, x: g.x, y: g.y, hp: recipe.id === 'wall' ? 60 : 999, born: G.time });
  G.stats.crafted += 1;
  G.messages.push({ text: `建好了${recipe.name}`, ttl: 2.5 });
  sfx('craft');
  G.buildSel = null;
}
