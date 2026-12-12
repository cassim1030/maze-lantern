// Lantern Maze — game state and flow.
// Collect every lantern star to unlock the exit gate, dodge the night
// spirits, beat par time. Procedural mazes, filling map, timed + counted runs.
import { VIEW, MAZE_BOX, levelSpec, parSeconds, scoreRun, starRating } from './config.js';
import { generateMaze, placeStars, placeSpirits, findPath, canMove, neighbours, key, makeRng } from './maze.js';
import { drawGame, layoutButtons, cellCenter } from './render.js';
import { attachInput } from './input.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);

const state = {
  mode: 'title', level: 1, seed: 20261213, totalScore: 0,
  maze: null, stars: [], spirits: [], player: null,
  explored: new Set(), trail: [], steps: 0, seconds: 0, par: 60,
  hearts: 3, invuln: 0, hintPath: null, hintUntil: 0,
  particles: [], message: '', pointer: null, muted: false,
  score: 0, rating: 0, walkQueue: [], spiritTimer: 0, spec: null,
};

function announce(text) { statusEl.textContent = text; }

function burst(x, y, colour, n = 22) {
  const c = cellCenter(state, x, y);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
    state.particles.push({
      x: c.x, y: c.y, vx: Math.cos(a) * (60 + Math.random() * 130),
      vy: Math.sin(a) * (60 + Math.random() * 130) - 40,
      r: 2.5 + Math.random() * 3.5, life: 1, colour,
    });
  }
}

function exploreAround(x, y) {
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    if (Math.abs(dx) + Math.abs(dy) > 3) continue;
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < state.maze.cols && ny < state.maze.rows) {
      state.explored.add(key(nx, ny));
    }
  }
}

function newLevel(level, seed) {
  const spec = levelSpec(level);
  state.spec = spec;
  state.level = level;
  state.seed = seed;
  state.maze = generateMaze(spec.cols, spec.rows, seed, spec.braid);
  const rng = makeRng(seed ^ 0x9e3779b9);
  state.stars = placeStars(state.maze, spec.stars, rng);
  state.spirits = placeSpirits(state.maze, spec.spirits, rng);
  const { start, exit } = state.maze;
  state.player = { x: start.x, y: start.y, px: start.x, py: start.y, face: 'right' };
  state.explored = new Set();
  state.trail = [{ x: start.x, y: start.y }];
  state.steps = 0; state.seconds = 0; state.hearts = 3; state.invuln = 0;
  state.hintPath = null; state.hintUntil = 0; state.particles = [];
  state.walkQueue = []; state.spiritTimer = 0; state.message = '';
  const solution = findPath(state.maze, start, exit);
  state.par = parSeconds(solution ? solution.length : 40, spec.stars);
  exploreAround(start.x, start.y);
  exploreAround(exit.x, exit.y);
  announce('Level ' + level + '. Collect ' + spec.stars + ' lantern stars, then reach the exit.');
}

function startGame() {
  state.totalScore = 0;
  newLevel(1, state.seed);
  state.mode = 'playing';
  sfx.click();
}

function tryMove(dir) {
  if (state.mode !== 'playing') return false;
  state.walkQueue = [];
  return step(dir);
}

function step(dir) {
  const p = state.player;
  p.face = dir;
  if (!canMove(state.maze, p.x, p.y, dir)) { sfx.bump(); return false; }
  const next = neighbours(state.maze, p.x, p.y).find((n) => n.dir === dir);
  p.x = next.x; p.y = next.y;
  state.steps++;
  state.trail.push({ x: p.x, y: p.y });
  if (state.trail.length > 400) state.trail.shift();
  exploreAround(p.x, p.y);
  sfx.step();
  checkCell();
  return true;
}

function checkCell() {
  const p = state.player;
  const star = state.stars.find((s) => !s.taken && s.x === p.x && s.y === p.y);
  if (star) {
    star.taken = true;
    const got = state.stars.filter((s) => s.taken).length;
    burst(p.x, p.y, '#ffd166', 26);
    if (got === state.stars.length) {
      state.message = '⭐ ALL STARS LIT — EXIT OPEN!';
      sfx.unlock();
      burst(state.maze.exit.x, state.maze.exit.y, '#5ef2c8', 34);
    } else {
      state.message = '⭐ Star ' + got + ' of ' + state.stars.length + ' lit!';
      sfx.star(got);
    }
    announce(state.message);
  }
  if (p.x === state.maze.exit.x && p.y === state.maze.exit.y) {
    if (state.stars.every((s) => s.taken)) winLevel();
    else state.message = '🔒 Locked — light every ⭐ first!';
  }
  checkSpiritTouch();
}

function checkSpiritTouch() {
  if (state.mode !== 'playing' || state.invuln > 0) return;
  const p = state.player;
  const spirit = state.spirits.find((s) => s.x === p.x && s.y === p.y);
  if (!spirit) return;
  state.hearts--;
  state.invuln = 2.2;
  burst(p.x, p.y, '#b388ff', 30);
  sfx.hurt();
  spirit.x = spirit.homeX; spirit.y = spirit.homeY;
  spirit.px = spirit.homeX; spirit.py = spirit.homeY;
  if (state.hearts <= 0) {
    state.mode = 'lost';
    sfx.lose();
    announce('The lanterns went out. Try again.');
  } else {
    state.message = '👻 A spirit stole a heart! ' + state.hearts + ' left';
    announce(state.message);
  }
}

function winLevel() {
  state.mode = 'won';
  state.score = scoreRun({
    stars: state.stars.length, seconds: Math.floor(state.seconds),
    steps: state.steps, par: state.par, hearts: state.hearts,
  });
  state.rating = starRating(state.seconds, state.par, state.hearts);
  state.totalScore += state.score;
  burst(state.maze.exit.x, state.maze.exit.y, '#ffd166', 46);
  burst(state.maze.exit.x, state.maze.exit.y, '#5ef2c8', 36);
  sfx.win();
  announce('Level ' + state.level + ' clear. Score ' + state.score + '.');
}

function moveSpirits() {
  const p = state.player;
  for (const spirit of state.spirits) {
    const options = neighbours(state.maze, spirit.x, spirit.y);
    if (!options.length) continue;
    const distToPlayer = Math.abs(spirit.x - p.x) + Math.abs(spirit.y - p.y);
    let next;
    if (distToPlayer <= 5) {
      const path = findPath(state.maze, spirit, p);
      next = path && path.length > 1 ? path[1] : options[0];
      // Spirits are spooky, not perfect: sometimes they drift instead of chase.
      if (Math.random() < 0.3) next = options[Math.floor(Math.random() * options.length)];
    } else {
      next = options[Math.floor(Math.random() * options.length)];
    }
    spirit.x = next.x; spirit.y = next.y;
  }
  checkSpiritTouch();
}

function showHint() {
  if (state.mode !== 'playing') return;
  const target = state.stars.find((s) => !s.taken) || state.maze.exit;
  state.hintPath = findPath(state.maze, state.player, target);
  state.hintUntil = performance.now() / 1000 + 3.5;
  state.seconds += 5;
  state.message = '💡 Dotted path shown (+5s)';
  sfx.hint();
}

function action(id) {
  if (id === 'play' || id === 'retry') startGame();
  else if (id === 'next') { newLevel(state.level + 1, state.seed + state.level * 7919); state.mode = 'playing'; sfx.click(); }
  else if (id === 'replay') { newLevel(state.level, state.seed); state.mode = 'playing'; sfx.click(); }
  else if (id === 'restart') { newLevel(state.level, state.seed); state.mode = 'playing'; }
  else if (id === 'hint') showHint();
  else if (id === 'pause') {
    if (state.mode === 'playing') state.mode = 'paused';
    else if (state.mode === 'paused') state.mode = 'playing';
  }
  else if (id === 'resume') state.mode = 'playing';
  else if (id === 'sound') { state.muted = !isMuted(); setMuted(state.muted); if (!state.muted) sfx.click(); }
  else if (id === 'newmaze') {
    newLevel(state.level, Math.floor(Math.random() * 1e9));
    state.mode = 'playing'; sfx.click();
  }
}

function tap(point) {
  const btn = layoutButtons(state).find((b) =>
    point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h);
  if (btn) { action(btn.id); return; }
  if (state.mode !== 'playing') return;
  // Click a corridor and the keeper walks the maze route there.
  const cw = MAZE_BOX.w / state.maze.cols, ch = MAZE_BOX.h / state.maze.rows;
  const gx = Math.floor((point.x - MAZE_BOX.x) / cw);
  const gy = Math.floor((point.y - MAZE_BOX.y) / ch);
  if (gx < 0 || gy < 0 || gx >= state.maze.cols || gy >= state.maze.rows) return;
  const path = findPath(state.maze, state.player, { x: gx, y: gy });
  if (path && path.length > 1) state.walkQueue = path.slice(1);
}

attachInput(canvas, VIEW, {
  move: tryMove,
  confirm: () => {
    if (state.mode === 'title' || state.mode === 'lost') startGame();
    else if (state.mode === 'won') action('next');
    else if (state.mode === 'paused') state.mode = 'playing';
  },
  action,
  tap,
  pointer: (point) => { state.pointer = point; },
});

// Deterministic screenshot / self-test scenes (?shot=cover|play|win|title, ?test=1).
function walkAlong(path, fraction) {
  const n = Math.max(1, Math.floor(path.length * fraction));
  for (let i = 1; i < n && state.mode === 'playing'; i++) {
    const from = state.player, to = path[i];
    const dir = to.x > from.x ? 'right' : to.x < from.x ? 'left' : to.y > from.y ? 'down' : 'up';
    step(dir);
  }
  state.player.px = state.player.x; state.player.py = state.player.y;
}

function setupShot(kind) {
  if (kind === 'title') { newLevel(2, 4242); state.mode = 'title'; return; }
  if (kind === 'cover') {
    newLevel(2, 777); state.mode = 'playing';
    const star = state.stars[0];
    walkAlong(findPath(state.maze, state.player, star), 1);
    walkAlong(findPath(state.maze, state.player, state.maze.exit), 0.42);
    state.seconds = 47; showHint(); state.seconds = 52;
    state.message = '⭐ Star lit — exit still locked!';
    return;
  }
  if (kind === 'play') {
    newLevel(4, 31337); state.mode = 'playing';
    walkAlong(findPath(state.maze, state.player, state.stars[0]), 1);
    walkAlong(findPath(state.maze, state.player, state.stars.find((s) => !s.taken)), 0.55);
    state.seconds = 96;
    state.message = '👻 Spirits patrol the hedges…';
    return;
  }
  if (kind === 'win') {
    newLevel(1, 20261213); state.mode = 'playing';
    for (const star of [...state.stars]) {
      if (!star.taken) walkAlong(findPath(state.maze, state.player, star), 1);
    }
    state.seconds = 38;
    walkAlong(findPath(state.maze, state.player, state.maze.exit), 1);
  }
}

function selfTest() {
  const results = [];
  const ok = (name, cond) => results.push(name + ':' + (cond ? 'pass' : 'FAIL'));
  newLevel(1, 20261213); state.mode = 'playing';
  ok('maze-built', state.maze.cells.length === state.maze.cols * state.maze.rows);
  ok('exit-reachable', !!findPath(state.maze, state.maze.start, state.maze.exit));
  const before = state.steps;
  walkAlong(findPath(state.maze, state.player, state.stars[0]), 1);
  ok('moved-and-collected', state.steps > before && state.stars.some((s) => s.taken));
  ok('explored-grew', state.explored.size > 10);
  for (const star of [...state.stars]) if (!star.taken) walkAlong(findPath(state.maze, state.player, star), 1);
  walkAlong(findPath(state.maze, state.player, state.maze.exit), 1);
  ok('won', state.mode === 'won' && state.score > 0);
  action('next');
  ok('next-level', state.mode === 'playing' && state.level === 2);
  state.hearts = 1; state.invuln = 0;
  const spirit = state.spirits[0];
  spirit.x = state.player.x; spirit.y = state.player.y;
  checkSpiritTouch();
  ok('lost-on-last-heart', state.mode === 'lost');
  action('retry');
  ok('restarted', state.mode === 'playing' && state.level === 1 && state.hearts === 3);
  document.title = 'TEST ' + results.join(' ');
  statusEl.textContent = document.title;
  return results;
}

let last = performance.now();
let walkTimer = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  if (state.mode === 'playing') {
    state.seconds += dt;
    if (state.invuln > 0) state.invuln -= dt;
    walkTimer -= dt;
    if (state.walkQueue.length && walkTimer <= 0) {
      const to = state.walkQueue.shift();
      const from = state.player;
      const dir = to.x > from.x ? 'right' : to.x < from.x ? 'left' : to.y > from.y ? 'down' : 'up';
      if (!step(dir)) state.walkQueue = [];
      walkTimer = 0.13;
    }
    state.spiritTimer -= dt;
    if (state.spiritTimer <= 0) {
      moveSpirits();
      state.spiritTimer = state.spec.spiritPeriod;
    }
  }
  // Smooth gliding between cells
  const p = state.player;
  p.px += (p.x - p.px) * Math.min(1, dt * 14);
  p.py += (p.y - p.py) * Math.min(1, dt * 14);
  for (const spirit of state.spirits) {
    spirit.px += (spirit.x - spirit.px) * Math.min(1, dt * 7);
    spirit.py += (spirit.y - spirit.py) * Math.min(1, dt * 7);
  }
  state.particles = state.particles.filter((pt) => (pt.life -= dt * 1.4) > 0);
  for (const pt of state.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 260 * dt; }
  drawGame(ctx, state, t);
  requestAnimationFrame(frame);
}

const shot = params.get('shot');
if (shot) setupShot(shot);
else if (params.get('test')) { newLevel(1, 20261213); selfTest(); }
else newLevel(2, 777);
window.__lanternMaze = { state, action, tryMove, selfTest, newLevel };
requestAnimationFrame(frame);
