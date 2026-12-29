import { CONFIG } from './config.js';

/**
 * Pointer and keyboard input controller for dragging the tracer lens or pole.
 */
export function attachInput(canvas, getState, callbacks) {
  let dragging = null; // 'tracer' | 'pole' | null

  function getPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  }

  function hitTest(pt, planimeter) {
    const candidates = [
      {
        id: 'tracer',
        dist: Math.hypot(pt.x - planimeter.tracer.x, pt.y - planimeter.tracer.y),
        radius: CONFIG.hit.tracerRadius,
      },
      {
        id: 'pole',
        dist: Math.hypot(pt.x - planimeter.pole.x, pt.y - planimeter.pole.y),
        radius: CONFIG.hit.poleRadius,
      },
      {
        id: 'elbow',
        dist: Math.hypot(pt.x - planimeter.elbow.x, pt.y - planimeter.elbow.y),
        radius: 20,
      },
    ];

    if (planimeter.boundaryWheels) {
      candidates.push(
        {
          id: 'wheel0',
          dist: Math.hypot(pt.x - planimeter.boundaryWheels[0].x, pt.y - planimeter.boundaryWheels[0].y),
          radius: 16,
        },
        {
          id: 'wheel1',
          dist: Math.hypot(pt.x - planimeter.boundaryWheels[1].x, pt.y - planimeter.boundaryWheels[1].y),
          radius: 16,
        }
      );
    }

    let best = null;
    for (const c of candidates) {
      if (c.dist <= c.radius && (!best || c.dist < best.dist)) {
        best = c;
      }
    }
    return best ? best.id : null;
  }

  function onPointerDown(event) {
    const pt = getPoint(event);
    const { planimeter } = getState();
    const target = hitTest(pt, planimeter);

    if (target) {
      dragging = target;
      canvas.setPointerCapture(event.pointerId);
      canvas.style.cursor = 'grabbing';
    }
  }

  function onPointerMove(event) {
    const pt = getPoint(event);
    const { planimeter } = getState();

    if (dragging === 'tracer') {
      planimeter.moveTracer(pt.x, pt.y);
      callbacks.onTrace();
      return;
    }

    if (dragging === 'wheel0' || dragging === 'wheel1') {
      const idx = dragging === 'wheel0' ? 0 : 1;
      const wheel = planimeter.boundaryWheels[idx];
      const dx = pt.x - wheel.x;
      const dy = pt.y - wheel.y;
      planimeter.moveTracer(planimeter.tracer.x + dx, planimeter.tracer.y + dy);
      callbacks.onTrace();
      return;
    }

    if (dragging === 'pole') {
      const rect = canvas.getBoundingClientRect();
      const clampedX = Math.max(24, Math.min(rect.width - 24, pt.x));
      const clampedY = Math.max(76, Math.min(rect.height - 64, pt.y));
      planimeter.setPole(clampedX, clampedY);
      return;
    }

    if (dragging === 'elbow') {
      const dx = pt.x - planimeter.elbow.x;
      const dy = pt.y - planimeter.elbow.y;
      planimeter.moveTracer(planimeter.tracer.x + dx * 0.9, planimeter.tracer.y + dy * 0.9);
      callbacks.onTrace();
      return;
    }

    const hovered = hitTest(pt, planimeter);
    callbacks.onHover(hovered);
    canvas.style.cursor = hovered ? 'grab' : 'crosshair';
  }

  function onPointerUp(event) {
    if (dragging) {
      dragging = null;
      canvas.releasePointerCapture(event.pointerId);
      canvas.style.cursor = 'grab';
    }
  }

  function onKeyDown(event) {
    const key = event.key.toLowerCase();
    const step = event.shiftKey ? 3 : 10;
    const { planimeter } = getState();

    if (key === 'r') {
      callbacks.onReset();
      return;
    }
    if (key === 'n') {
      callbacks.onNext();
      return;
    }
    if (key === ' ') {
      event.preventDefault();
      planimeter.closeBoundary();
      callbacks.onTrace();
      return;
    }
    if (key === 'c') {
      planimeter.closeBoundary();
      callbacks.onTrace();
      return;
    }

    let dx = 0;
    let dy = 0;
    if (key === 'arrowleft' || key === 'a') dx -= step;
    if (key === 'arrowright' || key === 'd') dx += step;
    if (key === 'arrowup' || key === 'w') dy -= step;
    if (key === 'arrowdown' || key === 's') dy += step;

    if (dx !== 0 || dy !== 0) {
      event.preventDefault();
      if (event.altKey) {
        planimeter.nudgePole(dx, dy);
      } else {
        planimeter.nudgeTracer(dx, dy);
        callbacks.onTrace();
      }
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('keydown', onKeyDown);

  return () => {
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerup', onPointerUp);
    canvas.removeEventListener('pointercancel', onPointerUp);
    window.removeEventListener('keydown', onKeyDown);
  };
}
