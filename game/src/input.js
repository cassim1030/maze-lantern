// Keyboard, mouse and touch input, normalised into game actions.
const KEY_DIRS = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
};

export function attachInput(canvas, view, handlers) {
  const toView = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * view.width,
      y: ((event.clientY - rect.top) / rect.height) * view.height,
    };
  };
  let downAt = null;

  window.addEventListener('keydown', (event) => {
    const dir = KEY_DIRS[event.code];
    if (dir) { event.preventDefault(); handlers.move(dir); return; }
    if (event.code === 'Enter' || event.code === 'Space') { event.preventDefault(); handlers.confirm(); }
    if (event.code === 'KeyH') handlers.action('hint');
    if (event.code === 'KeyP' || event.code === 'Escape') handlers.action('pause');
    if (event.code === 'KeyM') handlers.action('sound');
    if (event.code === 'KeyR') handlers.action('restart');
  });
  canvas.addEventListener('pointermove', (event) => handlers.pointer(toView(event)));
  canvas.addEventListener('pointerdown', (event) => { downAt = toView(event); });
  canvas.addEventListener('pointerup', (event) => {
    const up = toView(event);
    if (!downAt) return;
    const dx = up.x - downAt.x, dy = up.y - downAt.y;
    downAt = null;
    if (Math.hypot(dx, dy) > 34) {
      handlers.move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    } else {
      handlers.tap(up);
    }
  });
}
