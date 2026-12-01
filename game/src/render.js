// render.js — every pixel is drawn by hand on canvas: the forest, the
// warden, the wolves, the firelight, the rain and the HUD, all in one
// ember-and-moss palette. No images, no fonts, no external files.

import { CONFIG, ITEM_LABELS, ITEM_COLORS, phaseAt, darknessAt } from './config.js';
import { costText } from './craft.js';
import { firelightFactor } from './world.js';

const VIEW_W = 1280;
const VIEW_H = 720;

export { VIEW_W, VIEW_H };

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/* ---------------- world ---------------- */

function drawGround(ctx, G) {
  const { x: cx, y: cy } = G.camera;
  // Mossy floor, tinted by the time of day.
  const dark = darknessAt(G.time);
  const base = ctx.createLinearGradient(0, 0, VIEW_W, VIEW_H);
  base.addColorStop(0, '#4a6b35');
  base.addColorStop(1, '#3c5a2e');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Dirt clearings.
  for (const p of G.world.patches) {
    const sx = p.x - cx, sy = p.y - cy;
    if (sx < -140 || sy < -140 || sx > VIEW_W + 140 || sy > VIEW_H + 140) continue;
    ctx.fillStyle = p.tone < 0.5 ? 'rgba(122, 94, 58, 0.35)' : 'rgba(96, 110, 52, 0.4)';
    ellipse(ctx, sx, sy, p.r, p.r * 0.62);
  }
  // World edge: the forest fades into burnt stumps.
  ctx.strokeStyle = 'rgba(40, 26, 18, 0.8)';
  ctx.lineWidth = 10;
  ctx.strokeRect(-cx + 5, -cy + 5, CONFIG.worldWidth - 10, CONFIG.worldHeight - 10);
  void dark;
}

function drawDecor(ctx, G) {
  const { x: cx, y: cy } = G.camera;
  for (const d of G.world.decor) {
    const sx = d.x - cx, sy = d.y - cy;
    if (sx < -30 || sy < -30 || sx > VIEW_W + 30 || sy > VIEW_H + 30) continue;
    if (d.kind === 'tuft') {
      ctx.strokeStyle = '#5d8a3c';
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(sx + i * 4 * d.s, sy);
        ctx.quadraticCurveTo(sx + i * 6 * d.s, sy - 9 * d.s, sx + i * 8 * d.s, sy - 13 * d.s);
        ctx.stroke();
      }
    } else if (d.kind === 'flower') {
      ctx.fillStyle = '#e8a34c';
      circle(ctx, sx, sy, 3 * d.s);
      ctx.fillStyle = '#f5d76e';
      circle(ctx, sx, sy, 1.5 * d.s);
    } else if (d.kind === 'pebble') {
      ctx.fillStyle = '#8a8f96';
      ellipse(ctx, sx, sy, 5 * d.s, 3.5 * d.s);
    } else {
      ctx.fillStyle = '#6e4f30';
      ellipse(ctx, sx, sy, 7 * d.s, 5 * d.s);
      ctx.fillStyle = '#8a6a42';
      ellipse(ctx, sx, sy - 1, 5 * d.s, 3.5 * d.s);
    }
  }
}

function drawNode(ctx, G, n) {
  const { x: cx, y: cy } = G.camera;
  const sx = n.x - cx, sy = n.y - cy;
  if (sx < -90 || sy < -120 || sx > VIEW_W + 90 || sy > VIEW_H + 90) return;
  const shake = n.shake ? Math.sin(G.time * 40) * n.shake * 3 : 0;
  if (n.shake) n.shake = Math.max(0, n.shake - 0.08);
  const s = n.size * (n.sprout ? 0.5 + 0.5 * Math.min(1, (G.time - (n.born || 0)) / 2) : 1);
  ctx.save();
  ctx.translate(sx + shake, sy);
  ctx.scale(s, s);
  if (n.kind === 'tree') {
    // Ember pine: dark trunk, layered moss-green canopy with ember tips.
    ctx.fillStyle = '#5a3d24';
    ctx.fillRect(-5, -6, 10, 26);
    ctx.fillStyle = '#2f5230';
    ctx.beginPath(); ctx.moveTo(0, -62); ctx.lineTo(-30, -8); ctx.lineTo(30, -8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a6338';
    ctx.beginPath(); ctx.moveTo(0, -48); ctx.lineTo(-24, -2); ctx.lineTo(24, -2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c96a2e';
    circle(ctx, -12, -34, 3); circle(ctx, 10, -44, 3); circle(ctx, 2, -20, 2.5);
    if (n.hp < n.max) { ctx.fillStyle = 'rgba(255,220,120,0.9)'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`${n.hp}/${n.max}`, 0, -70); }
  } else if (n.kind === 'rock') {
    ctx.fillStyle = '#7d838c';
    ctx.beginPath(); ctx.moveTo(-24, 8); ctx.lineTo(-16, -18); ctx.lineTo(6, -24); ctx.lineTo(24, -6); ctx.lineTo(18, 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#9aa3ad';
    ctx.beginPath(); ctx.moveTo(-14, -14); ctx.lineTo(2, -20); ctx.lineTo(12, -8); ctx.lineTo(-6, -4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5d646d';
    ellipse(ctx, 0, 10, 24, 5);
    if (n.hp < n.max) { ctx.fillStyle = 'rgba(255,220,120,0.9)'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(`${n.hp}/${n.max}`, 0, -32); }
  } else if (n.kind === 'bush') {
    ctx.fillStyle = '#2e5d33';
    ellipse(ctx, -10, -6, 16, 12); ellipse(ctx, 10, -8, 17, 13); ellipse(ctx, 0, -14, 15, 11);
    ctx.fillStyle = '#e0526e';
    circle(ctx, -12, -12, 3.4); circle(ctx, 8, -18, 3.4); circle(ctx, 14, -6, 3.2); circle(ctx, -2, -20, 3);
    ctx.fillStyle = '#ff8ba0';
    circle(ctx, -12, -13, 1.2); circle(ctx, 8, -19, 1.2);
  } else {
    ctx.strokeStyle = '#7fb069';
    ctx.lineWidth = 2.5;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 5, 4);
      ctx.quadraticCurveTo(i * 7, -10, i * 9, -16 - Math.abs(i));
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawBuilding(ctx, G, b) {
  const { x: cx, y: cy } = G.camera;
  const sx = b.x - cx, sy = b.y - cy;
  if (sx < -120 || sy < -120 || sx > VIEW_W + 120 || sy > VIEW_H + 120) return;
  if (b.kind === 'campfire') {
    const flick = Math.sin(G.time * 9 + b.x) * 0.5 + Math.sin(G.time * 13.7) * 0.5;
    ctx.fillStyle = '#7d838c';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ellipse(ctx, sx + Math.cos(a) * 20, sy + Math.sin(a) * 12, 6, 4.5);
    }
    ctx.fillStyle = '#8a6a42';
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(0.5); ctx.fillRect(-14, -3, 28, 6); ctx.restore();
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(-0.5); ctx.fillRect(-14, -3, 28, 6); ctx.restore();
    const fl = 1 + flick * 0.12;
    ctx.fillStyle = '#ff9a2e';
    ctx.beginPath(); ctx.moveTo(sx, sy - 34 * fl); ctx.quadraticCurveTo(sx + 12, sy - 8, sx, sy + 2); ctx.quadraticCurveTo(sx - 12, sy - 8, sx, sy - 34 * fl); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.moveTo(sx, sy - 20 * fl); ctx.quadraticCurveTo(sx + 7, sy - 4, sx, sy + 2); ctx.quadraticCurveTo(sx - 7, sy - 4, sx, sy - 20 * fl); ctx.fill();
  } else if (b.kind === 'wall') {
    ctx.fillStyle = '#7a5230';
    rr(ctx, sx - 26, sy - 30, 52, 40, 4); ctx.fill();
    ctx.fillStyle = '#96683d';
    for (let i = 0; i < 4; i++) ctx.fillRect(sx - 22 + i * 12, sy - 26, 8, 32);
    ctx.fillStyle = '#5a3d24';
    ctx.fillRect(sx - 26, sy - 12, 52, 5);
    ctx.fillStyle = '#c98f4e';
    circle(ctx, sx - 18, sy - 30, 2.5); circle(ctx, sx + 18, sy - 30, 2.5);
  }
}

function drawWolf(ctx, G, w) {
  const { x: cx, y: cy } = G.camera;
  const sx = w.x - cx, sy = w.y - cy;
  if (sx < -80 || sy < -80 || sx > VIEW_W + 80 || sy > VIEW_H + 80) return;
  const p = G.player;
  const dir = w.x < p.x ? 1 : -1; // face the player
  const run = w.state === 'chase' ? Math.sin(G.time * 14 + w.wobble) * 3 : 0;
  ctx.save();
  ctx.translate(sx, sy + run * 0.3);
  ctx.scale(dir, 1);
  ctx.fillStyle = w.flash > 0 ? '#d8dee9' : '#6d7683';
  ellipse(ctx, 0, -6, 22, 11); // body
  ellipse(ctx, 16, -12, 9, 8); // head
  ctx.beginPath(); ctx.moveTo(10, -18); ctx.lineTo(13, -27); ctx.lineTo(17, -18); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(18, -18); ctx.lineTo(21, -27); ctx.lineTo(24, -18); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#565e6a';
  ellipse(ctx, -18, -4, 10, 6); // tail
  ctx.strokeStyle = '#565e6a'; ctx.lineWidth = 3;
  for (const lx of [-10, 8]) {
    ctx.beginPath(); ctx.moveTo(lx, 2); ctx.lineTo(lx + (run ? 3 : 0), 10); ctx.stroke();
  }
  // Ember eyes — visible in the dark, the first warning a player gets.
  ctx.fillStyle = '#ffcf3d';
  circle(ctx, 18, -14, 2.2); circle(ctx, 22, -13, 1.6);
  ctx.fillStyle = '#1d2126';
  circle(ctx, 24, -10, 2);
  // Health ticks above a hurt wolf.
  if (w.hp < w.max) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(-16, -34, 32, 5);
    ctx.fillStyle = '#e0526e';
    ctx.fillRect(-16, -34, 32 * (w.hp / w.max), 5);
  }
  ctx.restore();
}

function drawPlayer(ctx, G) {
  const { x: cx, y: cy } = G.camera;
  const p = G.player;
  const sx = p.x - cx, sy = p.y - cy;
  const swing = p.swing > 0 ? Math.sin(p.swing * Math.PI) : 0;
  const walk = Math.hypot(p.vx, p.vy) > 10 ? Math.sin(G.time * 11) * 2 : 0;
  ctx.save();
  ctx.translate(sx, sy + walk * 0.2);
  if (p.flash > 0) ctx.globalAlpha = 0.6 + 0.4 * Math.sin(G.time * 40);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ellipse(ctx, 0, 12, 14, 5);
  // Cloak.
  ctx.fillStyle = '#3d5a3a';
  ctx.beginPath(); ctx.moveTo(0, -26); ctx.quadraticCurveTo(14, -10, 12, 10); ctx.lineTo(-12, 10); ctx.quadraticCurveTo(-14, -10, 0, -26); ctx.fill();
  ctx.fillStyle = '#547a4c';
  ctx.beginPath(); ctx.moveTo(0, -26); ctx.quadraticCurveTo(8, -12, 7, 8); ctx.lineTo(-7, 8); ctx.quadraticCurveTo(-8, -12, 0, -26); ctx.fill();
  // Hood + face.
  ctx.fillStyle = '#2e4a2c';
  circle(ctx, 0, -20, 10);
  ctx.fillStyle = '#f2c89b';
  circle(ctx, p.faceX * 3, -19 + p.faceY * 2, 6);
  ctx.fillStyle = '#1d2126';
  circle(ctx, p.faceX * 4 - 2, -20 + p.faceY * 2, 1.2);
  circle(ctx, p.faceX * 4 + 3, -20 + p.faceY * 2, 1.2);
  // Axe or spear, swung toward the mouse.
  const ang = Math.atan2(p.faceY, p.faceX) - 0.9 + swing * 1.5;
  ctx.save();
  ctx.translate(Math.cos(ang) * 14, Math.sin(ang) * 14 - 6);
  ctx.rotate(ang);
  ctx.fillStyle = '#8a6a42';
  ctx.fillRect(0, -2, 26, 4);
  if (p.spear) {
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath(); ctx.moveTo(26, -4); ctx.lineTo(38, 0); ctx.lineTo(26, 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff9a2e';
    circle(ctx, 26, 0, 2.5);
  } else {
    ctx.fillStyle = '#9aa3ad';
    ctx.beginPath(); ctx.moveTo(24, -8); ctx.lineTo(34, 0); ctx.lineTo(24, 8); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // Torch in the off hand.
  if (p.torch) {
    ctx.fillStyle = '#6e4f30';
    ctx.fillRect(-18, -4, 4, 12);
    ctx.fillStyle = '#ff9a2e';
    ctx.beginPath(); ctx.moveTo(-16, -14); ctx.quadraticCurveTo(-11, -6, -16, -2); ctx.quadraticCurveTo(-21, -6, -16, -14); ctx.fill();
  }
  ctx.restore();
}

function drawParticles(ctx, G) {
  const { x: cx, y: cy } = G.camera;
  for (const pt of G.particles) {
    ctx.globalAlpha = Math.max(0, pt.ttl / pt.max);
    ctx.fillStyle = pt.color;
    circle(ctx, pt.x - cx, pt.y - cy, pt.size);
  }
  ctx.globalAlpha = 1;
  for (const f of G.floaters) {
    ctx.globalAlpha = Math.min(1, f.ttl);
    ctx.fillStyle = f.color;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(f.text, f.x - cx, f.y - cy);
  }
  ctx.globalAlpha = 1;
}

/* ---------------- light, weather, danger cues ---------------- */

let lightCanvas = null;

function drawLighting(ctx, G) {
  const dark = darknessAt(G.time);
  if (dark <= 0.02 && G.world.rain.active === false) return;
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = VIEW_W; lightCanvas.height = VIEW_H;
  }
  const light = lightCanvas;
  const lctx = light.getContext('2d');
  lctx.globalCompositeOperation = 'source-over';
  lctx.clearRect(0, 0, VIEW_W, VIEW_H);
  lctx.fillStyle = `rgba(8, 10, 28, ${dark})`;
  lctx.fillRect(0, 0, VIEW_W, VIEW_H);
  lctx.globalCompositeOperation = 'destination-out';
  const { x: cx, y: cy } = G.camera;
  const holes = [];
  const fireF = firelightFactor(G);
  for (const b of G.buildings) {
    if (b.kind === 'campfire') holes.push({ x: b.x - cx, y: b.y - cy, r: 235 * fireF });
  }
  holes.push({ x: G.player.x - cx, y: G.player.y - cy, r: G.player.torch ? 135 : 70 });
  for (const h of holes) {
    const g = lctx.createRadialGradient(h.x, h.y, 10, h.x, h.y, h.r);
    g.addColorStop(0, 'rgba(0,0,0,0.95)');
    g.addColorStop(0.6, 'rgba(0,0,0,0.55)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath(); lctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); lctx.fill();
  }
  ctx.drawImage(light, 0, 0);
  // Warm tint around fires.
  for (const b of G.buildings) {
    if (b.kind !== 'campfire') continue;
    const sx = b.x - cx, sy = b.y - cy;
    const g = ctx.createRadialGradient(sx, sy, 5, sx, sy, 150 * fireF);
    g.addColorStop(0, 'rgba(255, 150, 50, 0.20)');
    g.addColorStop(1, 'rgba(255, 150, 50, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(sx, sy, 150 * fireF, 0, Math.PI * 2); ctx.fill();
  }
}

function drawRain(ctx, G) {
  if (!G.world.rain.active) return;
  ctx.strokeStyle = 'rgba(180, 200, 230, 0.45)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 90; i++) {
    const x = (i * 137.5 + G.time * 900) % (VIEW_W + 40) - 20;
    const y = (i * 89.3 + G.time * 1400) % (VIEW_H + 40) - 20;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 6, y + 16);
    ctx.stroke();
  }
}

function drawThreatArrows(ctx, G) {
  // Off-screen wolves get a red edge arrow, so the camera shows danger early.
  const { x: cx, y: cy } = G.camera;
  for (const w of G.wolves) {
    if (w.dead) continue;
    const sx = w.x - cx, sy = w.y - cy;
    if (sx > 0 && sx < VIEW_W && sy > 0 && sy < VIEW_H) continue;
    const ex = Math.max(24, Math.min(VIEW_W - 24, sx));
    const ey = Math.max(24, Math.min(VIEW_H - 24, sy));
    const ang = Math.atan2(sy - ey, sx - ex);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(ang);
    ctx.fillStyle = '#ff5d5d';
    ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-8, -8); ctx.lineTo(-8, 8); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ff8b8b';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('狼', ex, ey + 22);
  }
}

function drawGhost(ctx, G) {
  if (!G.buildSel) return;
  const recipe = CONFIG.recipes.find((r) => r.id === G.buildSel);
  if (!recipe || recipe.id === 'spear' || recipe.id === 'torch') return;
  const { ghostPosition, placementOk } = { ghostPosition: G._ghostPos, placementOk: G._ghostOk };
  if (!ghostPosition) return;
  const { x: cx, y: cy } = G.camera;
  const sx = ghostPosition.x - cx, sy = ghostPosition.y - cy;
  ctx.save();
  ctx.globalAlpha = 0.65;
  ctx.fillStyle = placementOk ? '#8fce6a' : '#ff5d5d';
  if (recipe.id === 'wall') { rr(ctx, sx - 26, sy - 30, 52, 40, 4); ctx.fill(); }
  else { circle(ctx, sx, sy, 26); }
  ctx.globalAlpha = 1;
  ctx.fillStyle = placementOk ? '#eaffea' : '#ffd7d7';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(placementOk ? `${recipe.name} · 点击放置` : '放不下', sx, sy - 38);
  ctx.restore();
}

/* ---------------- HUD ---------------- */

function bar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = 'rgba(10, 14, 10, 0.55)';
  rr(ctx, x, y, w, h, h / 2); ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0) { rr(ctx, x + 2, y + 2, (w - 4) * Math.max(0, Math.min(1, frac)), h - 4, (h - 4) / 2); ctx.fill(); }
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  rr(ctx, x, y, w, h, h / 2); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${icon} ${label}`, x + 8, y + h / 2 + 4);
}

function drawHUD(ctx, G) {
  const p = G.player;
  const pad = 16;
  // Health + hunger, top left.
  ctx.fillStyle = 'rgba(10, 14, 10, 0.45)';
  rr(ctx, pad - 6, pad - 6, 252, 66, 10); ctx.fill();
  bar(ctx, pad, pad, 240, 20, p.hp / CONFIG.player.maxHp, p.hp < 30 ? '#e05252' : '#7bc96f', `${Math.ceil(p.hp)} / ${CONFIG.player.maxHp}`, '生命');
  bar(ctx, pad, pad + 26, 240, 20, p.hunger / CONFIG.player.maxHunger, p.hunger < 25 ? '#e8a34c' : '#ffd166', `${Math.ceil(p.hunger)} / ${CONFIG.player.maxHunger}`, '饥饿');
  ctx.fillStyle = '#fff';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('空格吃东西 · 靠近篝火回血', pad, pad + 58);

  // Clock, top centre: phase name + time left in the run.
  const phase = phaseAt(G.time);
  const remain = Math.max(0, CONFIG.gameLength - G.time);
  const mm = Math.floor(remain / 60), ss = Math.floor(remain % 60);
  ctx.fillStyle = 'rgba(10, 14, 10, 0.55)';
  rr(ctx, VIEW_W / 2 - 130, 10, 260, 44, 10); ctx.fill();
  ctx.fillStyle = phase.name === 'night' ? '#c9b8ff' : phase.name === 'dusk' ? '#ffb347' : '#fff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${phase.label} · 剩 ${mm}:${String(ss).padStart(2, '0')}`, VIEW_W / 2, 28);
  ctx.fillStyle = '#d8e2c8';
  ctx.font = '12px system-ui, sans-serif';
  const dayFrac = G.time / CONFIG.gameLength;
  ctx.fillText(`第 1 夜 · 进度 ${Math.round(dayFrac * 100)}%`, VIEW_W / 2, 46);
  // Day progress ticks under the clock.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(VIEW_W / 2 - 110, 50, 220, 3);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(VIEW_W / 2 - 110, 50, 220 * dayFrac, 3);

  // Inventory, top right: two rows of items, then gear status.
  const items = ['wood', 'stone', 'berry', 'fiber', 'meat'];
  ctx.fillStyle = 'rgba(10, 14, 10, 0.45)';
  rr(ctx, VIEW_W - 236, 10, 226, 100, 10); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('背包', VIEW_W - 224, 30);
  ctx.font = '13px system-ui, sans-serif';
  items.forEach((item, i) => {
    const row = i < 3 ? 0 : 1;
    const col = i < 3 ? i : i - 3;
    const ix = VIEW_W - 224 + col * 74;
    const iy = 50 + row * 20;
    ctx.fillStyle = ITEM_COLORS[item];
    circle(ctx, ix + 6, iy - 4, 6);
    ctx.fillStyle = '#fff';
    ctx.fillText(`${ITEM_LABELS[item]} ${p.inv[item] || 0}`, ix + 16, iy);
  });
  // Spear / torch status line.
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(p.spear ? '烬矛已装备' : '未锻烬矛（按 4）', VIEW_W - 224, 96);
  ctx.fillText(p.torch ? '火把亮着' : '未点火把（按 3）', VIEW_W - 120, 96);

  // Build bar, bottom centre.
  const bw = 560, bx = (VIEW_W - bw) / 2, by = VIEW_H - 58;
  ctx.fillStyle = 'rgba(10, 14, 10, 0.6)';
  rr(ctx, bx, by, bw, 46, 10); ctx.fill();
  let cx = bx + 12;
  ctx.textAlign = 'left';
  for (const r of CONFIG.recipes) {
    const afford = Object.entries(r.cost).every(([it, n]) => (p.inv[it] || 0) >= n);
    const sel = G.buildSel === r.id;
    if (sel) {
      ctx.fillStyle = 'rgba(255, 209, 102, 0.25)';
      rr(ctx, cx - 6, by + 5, 128, 36, 8); ctx.fill();
    }
    ctx.fillStyle = afford ? '#fff' : '#9aa39a';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(`[${r.key}] ${r.name}`, cx, by + 20);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(costText(r), cx, by + 36);
    cx += 136;
  }
  ctx.fillStyle = '#d8e2c8';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WASD 移动 · 鼠标瞄准 · 点击采集 / 攻击 · 1-4 选建造 · 点击放置 · Esc 取消', VIEW_W / 2, VIEW_H - 66);

  // Toasts.
  ctx.textAlign = 'center';
  let ty = 120;
  for (const m of G.messages) {
    ctx.globalAlpha = Math.min(1, m.ttl);
    ctx.fillStyle = 'rgba(10, 14, 10, 0.65)';
    const w = ctx.measureText(m.text).width + 24;
    rr(ctx, VIEW_W / 2 - w / 2, ty, w, 26, 13); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(m.text, VIEW_W / 2, ty + 18);
    ty += 32;
  }
  ctx.globalAlpha = 1;

  // Kill / gather counters, bottom left.
  ctx.fillStyle = 'rgba(10, 14, 10, 0.45)';
  rr(ctx, 10, VIEW_H - 46, 210, 34, 8); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`击退 ${G.kills} 狼 · 采集 ${G.stats.gathered} 次 · 建造 ${G.stats.crafted} 件`, 20, VIEW_H - 24);

  if (p.flash > 0) {
    ctx.fillStyle = `rgba(224, 40, 40, ${p.flash * 0.35})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function drawTitle(ctx, G) {
  ctx.fillStyle = 'rgba(12, 18, 12, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('烬木林', VIEW_W / 2, 190);
  ctx.fillStyle = '#ff9a2e';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('E M B E R W O O D', VIEW_W / 2, 224);
  ctx.fillStyle = '#e8ecd9';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('一场大火烧过这片林子，余烬里又长出了新芽。', VIEW_W / 2, 268);
  ctx.fillText('你是最后的守林人：白天采集、建造，夜里在狼群的围攻下活到黎明。', VIEW_W / 2, 294);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('▶ 点击开始 · 5 分钟一局', VIEW_W / 2, 350);
  ctx.fillStyle = '#c9d4bd';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('WASD 移动 · 鼠标瞄准 · 点击 砍树 / 采石 / 摘浆果 / 攻击', VIEW_W / 2, 400);
  ctx.fillText('1 篝火（驱狼回血）  2 木墙（围营地）  3 火把（随身光）  4 烬矛（更强攻击）', VIEW_W / 2, 426);
  ctx.fillText('空格 吃浆果 / 兽肉  ·  M 静音  ·  R 重开', VIEW_W / 2, 452);
  ctx.fillStyle = '#8fa383';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('提示：先攒 5 木 3 石生起篝火，再围木墙——夜里没有光的地方，狼说了算。', VIEW_W / 2, 500);
}

function drawEnd(ctx, G) {
  ctx.fillStyle = 'rgba(12, 14, 12, 0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  const won = G.mode === 'win';
  ctx.fillStyle = won ? '#ffd166' : '#ff8b8b';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText(won ? '黎明，你活下来了' : '林子又安静了', VIEW_W / 2, 210);
  ctx.fillStyle = '#e8ecd9';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(won ? '第一缕阳光穿过烬木林，狼群退回了树影深处。' : G.endReason || '你倒下了。', VIEW_W / 2, 256);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(`存活 ${Math.floor(G.time)} 秒 · 采集 ${G.stats.gathered} 次 · 建造 ${G.stats.crafted} 件 · 击退 ${G.kills} 头狼`, VIEW_W / 2, 310);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('按 R 再来一局', VIEW_W / 2, 370);
}

/** Full frame render. */
export function render(ctx, G) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (G.mode === 'title') {
    // A quiet forest behind the title: render the world at noon.
    drawGround(ctx, G);
    drawDecor(ctx, G);
    const sorted = [...G.world.nodes].sort((a, b) => a.y - b.y);
    for (const n of sorted) drawNode(ctx, G, n);
    drawTitle(ctx, G);
    return;
  }

  const shakeX = G.shake > 0 ? (Math.random() - 0.5) * G.shake : 0;
  const shakeY = G.shake > 0 ? (Math.random() - 0.5) * G.shake : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  drawGround(ctx, G);
  drawDecor(ctx, G);
  const drawables = [];
  for (const n of G.world.nodes) drawables.push({ y: n.y, fn: () => drawNode(ctx, G, n) });
  for (const b of G.buildings) drawables.push({ y: b.y + 10, fn: () => drawBuilding(ctx, G, b) });
  for (const w of G.wolves) drawables.push({ y: w.y, fn: () => drawWolf(ctx, G, w) });
  drawables.push({ y: G.player.y, fn: () => drawPlayer(ctx, G) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();
  drawParticles(ctx, G);
  drawGhost(ctx, G);
  drawLighting(ctx, G);
  drawRain(ctx, G);
  ctx.restore();
  drawThreatArrows(ctx, G);
  drawHUD(ctx, G);
  if (G.mode === 'over' || G.mode === 'win') drawEnd(ctx, G);
}
