// Procedural maze generation and pathfinding. Pure logic, no DOM:
// the same functions drive the game, the hint trail, spirit patrols and tests.

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DIRS = [
  { name: 'up', dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { name: 'right', dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { name: 'down', dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { name: 'left', dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function key(x, y) { return x + ',' + y; }

// Recursive-backtracker maze, then a few walls are braided away so there are
// loops: a wrong turn costs time, never a hopeless dead end.
export function generateMaze(cols, rows, seed, braid = 0.12) {
  const rng = makeRng(seed);
  const cells = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false });
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? null : cells[y * cols + x];
  const stack = [at(0, rows - 1)];
  stack[0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS.map((d) => ({ d, next: at(cur.x + d.dx, cur.y + d.dy) }))
      .filter((o) => o.next && !o.next.seen);
    if (!options.length) { stack.pop(); continue; }
    const { d, next } = options[Math.floor(rng() * options.length)];
    cur.walls[d.wall] = false;
    next.walls[d.opposite] = false;
    next.seen = true;
    stack.push(next);
  }
  for (const cell of cells) {
    if (rng() < braid) {
      const closed = DIRS.filter((d) => cell.walls[d.wall] && at(cell.x + d.dx, cell.y + d.dy));
      if (closed.length) {
        const d = closed[Math.floor(rng() * closed.length)];
        cell.walls[d.wall] = false;
        at(cell.x + d.dx, cell.y + d.dy).walls[d.opposite] = false;
      }
    }
  }
  const start = { x: 0, y: rows - 1 };
  const dist = distances(cells, cols, rows, start);
  let exit = start, best = -1;
  for (const cell of cells) {
    const d = dist.get(key(cell.x, cell.y)) ?? 0;
    const cornerBonus = cell.x + (rows - 1 - cell.y);
    if (d + cornerBonus * 0.35 > best) { best = d + cornerBonus * 0.35; exit = { x: cell.x, y: cell.y }; }
  }
  return { cols, rows, cells, start, exit, rng };
}

export function neighbours(maze, x, y) {
  const cell = maze.cells[y * maze.cols + x];
  const out = [];
  for (const d of DIRS) {
    if (cell.walls[d.wall]) continue;
    const nx = x + d.dx, ny = y + d.dy;
    if (nx >= 0 && ny >= 0 && nx < maze.cols && ny < maze.rows) out.push({ x: nx, y: ny, dir: d.name });
  }
  return out;
}

export function canMove(maze, x, y, dirName) {
  return neighbours(maze, x, y).some((n) => n.dir === dirName);
}

export function distances(mazeOrCells, cols, rows, from) {
  const maze = Array.isArray(mazeOrCells) ? { cells: mazeOrCells, cols, rows } : mazeOrCells;
  const dist = new Map([[key(from.x, from.y), 0]]);
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i], d = dist.get(key(cur.x, cur.y));
    for (const n of neighbours(maze, cur.x, cur.y)) {
      if (!dist.has(key(n.x, n.y))) { dist.set(key(n.x, n.y), d + 1); queue.push(n); }
    }
  }
  return dist;
}

export function findPath(maze, from, to) {
  if (from.x === to.x && from.y === to.y) return [{ x: from.x, y: from.y }];
  const prev = new Map([[key(from.x, from.y), null]]);
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i];
    for (const n of neighbours(maze, cur.x, cur.y)) {
      const k = key(n.x, n.y);
      if (prev.has(k)) continue;
      prev.set(k, cur);
      if (n.x === to.x && n.y === to.y) {
        const path = [{ x: n.x, y: n.y }];
        let p = cur;
        while (p) { path.push({ x: p.x, y: p.y }); p = prev.get(key(p.x, p.y)); }
        return path.reverse();
      }
      queue.push(n);
    }
  }
  return null;
}

// Stars sit in far corners and dead ends so collecting them bends the route.
export function placeStars(maze, count, rng) {
  const dist = distances(maze, maze.cols, maze.rows, maze.start);
  const taken = new Set([key(maze.start.x, maze.start.y), key(maze.exit.x, maze.exit.y)]);
  const candidates = maze.cells
    .map((c) => ({
      x: c.x, y: c.y,
      deadEnd: Object.values(c.walls).filter(Boolean).length === 3,
      d: dist.get(key(c.x, c.y)) ?? 0,
      jitter: rng() * 14,
    }))
    .filter((c) => !taken.has(key(c.x, c.y)) && c.d > 4)
    .sort((a, b) => (b.d + (b.deadEnd ? 16 : 0) + b.jitter) - (a.d + (a.deadEnd ? 16 : 0) + a.jitter));
  const stars = [];
  for (const c of candidates) {
    if (stars.length >= count) break;
    if (stars.some((s) => Math.abs(s.x - c.x) + Math.abs(s.y - c.y) < 5)) continue;
    stars.push({ x: c.x, y: c.y, taken: false });
  }
  for (const c of candidates) {
    if (stars.length >= count) break;
    if (!stars.some((s) => s.x === c.x && s.y === c.y)) stars.push({ x: c.x, y: c.y, taken: false });
  }
  return stars;
}

export function placeSpirits(maze, count, rng) {
  const dist = distances(maze, maze.cols, maze.rows, maze.start);
  const far = maze.cells
    .filter((c) => (dist.get(key(c.x, c.y)) ?? 0) > maze.cols * 0.7)
    .sort(() => rng() - 0.5);
  const spirits = [];
  for (const c of far) {
    if (spirits.length >= count) break;
    if (spirits.some((s) => Math.abs(s.x - c.x) + Math.abs(s.y - c.y) < 6)) continue;
    spirits.push({ x: c.x, y: c.y, homeX: c.x, homeY: c.y, px: c.x, py: c.y, phase: rng() * 6.28 });
  }
  return spirits;
}
