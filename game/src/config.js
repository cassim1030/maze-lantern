// Lantern Maze tuning: canvas layout, level curve, colours and scoring.
export const VIEW = { width: 1280, height: 720 };
export const MAZE_BOX = { x: 34, y: 104, w: 806, h: 582 };
export const PANEL = { x: 862, y: 104, w: 384, h: 582 };
export const HUD = { x: 34, y: 18, w: 1212, h: 70 };

export const COLOURS = {
  night: '#0b1026', deep: '#121a3d', panel: '#18224d', panelEdge: '#33438a',
  floor: '#232c5c', floorSeen: '#39498f', trail: '#f7c948',
  hedge: '#0e5f56', hedgeTop: '#17a589', hedgeDark: '#083f3a',
  ink: '#fff7e0', dim: '#b9c2ec', gold: '#ffd166', coral: '#ff6b6b',
  mint: '#5ef2c8', violet: '#b388ff', exit: '#39e6a3',
};

export function levelSpec(level) {
  const cols = Math.min(13 + level * 2, 27);
  const rows = Math.min(9 + level * 2, 19);
  return {
    level, cols, rows,
    stars: Math.min(2 + level, 7),
    spirits: Math.min(level, 5),
    braid: 0.10 + Math.min(level, 5) * 0.015,
    spiritPeriod: Math.max(0.62 - level * 0.045, 0.36),
  };
}

export function parSeconds(solutionSteps, stars) {
  return Math.round(solutionSteps * 1.15 + stars * 9 + 18);
}

export function scoreRun({ stars, seconds, steps, par, hearts }) {
  return Math.max(0, stars * 150 + Math.max(0, par - seconds) * 12 + hearts * 100 - steps * 2);
}

export function starRating(seconds, par, hearts) {
  if (seconds <= par && hearts >= 3) return 3;
  if (seconds <= par * 1.5) return 2;
  return 1;
}
