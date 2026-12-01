// main.js — Emberwood bootstrap and game loop. Owns the game state object
// `G` that every other module reads, steps the simulation, and renders it.

import { CONFIG, phaseAt } from './config.js';
import { createInput, moveVector, createKeyPressTracker } from './input.js';
import { createWorld, updateWorld } from './world.js';
import { createPlayer, updatePlayer, eatFood } from './player.js';
import { updateWolves, spawnPack } from './enemies.js';
import { attack, updatePickups } from './gather.js';
import { tryBuild, ghostPosition, placementOk, recipeById } from './craft.js';
import { render, VIEW_W, VIEW_H } from './render.js';
import { ensureAudio, startAmbience, setMuted, isMuted, sfx, crackle } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const input = createInput(canvas);
const keys = createKeyPressTracker(input);

function newGame() {
  const world = createWorld(20261201);
  const player = createPlayer(world.spawn.x, world.spawn.y);
  return {
    mode: 'title',
    time: 0,
    phase: 'day',
    world, player,
    buildings: [],
    wolves: [],
    particles: [],
    floaters: [],
    messages: [],
    camera: { x: world.spawn.x - VIEW_W / 2, y: world.spawn.y - VIEW_H / 2 },
    input,
    buildSel: null,
    stats: { gathered: 0, crafted: 0 },
    kills: 0,
    wolfTimer: 8,
    regrowTimer: 25,
    shake: 0,
    endReason: '',
    frozen: false, // screenshot scenes freeze the clock
    sfx,
    _ghostPos: null,
    _ghostOk: false,
  };
}

let G = newGame();

function startGame() {
  ensureAudio();
  startAmbience();
  G.mode = 'playing';
  G.messages.push({ text: '白天很安全——先砍树、采石、摘浆果', ttl: 4 });
  G.messages.push({ text: '按 1 生篝火，夜里它能救你的命', ttl: 4 });
}

/** Mouse position in logical (1280x720) canvas pixels. */
function logicalMouse() {
  const rect = canvas.getBoundingClientRect();
  const sx = VIEW_W / rect.width;
  const sy = VIEW_H / rect.height;
  return { x: input.mouseX * sx, y: input.mouseY * sy, cx: input.clickX * sx, cy: input.clickY * sy };
}

function updateCamera(dt) {
  const p = G.player;
  const lm = G._lm || logicalMouse();
  // Look slightly toward the mouse, so danger ahead is on screen early.
  const lookX = (lm.x + G.camera.x - p.x) * 0.14;
  const lookY = (lm.y + G.camera.y - p.y) * 0.14;
  const tx = p.x + lookX - VIEW_W / 2;
  const ty = p.y + lookY - VIEW_H / 2;
  const k = 1 - Math.exp(-6 * dt);
  G.camera.x += (tx - G.camera.x) * k;
  G.camera.y += (ty - G.camera.y) * k;
  G.camera.x = Math.max(0, Math.min(CONFIG.worldWidth - VIEW_W, G.camera.x));
  G.camera.y = Math.max(0, Math.min(CONFIG.worldHeight - VIEW_H, G.camera.y));
}

function step(dt) {
  // One-shot keys, valid in every mode.
  if (keys.pressed('KeyM')) setMuted(!isMuted());
  if (keys.pressed('KeyR') && G.mode !== 'title') {
    const keepFrozen = G.frozen;
    G = newGame();
    G.frozen = keepFrozen;
    if (keepFrozen) applyShotScene(G);
    else startGame();
    return;
  }

  if (G.mode === 'title') {
    if (input.clicked) {
      input.clicked = false;
      startGame();
    }
    updateCamera(dt);
    return;
  }
  if (G.mode === 'over' || G.mode === 'win') return;

  // Playing.
  const lm = logicalMouse();
  G._lm = lm;
  // Feed logical coordinates back so craft/ghost math agrees with the mouse.
  input.mouseX = lm.x; input.mouseY = lm.y;
  const aimX = G.camera.x + lm.x;
  const aimY = G.camera.y + lm.y;

  for (const r of CONFIG.recipes) {
    if (keys.pressed(`Digit${r.key}`) || keys.pressed(`Numpad${r.key}`)) {
      G.buildSel = G.buildSel === r.id ? null : r.id;
      if (G.buildSel) {
        const rec = recipeById(r.id);
        G.messages.push({ text: `${rec.name}：${rec.desc}（点击放置，Esc 取消）`, ttl: 3 });
      }
    }
  }
  if (keys.pressed('Escape')) G.buildSel = null;
  if (keys.pressed('Space')) eatFood(G);

  if (input.clicked) {
    input.clicked = false;
    if (G.buildSel) tryBuild(G);
    else attack(G);
  } else if (input.mouseDown && G.player.attackCd <= 0) {
    // Holding the mouse keeps swinging — gathering stays snappy.
    attack(G);
  }

  if (!G.frozen) {
    G.time += dt;
    if (G.time >= CONFIG.gameLength) {
      G.time = CONFIG.gameLength;
      G.mode = 'win';
      sfx('dawn');
    }
  }

  const move = moveVector(input);
  updatePlayer(G, dt, move, aimX, aimY);
  updateWorld(G, dt);
  updateWolves(G, dt);
  updatePickups(G, dt);

  // First nightfall: the pack arrives.
  if (G.phase === 'night' && G.wolves.length === 0 && !G._packSent) {
    G._packSent = true;
    spawnPack(G, 3);
  }

  // Build ghost preview for the renderer.
  if (G.buildSel) {
    const rec = recipeById(G.buildSel);
    if (rec && rec.id !== 'spear' && rec.id !== 'torch') {
      G._ghostPos = ghostPosition(G);
      G._ghostOk = placementOk(G, rec, G._ghostPos.x, G._ghostPos.y);
    } else { G._ghostPos = null; G._ghostOk = false; }
  } else { G._ghostPos = null; G._ghostOk = false; }

  for (const m of G.messages) m.ttl -= dt;
  G.messages = G.messages.filter((m) => m.ttl > 0);
  G.shake = Math.max(0, G.shake - dt * 22);
  updateCamera(dt);
  if (G.buildings.some((b) => b.kind === 'campfire')) crackle(0.12);
}

/* ---------------- screenshot scenes ----------------
   ?shot=day|gather|night|camp renders a real, playable state of the game
   with the clock frozen — the same code path the player sees. */

function nearestNode(kind) {
  let best = null, bestD = Infinity;
  for (const n of G.world.nodes) {
    if (n.kind !== kind) continue;
    const d = Math.hypot(n.x - G.player.x, n.y - G.player.y);
    if (d < bestD) { best = n; bestD = d; }
  }
  return best;
}

function applyShotScene(G) {
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (!shot) return false;
  const p = G.player;
  const spawn = G.world.spawn;
  G.mode = 'playing';
  G.frozen = true;
  if (shot === 'day') {
    G.time = 8;
    G.phase = phaseAt(G.time).name;
  } else if (shot === 'gather') {
    G.time = 55;
    G.phase = phaseAt(G.time).name;
    const tree = nearestNode('tree');
    p.x = tree.x - 60; p.y = tree.y + 20;
    p.faceX = 1; p.faceY = 0.2;
    p.inv = { wood: 6, stone: 4, berry: 3, fiber: 2, meat: 0 };
    tree.hp = 1;
    p.swing = 1;
    G.stats.gathered = 9;
    G.messages.push({ text: '砍倒这棵烬松，就够生篝火了', ttl: 99 });
    G.floaters.push({ x: tree.x + 44, y: tree.y + 26, text: '+3 木材', color: '#ffe9a8', ttl: 99 });
  } else if (shot === 'night') {
    G.time = 175;
    G.phase = phaseAt(G.time).name;
    p.inv = { wood: 12, stone: 8, berry: 5, fiber: 3, meat: 2 };
    p.torch = true;
    p.spear = true;
    G.buildings.push({ kind: 'campfire', x: spawn.x + 60, y: spawn.y + 40, hp: 999, born: 100 });
    G.buildings.push({ kind: 'wall', x: spawn.x - 90, y: spawn.y + 90, hp: 60, born: 120 });
    G.buildings.push({ kind: 'wall', x: spawn.x + 150, y: spawn.y + 90, hp: 60, born: 120 });
    p.x = spawn.x; p.y = spawn.y;
    const spots = [[-260, -140], [280, -60], [-180, 220], [240, 190]];
    for (const [dx, dy] of spots) {
      G.wolves.push({ x: spawn.x + dx, y: spawn.y + dy, hp: 30, max: 30, state: 'chase', biteCd: 0, growlCd: 3, wanderA: 0, wobble: 0, flash: 0, dead: false });
    }
    G.stats.gathered = 24; G.stats.crafted = 3; G.kills = 1;
    G.messages.push({ text: '夜幕降临，烬狼出没——别离开火光！', ttl: 99 });
  } else if (shot === 'camp') {
    G.time = 272;
    G.phase = phaseAt(G.time).name;
    p.inv = { wood: 9, stone: 6, berry: 8, fiber: 4, meat: 4 };
    p.torch = true;
    p.spear = true;
    p.hp = 82; p.hunger = 76;
    G.buildings.push({ kind: 'campfire', x: spawn.x, y: spawn.y + 30, hp: 999, born: 100 });
    G.buildings.push({ kind: 'wall', x: spawn.x - 110, y: spawn.y - 60, hp: 60, born: 120 });
    G.buildings.push({ kind: 'wall', x: spawn.x + 110, y: spawn.y - 60, hp: 60, born: 120 });
    G.buildings.push({ kind: 'wall', x: spawn.x - 110, y: spawn.y + 120, hp: 60, born: 120 });
    G.buildings.push({ kind: 'wall', x: spawn.x + 110, y: spawn.y + 120, hp: 60, born: 120 });
    p.x = spawn.x - 70; p.y = spawn.y + 75;
    G.wolves.push({ x: spawn.x + 420, y: spawn.y - 180, hp: 30, max: 30, state: 'stalk', biteCd: 0, growlCd: 3, wanderA: 0, wobble: 0, flash: 0, dead: false });
    G.stats.gathered = 41; G.stats.crafted = 6; G.kills = 3;
    G.messages.push({ text: '黎明了——你活过了这个夜晚', ttl: 99 });
  } else {
    return false;
  }
  updateCamera(1);
  return true;
}

// Test / automation handle: the same handle a playtest drives.
window.__emberwood = {
  get state() { return G; },
  start: startGame,
  reset() { G = newGame(); },
  setTime(t) { G.time = t; G.phase = phaseAt(t).name; },
  teleport(x, y) { G.player.x = x; G.player.y = y; updateCamera(1); },
};

applyShotScene(G);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  render(ctx, G);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
