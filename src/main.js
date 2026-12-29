import { CONFIG } from './config.js';
import { buildShapes } from './geometry.js';
import { FresnelPlanimeter } from './planimeter.js';
import { renderScene } from './renderer.js';
import { attachInput } from './input.js';
import { sound } from './audio.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const hud = {
  shape: document.getElementById('hud-shape'),
  target: document.getElementById('hud-target'),
  measured: document.getElementById('hud-measured'),
  accuracy: document.getElementById('hud-accuracy'),
  progressFill: document.getElementById('hud-progress-fill'),
  feedback: document.getElementById('hud-feedback'),
  wheel: document.getElementById('hud-wheel'),
  timer: document.getElementById('hud-timer'),
  resetBtn: document.getElementById('btn-reset'),
  nextBtn: document.getElementById('btn-next'),
  guideBtn: document.getElementById('btn-guide'),
  guideCloseBtn: document.getElementById('btn-guide-close'),
  guidePanel: document.getElementById('guide-panel'),
  completeModal: document.getElementById('complete-modal'),
  completeCard: document.querySelector('#complete-modal .complete-card'),
  completeKicker: document.querySelector('#complete-modal .complete-kicker'),
  completeTitle: document.getElementById('complete-title'),
  completeLevel: document.getElementById('complete-level'),
  completeTarget: document.getElementById('complete-target'),
  completeMeasured: document.getElementById('complete-measured'),
  completeAccuracy: document.getElementById('complete-accuracy'),
  completeRetryBtn: document.getElementById('btn-complete-retry'),
  completeNextBtn: document.getElementById('btn-complete-next'),
};

function showResultScreen({ won, title, kicker, targetU2, measuredU2, pct }) {
  const shape = currentShape();
  if (!hud.completeModal || !shape) return;
  if (won) sound.win();
  else sound.lose();

  if (hud.completeCard) {
    hud.completeCard.classList.toggle('lose', !won);
  }
  if (hud.completeKicker) {
    hud.completeKicker.textContent = kicker;
  }
  if (hud.completeTitle) {
    hud.completeTitle.textContent = title;
  }
  hud.completeLevel.textContent = shape.name;
  hud.completeTarget.textContent = `${targetU2.toFixed(2)} u²`;
  hud.completeMeasured.textContent = `${measuredU2.toFixed(2)} u²`;
  hud.completeAccuracy.textContent = `${pct.toFixed(1)}%`;
  if (hud.completeNextBtn) {
    hud.completeNextBtn.hidden = !won;
  }
  hud.completeModal.hidden = false;
}

const state = {
  width: window.innerWidth,
  height: window.innerHeight,
  shapes: [],
  shapeIndex: 0,
  planimeter: null,
  hovered: null,
  time: 0,
  lastFrame: 0,
  timeRemaining: 60,
  timedOut: false,
};

function levelTimeLimit(index) {
  return [60, 75, 75, 90, 90][index] || 75;
}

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

  if (hud.progressFill) {
    const ratio = Math.min(1, Math.max(0, measuredU2 / Math.max(targetU2, 0.001)));
    hud.progressFill.style.width = `${(ratio * 100).toFixed(1)}%`;
  }

  if (measuredU2 < 0.05) {
    hud.accuracy.textContent = '—';
    hud.accuracy.style.color = '';
    if (hud.feedback) hud.feedback.hidden = true;
  } else {
    const error = Math.abs(measuredU2 - targetU2) / Math.max(targetU2, 0.001);
    const pct = Math.max(0, (1 - error) * 100);
    const diff = measuredU2 - targetU2;
    const sign = diff >= 0 ? '+' : '';
    const closed = state.planimeter.isClosed;

    hud.accuracy.textContent = closed
      ? `${pct.toFixed(1)}% (${sign}${diff.toFixed(2)})`
      : `${pct.toFixed(1)}%`;
    hud.accuracy.style.color =
      pct >= 90 ? '#4be39b' : pct >= 70 ? '#f0b95b' : '#ff7b7b';

    if (hud.feedback) {
      hud.feedback.hidden = false;
      if (!closed) {
        hud.feedback.className = 'feedback-banner incomplete';
        hud.feedback.textContent = 'Incomplete trace — return to the start ring or press Space/C to close.';
      } else if (pct >= 90) {
        hud.feedback.className = 'feedback-banner success';
        hud.feedback.textContent = `Accurate boundary (${pct.toFixed(1)}%) — press N for the next shape.`;
        if (hud.completeModal && hud.completeModal.hidden) {
          showResultScreen({
            won: true,
            kicker: 'Survey Complete',
            title: 'Target Area Matched!',
            targetU2,
            measuredU2,
            pct,
          });
        }
      } else if (diff > 0) {
        hud.feedback.className = 'feedback-banner error';
        hud.feedback.textContent = `Incorrect trace: too large (${sign}${diff.toFixed(2)} u²). Press R to retry.`;
        if (hud.completeModal && hud.completeModal.hidden) {
          showResultScreen({
            won: false,
            kicker: 'Survey Failed',
            title: 'Area Too Large',
            targetU2,
            measuredU2,
            pct,
          });
        }
      } else {
        hud.feedback.className = 'feedback-banner error';
        hud.feedback.textContent = `Incorrect trace: too small (${diff.toFixed(2)} u²). Press R to retry.`;
        if (hud.completeModal && hud.completeModal.hidden) {
          showResultScreen({
            won: false,
            kicker: 'Survey Failed',
            title: 'Area Too Small',
            targetU2,
            measuredU2,
            pct,
          });
        }
      }
    }
  }
}

function resizeCanvas() {
  const prevW = state.width;
  const prevH = state.height;

  const rect = canvas.getBoundingClientRect();
  const width = Math.max(1, Math.floor(rect.width || window.innerWidth));
  const height = Math.max(1, Math.floor(rect.height || window.innerHeight));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  state.width = width;
  state.height = height;

  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Keep planimeter arm lengths proportional to the viewport
  const responsiveArm = Math.max(130, Math.min(260, Math.min(width, height) * 0.32));

  state.shapes = buildShapes(width, height);

  if (!state.planimeter) {
    const start = currentShape().points[0];
    state.planimeter = new FresnelPlanimeter(
      width * 0.22,
      height * 0.56,
      start.x,
      start.y
    );
    state.planimeter.poleLength = responsiveArm;
    state.planimeter.tracerLength = responsiveArm;
    state.planimeter.resetTrace();
  } else {
    state.planimeter.rescale(prevW, prevH, width, height, responsiveArm);
  }

  updateHud();
}

function resetTrace() {
  sound.reset();
  if (hud.completeModal) hud.completeModal.hidden = true;
  if (hud.completeCard) hud.completeCard.classList.remove('lose');
  if (hud.completeNextBtn) hud.completeNextBtn.hidden = false;
  if (hud.feedback) hud.feedback.hidden = true;

  state.timeRemaining = levelTimeLimit(state.shapeIndex);
  state.timedOut = false;
  state.lastFrame = performance.now();
  if (hud.timer) {
    hud.timer.textContent = `${Math.ceil(state.timeRemaining)}s`;
    hud.timer.style.color = '';
  }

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
  const dt = state.lastFrame ? Math.min(0.1, (timestamp - state.lastFrame) / 1000) : 0;
  state.lastFrame = timestamp;
  state.time = timestamp;

  const isComplete = hud.completeModal && !hud.completeModal.hidden;
  if (!isComplete && !state.timedOut) {
    state.timeRemaining = Math.max(0, state.timeRemaining - dt);
    if (hud.timer) {
      const secs = Math.ceil(state.timeRemaining);
      hud.timer.textContent = `${secs}s`;
      hud.timer.style.color = secs <= 8 ? '#ff7b7b' : secs <= 15 ? '#f0b95b' : '';
    }
    if (state.timeRemaining <= 0) {
      state.timedOut = true;
      const shape = currentShape();
      const targetU2 = shape ? pxToUnits2(shape.areaPx) : 0;
      const measuredU2 = state.planimeter ? pxToUnits2(state.planimeter.measuredAreaPx) : 0;
      const err = Math.abs(measuredU2 - targetU2) / Math.max(targetU2, 0.001);
      const pct = Math.max(0, (1 - err) * 100);
      if (hud.feedback) {
        hud.feedback.hidden = false;
        hud.feedback.className = 'feedback-banner error';
        hud.feedback.textContent = 'Time expired! Press R to retry this territory objective.';
      }
      showResultScreen({
        won: false,
        kicker: 'Time Expired',
        title: 'Survey Incomplete',
        targetU2,
        measuredU2,
        pct,
      });
    }
  }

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
if (hud.guideBtn && hud.guidePanel) {
  hud.guideBtn.addEventListener('click', () => {
    hud.guidePanel.hidden = !hud.guidePanel.hidden;
  });
}
if (hud.guideCloseBtn && hud.guidePanel) {
  hud.guideCloseBtn.addEventListener('click', () => {
    hud.guidePanel.hidden = true;
  });
}
if (hud.completeRetryBtn) {
  hud.completeRetryBtn.addEventListener('click', resetTrace);
}
if (hud.completeNextBtn) {
  hud.completeNextBtn.addEventListener('click', nextShape);
}

attachInput(canvas, () => state, {
  onHover: (hovered) => {
    state.hovered = hovered;
  },
  onTrace: () => {
    sound.traceTick();
    updateHud();
  },
  onReset: resetTrace,
  onNext: nextShape,
});

requestAnimationFrame(loop);
