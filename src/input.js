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
    if (Math.hypot(pt.x - planimeter.tracer.x, pt.y - planimeter.tracer.y) <= CONFIG.hit.tracerRadius) {
      return 'tracer';
    }
    if (Math.hypot(pt.x - planimeter.pole.x, pt.y - planimeter.pole.y) <= CONFIG.hit.poleRadius) {
      return 'pole';
    }
    return null;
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

    if (dragging === 'pole') {
      planimeter.setPole(pt.x, pt.y);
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
    if (event.key === 'r' || event.key === 'R') {
      callbacks.onReset();
    } else if (event.key === 'n' || event.key === 'N') {
      callbacks.onNext();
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
