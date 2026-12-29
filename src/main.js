import { CONFIG } from './config.js';
import { buildShapes } from './geometry.js';
import { FresnelPlanimeter } from './planimeter.js';
import { renderScene } from './renderer.js';
import { attachInput } from './input.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const hud = {
  shape: document.getElementById('hud-shape'),
  target: document.getElementById('hud-target'),
  measured: document.getElementById('hud-measured'),
  accuracy: document.getElementById('hud-accuracy'),
  wheel: document.getElementById('hud-wheel'),
  resetBtn: document.getElementById('btn-reset'),
  nextBtn: document.getElementById('btn-next'),
};

const state = {
  width: window.innerWidth,
  height: window.innerHeight,
  shapes: [],
  shapeIndex: 0,
  planimeter: null,
  hovered: null,
  time: 0,
};

function pxToUnits2(pxArea) {
  return pxArea / (CONFIG.unitScale * CONFIG.unitScale);
}

function currentShape() {
  return state.shapes[state.shapeIndex];
}

function updateHud() {
  const shape = currentShape();
  if (!shape || !state.planimeter) return;

  const targetU2 = pxToUnits2(shape.areaPx);
  const measuredU2 = pxToUnits2(state.planimeter.measuredAreaPx);
  const deg = (state.planimeter.wheelAngle * 180) / Math.PI;

  hud.shape.textContent = shape.name;
  hud.target.textContent = `${targetU2.toFixed(2)} u²`;
  hud.measured.textContent = `${measuredU2.toFixed(2)} u²`;
  hud.wheel.textContent = `${deg.toFixed(1)}°`;

  if (measuredU2 < 0.05) {
    hud.accuracy.textContent = '—';
  } else {
    const error = Math.abs(measuredU2 - targetU2) / Math.max(targetU2, 0.001);
    const pct = Math.max(0, (1 - error) * 100);
    hud.accuracy.textContent = `${pct.toFixed(1)}%`;
  }
}

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  state.width = window.innerWidth;
  state.height = window.innerHeight;

  canvas.width = Math.floor(state.width * dpr);
  canvas.height = Math.floor(state.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  state.shapes = buildShapes(state.width, state.height);

  if (!state.planimeter) {
    const start = currentShape().points[0];
    state.planimeter = new FresnelPlanimeter(
      state.width * 0.22,
      state.height * 0.56,
      start.x,
      start.y
    );
    state.planimeter.resetTrace();
  }

  updateHud();
}

function resetTrace() {
  const start = currentShape().points[0];
  state.planimeter.tracer.x = start.x;
  state.planimeter.tracer.y = start.y;
  state.planimeter.resetTrace();
  updateHud();
}

function nextShape() {
  state.shapeIndex = (state.shapeIndex + 1) % state.shapes.length;
  resetTrace();
}

function loop(timestamp) {
  state.time = timestamp;
  renderScene(ctx, state.width, state.height, {
    planimeter: state.planimeter,
    shape: currentShape(),
    time: state.time,
    hovered: state.hovered,
  });
  requestAnimationFrame(loop);
}

resizeCanvas();
window.addEventListener('resize', resizeCanvas);

hud.resetBtn.addEventListener('click', resetTrace);
hud.nextBtn.addEventListener('click', nextShape);

attachInput(canvas, () => state, {
  onHover: (hovered) => {
    state.hovered = hovered;
  },
  onTrace: updateHud,
  onReset: resetTrace,
  onNext: nextShape,
});

requestAnimationFrame(loop);
