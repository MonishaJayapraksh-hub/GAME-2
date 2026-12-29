import { CONFIG } from './config.js';

/**
 * HTML5 Canvas 2D renderer for the Fresnel Planimeter drafting environment.
 */
export function renderScene(ctx, width, height, state) {
  const { planimeter, shape, time, hovered } = state;

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  drawBackground(ctx, width, height);
  drawDraftingGrid(ctx, width, height);

  if (shape) {
    drawFresnelAura(ctx, shape, planimeter, time);
    drawTargetShape(ctx, shape);
  }

  drawTraceTrail(ctx, planimeter);
  drawPlanimeter(ctx, planimeter, hovered);

  ctx.restore();
}

function drawBackground(ctx, width, height) {
  const grad = ctx.createRadialGradient(
    width * 0.54,
    height * 0.5,
    40,
    width * 0.54,
    height * 0.5,
    Math.max(width, height) * 0.72
  );
  grad.addColorStop(0, '#101d36');
  grad.addColorStop(1, CONFIG.colors.bg);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
}

function drawDraftingGrid(ctx, width, height) {
  const step = CONFIG.unitScale;
  const minor = step / 4;

  ctx.lineWidth = 1;

  // Minor grid
  ctx.beginPath();
  ctx.strokeStyle = CONFIG.colors.gridMinor;
  for (let x = 0; x <= width; x += minor) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
  }
  for (let y = 0; y <= height; y += minor) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
  }
  ctx.stroke();

  // Major grid
  ctx.beginPath();
  ctx.strokeStyle = CONFIG.colors.gridMajor;
  for (let x = 0; x <= width; x += step) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, height);
  }
  for (let y = 0; y <= height; y += step) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(width, y + 0.5);
  }
  ctx.stroke();
}

function drawFresnelAura(ctx, shape, planimeter, time) {
  const { tracer } = planimeter;
  const pulse = 0.5 + 0.5 * Math.sin(time * 0.002);

  // Subtle concentric Fresnel interference rings centered on the optical tracer lens
  ctx.save();
  for (let i = 1; i <= 4; i++) {
    const r = 22 + i * 18 + pulse * 3;
    ctx.beginPath();
    ctx.arc(tracer.x, tracer.y, r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(56, 217, 245, ${0.18 / i})`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();

  // Faint radial reference line from pole to tracer
  ctx.save();
  ctx.beginPath();
  ctx.setLineDash([4, 6]);
  ctx.moveTo(planimeter.pole.x, planimeter.pole.y);
  ctx.lineTo(tracer.x, tracer.y);
  ctx.strokeStyle = 'rgba(200, 214, 238, 0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  void shape;
}

function drawTargetShape(ctx, shape) {
  const pts = shape.points;
  if (!pts.length) return;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.closePath();

  ctx.fillStyle = CONFIG.colors.shapeFill;
  ctx.fill();

  ctx.lineWidth = 2;
  ctx.strokeStyle = CONFIG.colors.shapeStroke;
  ctx.stroke();

  // Start/guide marker on vertex 0
  ctx.beginPath();
  ctx.arc(pts[0].x, pts[0].y, 5, 0, Math.PI * 2);
  ctx.fillStyle = CONFIG.colors.shapeHighlight;
  ctx.fill();
  ctx.restore();
}

function drawTraceTrail(ctx, planimeter) {
  const trail = planimeter.trail;
  if (trail.length < 2) return;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(trail[0].x, trail[0].y);
  for (let i = 1; i < trail.length; i++) {
    ctx.lineTo(trail[i].x, trail[i].y);
  }
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = CONFIG.colors.traceGlow;
  ctx.lineWidth = 7;
  ctx.stroke();

  ctx.strokeStyle = CONFIG.colors.tracePath;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function drawPlanimeter(ctx, planimeter, hovered) {
  const { pole, elbow, tracer, wheelPos, wheelAngle } = planimeter;

  ctx.save();

  // Pole arm
  ctx.beginPath();
  ctx.moveTo(pole.x, pole.y);
  ctx.lineTo(elbow.x, elbow.y);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.strokeStyle = CONFIG.colors.armPole;
  ctx.lineWidth = 5;
  ctx.stroke();

  // Tracer arm
  ctx.beginPath();
  ctx.moveTo(elbow.x, elbow.y);
  ctx.lineTo(tracer.x, tracer.y);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.lineWidth = 10;
  ctx.stroke();

  ctx.strokeStyle = CONFIG.colors.armTracer;
  ctx.lineWidth = 5;
  ctx.stroke();

  // Integrating wheel dial mounted on tracer arm
  ctx.save();
  ctx.translate(wheelPos.x, wheelPos.y);
  ctx.rotate(wheelAngle);
  ctx.beginPath();
  ctx.arc(0, 0, CONFIG.arm.wheelRadius, 0, Math.PI * 2);
  ctx.fillStyle = '#0e192c';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = CONFIG.colors.armTracer;
  ctx.stroke();

  // Wheel index tick marks
  ctx.beginPath();
  ctx.moveTo(-CONFIG.arm.wheelRadius + 3, 0);
  ctx.lineTo(CONFIG.arm.wheelRadius - 3, 0);
  ctx.moveTo(0, -CONFIG.arm.wheelRadius + 3);
  ctx.lineTo(0, CONFIG.arm.wheelRadius - 3);
  ctx.strokeStyle = 'rgba(240, 185, 91, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  // Pole anchor
  ctx.beginPath();
  ctx.arc(pole.x, pole.y, hovered === 'pole' ? 13 : 11, 0, Math.PI * 2);
  ctx.fillStyle = CONFIG.colors.poleFill;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = CONFIG.colors.poleStroke;
  ctx.stroke();

  // Elbow joint
  ctx.beginPath();
  ctx.arc(elbow.x, elbow.y, 7, 0, Math.PI * 2);
  ctx.fillStyle = CONFIG.colors.jointFill;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = CONFIG.colors.jointStroke;
  ctx.stroke();

  // Optical Fresnel tracer lens
  const lensR = hovered === 'tracer' ? 17 : 15;
  ctx.beginPath();
  ctx.arc(tracer.x, tracer.y, lensR, 0, Math.PI * 2);
  ctx.fillStyle = CONFIG.colors.lensGlow;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = CONFIG.colors.lensRim;
  ctx.stroke();

  // Crosshair inside tracer lens
  ctx.beginPath();
  ctx.moveTo(tracer.x - 6, tracer.y);
  ctx.lineTo(tracer.x + 6, tracer.y);
  ctx.moveTo(tracer.x, tracer.y - 6);
  ctx.lineTo(tracer.x, tracer.y + 6);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.restore();
}
