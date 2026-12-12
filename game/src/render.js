// Canvas rendering: neon lantern-night maze, HUD, filling minimap, overlays.
import { VIEW, MAZE_BOX, PANEL, HUD, COLOURS as C } from './config.js';
import { key } from './maze.js';

export function cellSize(state) {
  return { w: MAZE_BOX.w / state.maze.cols, h: MAZE_BOX.h / state.maze.rows };
}
export function cellCenter(state, x, y) {
  const s = cellSize(state);
  return { x: MAZE_BOX.x + (x + 0.5) * s.w, y: MAZE_BOX.y + (y + 0.5) * s.h };
}
export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function layoutButtons(state) {
  const b = [];
  if (state.mode === 'title') b.push({ id: 'play', label: '▶  PLAY', x: 330, y: 468, w: 300, h: 66, primary: true });
  if (state.mode === 'won') {
    b.push({ id: 'next', label: 'NEXT LEVEL  ▶', x: 300, y: 500, w: 270, h: 62, primary: true });
    b.push({ id: 'replay', label: 'REPLAY', x: 590, y: 500, w: 170, h: 62 });
  }
  if (state.mode === 'lost') b.push({ id: 'retry', label: '↻  TRY AGAIN', x: 330, y: 486, w: 300, h: 66, primary: true });
  if (state.mode === 'paused') b.push({ id: 'resume', label: '▶  RESUME', x: 330, y: 452, w: 300, h: 66, primary: true });
  const px = PANEL.x + 22, pw = (PANEL.w - 56) / 2;
  b.push({ id: 'hint', label: '💡 HINT +5s', x: px, y: 560, w: pw, h: 48 });
  b.push({ id: 'pause', label: state.mode === 'paused' ? '▶ RESUME' : '❚❚ PAUSE', x: px + pw + 12, y: 560, w: pw, h: 48 });
  b.push({ id: 'sound', label: state.muted ? '🔇 SOUND OFF' : '🔊 SOUND ON', x: px, y: 618, w: pw, h: 48 });
  b.push({ id: 'newmaze', label: '🎲 NEW MAZE', x: px + pw + 12, y: 618, w: pw, h: 48 });
  return b;
}

function drawButton(ctx, btn, hover) {
  ctx.save();
  ctx.shadowColor = btn.primary ? 'rgba(255,209,102,.55)' : 'rgba(0,0,0,.4)';
  ctx.shadowBlur = btn.primary ? 22 : 8;
  rr(ctx, btn.x, btn.y, btn.w, btn.h, 16);
  ctx.fillStyle = btn.primary ? (hover ? '#ffe29a' : C.gold) : (hover ? '#2a3878' : '#1d2960');
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2;
  ctx.strokeStyle = btn.primary ? '#fff3c4' : C.panelEdge;
  ctx.stroke();
  ctx.fillStyle = btn.primary ? '#3a2403' : C.ink;
  ctx.font = '800 ' + (btn.h > 55 ? 27 : 19) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1);
  ctx.restore();
}

function drawHud(ctx, state) {
  rr(ctx, HUD.x, HUD.y, HUD.w, HUD.h, 18);
  ctx.fillStyle = C.panel; ctx.fill();
  ctx.strokeStyle = C.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = '900 30px system-ui, sans-serif'; ctx.fillStyle = C.gold;
  ctx.fillText('🏮 LANTERN MAZE', HUD.x + 22, HUD.y + 36);
  const got = state.stars.filter((s) => s.taken).length;
  const items = [
    ['LEVEL', String(state.level)],
    ['⏱ TIME', formatTime(state.seconds) + ' / ' + formatTime(state.par)],
    ['👣 STEPS', String(state.steps)],
    ['⭐ STARS', got + ' / ' + state.stars.length],
    ['♥ HEARTS', '♥'.repeat(state.hearts) + '♡'.repeat(Math.max(0, 3 - state.hearts))],
  ];
  let x = HUD.x + 372;
  for (const [label, value] of items) {
    ctx.font = '700 15px system-ui, sans-serif'; ctx.fillStyle = C.dim;
    ctx.fillText(label, x, HUD.y + 20);
    ctx.font = '900 27px system-ui, sans-serif';
    ctx.fillStyle = label.includes('HEARTS') ? C.coral : C.ink;
    ctx.fillText(value, x, HUD.y + 50);
    x += label.includes('TIME') ? 196 : 158;
  }
}

function starPath(ctx, cx, cy, r, rot) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r * 0.45 : r;
    const a = rot + (i * Math.PI) / 5 - Math.PI / 2;
    const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath();
}

function drawMaze(ctx, state, t) {
  const { maze } = state, s = cellSize(state);
  rr(ctx, MAZE_BOX.x - 8, MAZE_BOX.y - 8, MAZE_BOX.w + 16, MAZE_BOX.h + 16, 20);
  ctx.fillStyle = '#0d1533'; ctx.fill();
  ctx.strokeStyle = C.panelEdge; ctx.lineWidth = 2; ctx.stroke();

  for (const cell of maze.cells) {
    const x = MAZE_BOX.x + cell.x * s.w, y = MAZE_BOX.y + cell.y * s.h;
    const seen = state.explored.has(key(cell.x, cell.y));
    ctx.fillStyle = seen ? ((cell.x + cell.y) % 2 ? '#3d4fa0' : '#4658ad') : ((cell.x + cell.y) % 2 ? '#1c2652' : '#202b5c');
    ctx.fillRect(x, y, s.w + 1, s.h + 1);
  }
  // Golden trail of where you have walked: the map filling in, in the maze itself.
  ctx.fillStyle = 'rgba(247,201,72,.85)';
  for (const p of state.trail) {
    const c = cellCenter(state, p.x, p.y);
    ctx.beginPath(); ctx.arc(c.x, c.y, Math.min(s.w, s.h) * 0.11, 0, 6.29); ctx.fill();
  }
  // Hint path
  if (state.hintPath && t < state.hintUntil) {
    ctx.strokeStyle = C.mint; ctx.lineWidth = 5; ctx.setLineDash([2, 12]); ctx.lineCap = 'round';
    ctx.beginPath();
    state.hintPath.forEach((p, i) => {
      const c = cellCenter(state, p.x, p.y);
      i ? ctx.lineTo(c.x, c.y) : ctx.moveTo(c.x, c.y);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  // Hedge walls with lantern dots
  ctx.lineCap = 'round';
  for (const cell of maze.cells) {
    const x = MAZE_BOX.x + cell.x * s.w, y = MAZE_BOX.y + cell.y * s.h;
    const segs = [];
    if (cell.walls.n) segs.push([x, y, x + s.w, y]);
    if (cell.walls.w) segs.push([x, y, x, y + s.h]);
    if (cell.y === maze.rows - 1 && cell.walls.s) segs.push([x, y + s.h, x + s.w, y + s.h]);
    if (cell.x === maze.cols - 1 && cell.walls.e) segs.push([x + s.w, y, x + s.w, y + s.h]);
    for (const [x1, y1, x2, y2] of segs) {
      ctx.strokeStyle = C.hedgeDark; ctx.lineWidth = Math.min(s.w, s.h) * 0.34;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = C.hedgeTop; ctx.lineWidth = Math.min(s.w, s.h) * 0.20;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    if ((cell.x * 7 + cell.y * 13) % 6 === 0) {
      const pulse = 0.75 + 0.25 * Math.sin(t * 3 + cell.x + cell.y * 2);
      ctx.fillStyle = 'rgba(255,170,80,' + pulse + ')';
      ctx.shadowColor = '#ffb347'; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(x, y, 4.2, 0, 6.29); ctx.fill();
      ctx.shadowBlur = 0;
    }
  }
  // Fog over unexplored ground (exit and stars still glow through it)
  ctx.fillStyle = 'rgba(7,10,30,.42)';
  for (const cell of maze.cells) {
    if (!state.explored.has(key(cell.x, cell.y))) {
      ctx.fillRect(MAZE_BOX.x + cell.x * s.w, MAZE_BOX.y + cell.y * s.h, s.w + 1, s.h + 1);
    }
  }
  drawExit(ctx, state, t);
  for (const star of state.stars) if (!star.taken) drawStar(ctx, state, star, t);
  for (const spirit of state.spirits) drawSpirit(ctx, state, spirit, t);
  drawPlayer(ctx, state, t);
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawExit(ctx, state, t) {
  const s = cellSize(state), c = cellCenter(state, state.maze.exit.x, state.maze.exit.y);
  const open = state.stars.every((st) => st.taken);
  const w = s.w * 0.86, h = s.h * 0.92;
  ctx.save();
  if (open) {
    const grad = ctx.createLinearGradient(c.x, c.y - h * 2.4, c.x, c.y);
    grad.addColorStop(0, 'rgba(94,242,200,0)');
    grad.addColorStop(1, 'rgba(94,242,200,.5)');
    ctx.fillStyle = grad;
    ctx.fillRect(c.x - w * 0.36, c.y - h * 2.4, w * 0.72, h * 2.4);
    ctx.shadowColor = C.exit; ctx.shadowBlur = 26 + 10 * Math.sin(t * 4);
  }
  rr(ctx, c.x - w / 2, c.y - h / 2, w, h, w * 0.42);
  ctx.fillStyle = open ? '#0d7a55' : '#4a4368'; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = open ? C.mint : '#9a92c4'; ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = open ? '#eafff5' : '#cfc9ee';
  ctx.font = '900 ' + Math.max(15, s.w * 0.34) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(open ? 'EXIT' : '🔒', c.x, c.y - h * 0.12);
  if (!open) {
    const left = state.stars.filter((st) => !st.taken).length;
    ctx.font = '800 ' + Math.max(12, s.w * 0.30) + 'px system-ui, sans-serif';
    ctx.fillText('⭐×' + left, c.x, c.y + h * 0.26);
  } else {
    ctx.font = '900 ' + Math.max(14, s.w * 0.36) + 'px system-ui, sans-serif';
    ctx.fillText('➜', c.x, c.y + h * 0.26);
  }
  const label = open ? 'EXIT ➜ OPEN!' : 'EXIT 🔒 ⭐×' + state.stars.filter((st) => !st.taken).length;
  ctx.font = '900 21px system-ui, sans-serif';
  const lw = ctx.measureText(label).width + 30;
  const lx = Math.min(c.x - lw / 2, MAZE_BOX.x + MAZE_BOX.w - lw - 6);
  const ly = c.y + h / 2 + 8;
  rr(ctx, lx, ly, lw, 36, 18);
  ctx.fillStyle = open ? '#0d7a55' : 'rgba(10,14,38,.9)'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = open ? C.mint : C.gold; ctx.stroke();
  ctx.fillStyle = open ? '#eafff5' : C.gold;
  ctx.fillText(label, lx + lw / 2, ly + 19);
  ctx.restore();
}

function drawStar(ctx, state, star, t) {
  const s = cellSize(state), c = cellCenter(state, star.x, star.y);
  const bob = Math.sin(t * 3.2 + star.x * 1.7 + star.y) * 3;
  ctx.save();
  ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 22;
  starPath(ctx, c.x, c.y + bob, Math.min(s.w, s.h) * 0.34, Math.sin(t * 1.6 + star.x) * 0.35);
  ctx.fillStyle = C.gold; ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#fff0b3'; ctx.stroke();
  ctx.restore();
}

function drawSpirit(ctx, state, spirit, t) {
  const s = cellSize(state);
  const c = cellCenter(state, spirit.px, spirit.py);
  const r = Math.min(s.w, s.h) * 0.34;
  const wob = Math.sin(t * 5 + spirit.phase) * r * 0.14;
  ctx.save();
  ctx.shadowColor = C.violet; ctx.shadowBlur = 20;
  ctx.fillStyle = 'rgba(150,110,255,.92)';
  ctx.beginPath();
  ctx.arc(c.x, c.y + wob - r * 0.15, r, Math.PI, 0);
  ctx.lineTo(c.x + r, c.y + wob + r * 0.75);
  for (let i = 0; i < 4; i++) {
    ctx.lineTo(c.x + r - (i + 0.5) * (r / 2), c.y + wob + r * 0.42);
    ctx.lineTo(c.x + r - (i + 1) * (r / 2), c.y + wob + r * 0.75);
  }
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#1b1038';
  ctx.beginPath(); ctx.arc(c.x - r * 0.34, c.y + wob - r * 0.2, r * 0.15, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(c.x + r * 0.34, c.y + wob - r * 0.2, r * 0.15, 0, 6.29); ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx, state, t) {
  const s = cellSize(state);
  const c = cellCenter(state, state.player.px, state.player.py);
  const r = Math.min(s.w, s.h) * 0.36;
  ctx.save();
  const glow = ctx.createRadialGradient(c.x, c.y, r * 0.4, c.x, c.y, r * 4.6);
  glow.addColorStop(0, 'rgba(255,190,90,.5)');
  glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(c.x, c.y, r * 4.6, 0, 6.29); ctx.fill();
  if (state.invuln > 0 && Math.floor(t * 10) % 2) ctx.globalAlpha = 0.45;
  // Little lantern keeper: round body, paper lantern held ahead.
  ctx.shadowColor = '#ffb347'; ctx.shadowBlur = 18;
  ctx.fillStyle = '#ff8c42';
  ctx.beginPath(); ctx.arc(c.x, c.y, r * 0.82, 0, 6.29); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath(); ctx.arc(c.x, c.y - r * 0.12, r * 0.52, 0, 6.29); ctx.fill();
  const look = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[state.player.face] || [1, 0];
  ctx.fillStyle = '#33200a';
  ctx.beginPath(); ctx.arc(c.x + look[0] * r * 0.18 - r * 0.18, c.y - r * 0.18 + look[1] * r * 0.14, r * 0.10, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(c.x + look[0] * r * 0.18 + r * 0.18, c.y - r * 0.18 + look[1] * r * 0.14, r * 0.10, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#7a3b12'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(c.x, c.y + r * 0.02, r * 0.26, 0.25, Math.PI - 0.25); ctx.stroke();
  const lx = c.x + look[0] * r * 1.05, ly = c.y + look[1] * r * 1.05 + Math.sin(t * 6) * 2;
  ctx.fillStyle = '#ffe9a8'; ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 24;
  rr(ctx, lx - r * 0.30, ly - r * 0.38, r * 0.60, r * 0.76, r * 0.28); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
}

function drawMinimap(ctx, state) {
  const x0 = PANEL.x + 22, y0 = PANEL.y + 64, w = PANEL.w - 44, h = 196;
  const cw = w / state.maze.cols, ch = h / state.maze.rows;
  rr(ctx, x0 - 8, y0 - 8, w + 16, h + 16, 14);
  ctx.fillStyle = '#0d1533'; ctx.fill();
  ctx.strokeStyle = C.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  for (const cell of state.maze.cells) {
    if (!state.explored.has(key(cell.x, cell.y))) continue;
    ctx.fillStyle = '#4658ad';
    ctx.fillRect(x0 + cell.x * cw, y0 + cell.y * ch, cw + 0.6, ch + 0.6);
  }
  ctx.strokeStyle = C.hedgeTop; ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (const cell of state.maze.cells) {
    if (!state.explored.has(key(cell.x, cell.y))) continue;
    const x = x0 + cell.x * cw, y = y0 + cell.y * ch;
    ctx.beginPath();
    if (cell.walls.n) { ctx.moveTo(x, y); ctx.lineTo(x + cw, y); }
    if (cell.walls.w) { ctx.moveTo(x, y); ctx.lineTo(x, y + ch); }
    if (cell.walls.s) { ctx.moveTo(x, y + ch); ctx.lineTo(x + cw, y + ch); }
    if (cell.walls.e) { ctx.moveTo(x + cw, y); ctx.lineTo(x + cw, y + ch); }
    ctx.stroke();
  }
  ctx.fillStyle = C.exit;
  ctx.beginPath(); ctx.arc(x0 + (state.maze.exit.x + 0.5) * cw, y0 + (state.maze.exit.y + 0.5) * ch, 6, 0, 6.29); ctx.fill();
  ctx.fillStyle = C.gold;
  for (const star of state.stars) {
    if (star.taken || !state.explored.has(key(star.x, star.y))) continue;
    ctx.beginPath(); ctx.arc(x0 + (star.x + 0.5) * cw, y0 + (star.y + 0.5) * ch, 4, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = '#ff8c42'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x0 + (state.player.x + 0.5) * cw, y0 + (state.player.y + 0.5) * ch, 6.5, 0, 6.29); ctx.fill(); ctx.stroke();
}

function drawPanel(ctx, state) {
  rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 20);
  ctx.fillStyle = C.panel; ctx.fill();
  ctx.strokeStyle = C.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.font = '900 25px system-ui, sans-serif'; ctx.fillStyle = C.ink;
  ctx.fillText('🗺  MAP', PANEL.x + 22, PANEL.y + 30);
  const pct = Math.round((state.explored.size / state.maze.cells.length) * 100);
  ctx.textAlign = 'right'; ctx.fillStyle = C.mint;
  ctx.fillText(pct + '% explored', PANEL.x + PANEL.w - 22, PANEL.y + 30);
  ctx.textAlign = 'left';
  drawMinimap(ctx, state);
  const got = state.stars.filter((s) => s.taken).length;
  const lines = [
    ['⭐', 'Collect all ' + state.stars.length + ' stars (' + got + ' found)'],
    ['🚪', got === state.stars.length ? 'EXIT OPEN — run for the green gate!' : 'Exit unlocks when all stars are lit'],
    ['👻', 'Spirits steal a heart — keep away!'],
    ['⌨', 'Arrows/WASD · click corridor · swipe'],
    ['🏁', 'Beat par ' + formatTime(state.par) + ' for a 3-star run'],
  ];
  let y = PANEL.y + 298;
  for (const [icon, text] of lines) {
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(icon, PANEL.x + 22, y);
    ctx.font = '700 19px system-ui, sans-serif'; ctx.fillStyle = C.ink;
    ctx.fillText(text, PANEL.x + 58, y, PANEL.w - 76);
    y += 34;
  }
  if (state.message) {
    ctx.font = '900 24px system-ui, sans-serif';
    const tw = Math.min(560, ctx.measureText(state.message).width + 48);
    rr(ctx, MAZE_BOX.x + (MAZE_BOX.w - tw) / 2, MAZE_BOX.y + MAZE_BOX.h - 58, tw, 46, 23);
    ctx.fillStyle = 'rgba(10,14,38,.88)'; ctx.fill();
    ctx.strokeStyle = C.gold; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = C.gold; ctx.textAlign = 'center';
    ctx.fillText(state.message, MAZE_BOX.x + MAZE_BOX.w / 2, MAZE_BOX.y + MAZE_BOX.h - 34, tw - 24);
    ctx.textAlign = 'left';
  }
}

function overlayBox(ctx, title, subtitle, titleColour) {
  ctx.fillStyle = 'rgba(5,8,24,.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  rr(ctx, 190, 150, 580, 430, 28);
  ctx.fillStyle = 'rgba(18,26,61,.96)'; ctx.fill();
  ctx.strokeStyle = C.gold; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 58px system-ui, sans-serif'; ctx.fillStyle = titleColour;
  ctx.fillText(title, 480, 228, 540);
  ctx.font = '700 24px system-ui, sans-serif'; ctx.fillStyle = C.ink;
  subtitle.forEach((line, i) => ctx.fillText(line, 480, 292 + i * 36, 530));
}

function drawOverlay(ctx, state) {
  if (state.mode === 'title') {
    overlayBox(ctx, '🏮 LANTERN MAZE', [
      'Collect every ⭐ lantern star to unlock the EXIT gate.',
      'Dodge the 👻 night spirits. Beat the clock, count your steps.',
      'Arrows / WASD · click a corridor to walk there · swipe',
      'Your map fills in gold as you explore. How fast can you escape?',
    ], C.gold);
  } else if (state.mode === 'won') {
    const stars = '★★★'.slice(0, state.rating) + '☆☆☆'.slice(0, 3 - state.rating);
    overlayBox(ctx, '🎉 LEVEL ' + state.level + ' CLEAR!', [
      stars,
      '⏱ ' + formatTime(state.seconds) + '   👣 ' + state.steps + ' steps   ♥ ' + state.hearts + ' hearts left',
      'Score  ' + state.score + '      Total  ' + state.totalScore,
      'Next maze: bigger, more stars, faster spirits…',
    ], C.mint);
  } else if (state.mode === 'lost') {
    overlayBox(ctx, '🌑 LANTERNS OUT', [
      'The night spirits caught you three times.',
      '⏱ ' + formatTime(state.seconds) + '   👣 ' + state.steps + ' steps   ⭐ ' +
        state.stars.filter((s) => s.taken).length + '/' + state.stars.length,
      'Tip: press HINT for a dotted path (+5s), or click',
      'a far corridor and let the keeper walk the route.',
    ], C.coral);
  } else if (state.mode === 'paused') {
    overlayBox(ctx, '❚❚ PAUSED', ['Take a breath. The lanterns wait for you.'], C.ink);
  }
}

export function drawGame(ctx, state, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#141d47'); grad.addColorStop(1, C.night);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Fireflies
  ctx.fillStyle = 'rgba(255,220,140,.7)';
  for (let i = 0; i < 36; i++) {
    const x = (i * 173 + Math.sin(t * 0.7 + i * 2.1) * 26 + VIEW.width) % VIEW.width;
    const y = (i * 97 + Math.cos(t * 0.5 + i * 1.3) * 18 + VIEW.height) % VIEW.height;
    ctx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 1.4 + i));
    ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawMaze(ctx, state, t);
  drawPanel(ctx, state);
  drawHud(ctx, state);
  if (state.mode !== 'playing') drawOverlay(ctx, state);
  for (const btn of layoutButtons(state)) {
    const hover = state.pointer && state.pointer.x >= btn.x && state.pointer.x <= btn.x + btn.w &&
      state.pointer.y >= btn.y && state.pointer.y <= btn.y + btn.h;
    drawButton(ctx, btn, hover);
  }
}
