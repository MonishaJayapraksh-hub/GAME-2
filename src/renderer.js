import { CONFIG } from './config.js';

/**
 * HTML5 Canvas 2D renderer for the Fresnel Planimeter drafting environment.
 */
export function renderScene(ctx, width, height, state) {
  const { planimeter, shape, time, hovered } = state;

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  const showFog = Boolean(shape && shape.fog);
  drawSky(ctx, width, height, time, showFog);
  drawOcean(ctx, width, height, time, showFog);
  drawLighthouseScenery(ctx, width, height, time);
  drawDraftingGrid(ctx, width, height);

  if (shape) {
    drawFresnelAura(ctx, shape, planimeter, time);
    drawTargetShape(ctx, shape, time, width, height, showFog);
  }

  drawTraceTrail(ctx, planimeter);
  if (showFog) {
    drawSeaFogAndRefraction(ctx, width, height, time, shape.fogIntensity || 1);
  }
  drawPlanimeter(ctx, planimeter, hovered);

  ctx.restore();
}

function drawSky(ctx, width, height, time, showFog = true) {
  const horizonY = height * 0.62;

  // Twilight coastal sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0, '#070e1d');
  skyGrad.addColorStop(0.55, '#0f2040');
  skyGrad.addColorStop(0.85, '#1d3a5f');
  skyGrad.addColorStop(1, '#31536b');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, horizonY + 2);

  // Subtle twinkling stars (deterministic positions)
  ctx.save();
  for (let i = 0; i < 42; i++) {
    const sx = ((i * 197.3) % 1) * width;
    const sy = ((i * 83.7) % 1) * (horizonY * 0.72);
    const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.0012 + i * 1.7));
    const r = (i % 5 === 0) ? 1.5 : 0.9;
    ctx.fillStyle = `rgba(220, 236, 255, ${twinkle * 0.75})`;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Moon & halo
  const moonX = width * 0.8;
  const moonY = height * 0.2;
  const halo = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 110);
  halo.addColorStop(0, 'rgba(255, 244, 214, 0.35)');
  halo.addColorStop(0.4, 'rgba(180, 215, 255, 0.12)');
  halo.addColorStop(1, 'rgba(180, 215, 255, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 110, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fff5d9';
  ctx.beginPath();
  ctx.arc(moonX, moonY, 20, 0, Math.PI * 2);
  ctx.fill();

  // Soft drifting cloud/fog bands (disabled in the introductory clear level)
  if (showFog) {
    ctx.save();
    const drift = (time * 0.008) % (width + 320);
    drawCloud(ctx, ((width * 0.25 + drift) % (width + 320)) - 160, height * 0.18, 120, 26);
    drawCloud(ctx, ((width * 0.65 + drift * 0.6) % (width + 320)) - 160, height * 0.28, 150, 30);
    drawCloud(ctx, ((width * 0.48 + drift * 0.4) % (width + 320)) - 160, height * 0.42, 110, 22);
    ctx.restore();
  }
}

function drawCloud(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(165, 198, 232, 0.08)';
  ctx.beginPath();
  ctx.ellipse(x, y, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
  ctx.ellipse(x - w * 0.28, y + h * 0.12, w * 0.32, h * 0.42, 0, 0, Math.PI * 2);
  ctx.ellipse(x + w * 0.28, y + h * 0.14, w * 0.34, h * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawOcean(ctx, width, height, time, showFog = true) {
  const horizonY = height * 0.62;
  const oceanH = height - horizonY;

  const waterGrad = ctx.createLinearGradient(0, horizonY, 0, height);
  waterGrad.addColorStop(0, '#103452');
  waterGrad.addColorStop(0.35, '#0b253d');
  waterGrad.addColorStop(1, '#061322');
  ctx.fillStyle = waterGrad;
  ctx.fillRect(0, horizonY, width, oceanH);

  // Horizon mist highlight (only when fog bands are active)
  if (showFog) {
    const mistGrad = ctx.createLinearGradient(0, horizonY - 6, 0, horizonY + 18);
    mistGrad.addColorStop(0, 'rgba(120, 190, 220, 0.22)');
    mistGrad.addColorStop(1, 'rgba(120, 190, 220, 0)');
    ctx.fillStyle = mistGrad;
    ctx.fillRect(0, horizonY - 6, width, 24);
  }

  // Moonlight shimmer path on water
  const moonX = width * 0.8;
  ctx.save();
  for (let i = 0; i < 16; i++) {
    const t = i / 16;
    const wy = horizonY + 8 + t * (oceanH - 18);
    const sway = Math.sin(time * 0.002 + i * 1.1) * (8 + t * 18);
    const segW = 24 + t * 72;
    ctx.fillStyle = `rgba(255, 241, 200, ${0.18 * (1 - t * 0.65)})`;
    ctx.fillRect(moonX + sway - segW * 0.5, wy, segW, 2);
  }
  ctx.restore();

  // Layered animated wave crests
  const layers = [
    { offset: 0.14, amp: 4, freq: 0.012, speed: 0.0009, color: 'rgba(84, 162, 204, 0.16)' },
    { offset: 0.36, amp: 6, freq: 0.009, speed: 0.0012, color: 'rgba(62, 138, 184, 0.14)' },
    { offset: 0.62, amp: 8, freq: 0.007, speed: 0.0015, color: 'rgba(42, 112, 158, 0.16)' },
    { offset: 0.84, amp: 10, freq: 0.006, speed: 0.0018, color: 'rgba(26, 82, 124, 0.18)' },
  ];

  ctx.save();
  for (const layer of layers) {
    const baseY = horizonY + oceanH * layer.offset;
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width; x += 24) {
      const y = baseY + Math.sin(x * layer.freq + time * layer.speed) * layer.amp;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fillStyle = layer.color;
    ctx.fill();
  }
  ctx.restore();
}

function drawLighthouseScenery(ctx, width, height, time) {
  const horizonY = height * 0.62;
  const cliffBaseY = height;
  const baseX = Math.max(120, width * 0.16);
  const cliffTopY = horizonY - 12;

  // Rocky coastal headland silhouette
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, cliffTopY + 34);
  ctx.quadraticCurveTo(baseX * 0.45, cliffTopY - 18, baseX, cliffTopY);
  ctx.quadraticCurveTo(baseX * 1.48, cliffTopY + 12, baseX * 1.95, horizonY + 46);
  ctx.quadraticCurveTo(baseX * 2.25, horizonY + 95, baseX * 1.8, cliffBaseY);
  ctx.lineTo(0, cliffBaseY);
  ctx.closePath();
  ctx.fillStyle = '#091321';
  ctx.fill();
  ctx.strokeStyle = 'rgba(110, 150, 190, 0.18)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Small keeper's cottage
  const cotX = baseX - 58;
  const cotY = cliffTopY + 2;
  ctx.fillStyle = '#122036';
  ctx.fillRect(cotX, cotY, 36, 22);
  ctx.beginPath();
  ctx.moveTo(cotX - 4, cotY);
  ctx.lineTo(cotX + 18, cotY - 14);
  ctx.lineTo(cotX + 40, cotY);
  ctx.closePath();
  ctx.fillStyle = '#1b2c47';
  ctx.fill();
  // Warm cottage window
  ctx.fillStyle = '#f5c76b';
  ctx.fillRect(cotX + 13, cotY + 7, 8, 9);

  // Lighthouse tower
  const towerBottomY = cliffTopY + 8;
  const towerH = Math.min(185, height * 0.25);
  const towerTopY = towerBottomY - towerH;
  const bottomW = 36;
  const topW = 20;

  // Sweeping Fresnel light beam behind lantern glass
  const lanternY = towerTopY - 12;
  const beamSweep = Math.sin(time * 0.00055) * 0.14;
  ctx.save();
  ctx.translate(baseX, lanternY);
  ctx.rotate(-0.08 + beamSweep);

  // Right beam cone
  const beamLen = Math.max(width * 0.85, 620);
  const rightBeam = ctx.createLinearGradient(0, 0, beamLen, 0);
  rightBeam.addColorStop(0, 'rgba(255, 240, 180, 0.34)');
  rightBeam.addColorStop(0.35, 'rgba(255, 232, 160, 0.12)');
  rightBeam.addColorStop(1, 'rgba(255, 232, 160, 0)');
  ctx.fillStyle = rightBeam;
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(beamLen, -95);
  ctx.lineTo(beamLen, 95);
  ctx.lineTo(0, 6);
  ctx.closePath();
  ctx.fill();

  // Left faint counter-beam
  const leftBeam = ctx.createLinearGradient(0, 0, -beamLen * 0.45, 0);
  leftBeam.addColorStop(0, 'rgba(255, 240, 180, 0.18)');
  leftBeam.addColorStop(1, 'rgba(255, 232, 160, 0)');
  ctx.fillStyle = leftBeam;
  ctx.beginPath();
  ctx.moveTo(0, -5);
  ctx.lineTo(-beamLen * 0.45, -55);
  ctx.lineTo(-beamLen * 0.45, 55);
  ctx.lineTo(0, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Tower body (classic white)
  ctx.beginPath();
  ctx.moveTo(baseX - bottomW * 0.5, towerBottomY);
  ctx.lineTo(baseX - topW * 0.5, towerTopY);
  ctx.lineTo(baseX + topW * 0.5, towerTopY);
  ctx.lineTo(baseX + bottomW * 0.5, towerBottomY);
  ctx.closePath();
  ctx.fillStyle = '#d7e2f0';
  ctx.fill();

  // Red maritime stripes
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#b9444a';
  const stripeH = towerH * 0.16;
  ctx.fillRect(baseX - bottomW, towerTopY + towerH * 0.2, bottomW * 2, stripeH);
  ctx.fillRect(baseX - bottomW, towerTopY + towerH * 0.56, bottomW * 2, stripeH);
  ctx.restore();

  // Subtle tower shading on right edge
  ctx.beginPath();
  ctx.moveTo(baseX + topW * 0.15, towerTopY);
  ctx.lineTo(baseX + topW * 0.5, towerTopY);
  ctx.lineTo(baseX + bottomW * 0.5, towerBottomY);
  ctx.lineTo(baseX + bottomW * 0.15, towerBottomY);
  ctx.closePath();
  ctx.fillStyle = 'rgba(10, 22, 40, 0.28)';
  ctx.fill();

  // Gallery balcony
  ctx.fillStyle = '#1d2d45';
  ctx.fillRect(baseX - topW * 0.85, towerTopY - 4, topW * 1.7, 6);

  // Lantern room glass
  ctx.fillStyle = '#fff0b3';
  ctx.fillRect(baseX - 8, towerTopY - 20, 16, 16);

  // Lantern room glow (layered pulsing Fresnel bloom)
  const bloomPulse = 1 + 0.08 * Math.sin(time * 0.0024);
  const glow = ctx.createRadialGradient(baseX, lanternY, 4, baseX, lanternY, 72 * bloomPulse);
  glow.addColorStop(0, 'rgba(255, 248, 210, 0.85)');
  glow.addColorStop(0.35, 'rgba(255, 232, 150, 0.32)');
  glow.addColorStop(1, 'rgba(255, 232, 150, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(baseX, lanternY, 72 * bloomPulse, 0, Math.PI * 2);
  ctx.fill();

  // Dome roof
  ctx.beginPath();
  ctx.arc(baseX, towerTopY - 20, 10, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = '#b9444a';
  ctx.fill();

  // Lightning finial
  ctx.beginPath();
  ctx.moveTo(baseX, towerTopY - 30);
  ctx.lineTo(baseX, towerTopY - 40);
  ctx.strokeStyle = '#d7e2f0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.restore();
}

function drawDraftingGrid(ctx, width, height) {
  const step = CONFIG.unitScale;
  const minor = step / 4;

  // Define structured measurement territory margin inside the viewport
  const padX = Math.max(24, Math.floor((width % step) * 0.5) + step * 0.5);
  const padY = Math.max(76, Math.floor((height % step) * 0.5) + step * 0.5);
  const cols = Math.max(4, Math.floor((width - padX * 2) / step));
  const rows = Math.max(3, Math.floor((height - padY * 2) / step));
  const gridW = cols * step;
  const gridH = rows * step;
  const x0 = Math.floor((width - gridW) * 0.5);
  const y0 = Math.floor((height - gridH) * 0.5);

  ctx.save();

  // Subtle translucent backdrop tint inside the measurement grid
  ctx.fillStyle = 'rgba(8, 18, 34, 0.22)';
  ctx.fillRect(x0, y0, gridW, gridH);

  // Minor subdivision lines
  ctx.beginPath();
  ctx.strokeStyle = 'rgba(108, 166, 255, 0.09)';
  ctx.lineWidth = 1;
  for (let x = x0; x <= x0 + gridW; x += minor) {
    ctx.moveTo(x + 0.5, y0);
    ctx.lineTo(x + 0.5, y0 + gridH);
  }
  for (let y = y0; y <= y0 + gridH; y += minor) {
    ctx.moveTo(x0, y + 0.5);
    ctx.lineTo(x0 + gridW, y + 0.5);
  }
  ctx.stroke();

  // Clear major grid cell boundary lines
  ctx.beginPath();
  ctx.strokeStyle = 'rgba(120, 195, 255, 0.28)';
  ctx.lineWidth = 1.2;
  for (let c = 0; c <= cols; c++) {
    const x = x0 + c * step + 0.5;
    ctx.moveTo(x, y0);
    ctx.lineTo(x, y0 + gridH);
  }
  for (let r = 0; r <= rows; r++) {
    const y = y0 + r * step + 0.5;
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + gridW, y);
  }
  ctx.stroke();

  // Major cell intersection crosshairs
  ctx.beginPath();
  ctx.strokeStyle = 'rgba(56, 217, 245, 0.42)';
  ctx.lineWidth = 1;
  for (let c = 0; c <= cols; c++) {
    for (let r = 0; r <= rows; r++) {
      const cx = x0 + c * step + 0.5;
      const cy = y0 + r * step + 0.5;
      ctx.moveTo(cx - 4, cy);
      ctx.lineTo(cx + 4, cy);
      ctx.moveTo(cx, cy - 4);
      ctx.lineTo(cx, cy + 4);
    }
  }
  ctx.stroke();

  // Outer territory boundary frame
  ctx.strokeStyle = 'rgba(56, 217, 245, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x0 + 0.5, y0 + 0.5, gridW, gridH);

  // Axis coordinate labels (A, B, C... across columns; 1, 2, 3... down rows)
  ctx.font = '600 10px "JetBrains Mono", Consolas, monospace';
  ctx.fillStyle = 'rgba(165, 210, 245, 0.72)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let c = 0; c < cols; c++) {
    const label = String.fromCharCode(65 + (c % 26));
    ctx.fillText(label, x0 + (c + 0.5) * step, y0 - 10);
  }
  ctx.textAlign = 'right';
  for (let r = 0; r < rows; r++) {
    ctx.fillText(String(r + 1), x0 - 8, y0 + (r + 0.5) * step);
  }

  ctx.restore();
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

function drawTargetShape(ctx, shape, time = 0, width = 800, height = 600, showFog = false) {
  const pts = shape.points;
  if (!pts.length) return;

  // Compute centroid for target badge and dynamic fog occlusion check
  let cx = 0;
  let cy = 0;
  for (const p of pts) {
    cx += p.x;
    cy += p.y;
  }
  cx /= pts.length;
  cy /= pts.length;

  // Dynamic visibility factor (1 = fully visible, lower = obscured by passing fog)
  let visibility = 1;
  if (showFog) {
    const intensity = shape.fogIntensity || 1;
    const banks = [
      { yFrac: 0.32, h: 150, speed: 0.028 * intensity },
      { yFrac: 0.52, h: 190, speed: -0.021 * intensity },
      { yFrac: 0.71, h: 160, speed: 0.034 * intensity },
    ];
    let occlusion = 0;
    const span = width + 420;
    for (let i = 0; i < banks.length; i++) {
      const b = banks[i];
      const raw = (time * b.speed + i * 290) % span;
      const bx = raw < 0 ? raw + span - 210 : raw - 210;
      const by = height * b.yFrac + Math.sin(time * 0.0006 + i * 2) * 14;
      const dx = (cx - bx) / 260;
      const dy = (cy - by) / (b.h * 0.65);
      const d = Math.hypot(dx, dy);
      if (d < 1) {
        occlusion = Math.max(occlusion, (1 - d) * Math.min(0.88, 0.55 * intensity));
      }
    }
    visibility = Math.max(0.14, 1 - occlusion);
  }

  ctx.save();
  ctx.globalAlpha = visibility;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.closePath();

  ctx.fillStyle = CONFIG.colors.shapeFill;
  ctx.fill();

  // Base perimeter outline
  ctx.lineWidth = 2;
  ctx.strokeStyle = CONFIG.colors.shapeStroke;
  ctx.stroke();

  // Animated dashed guide outline flowing along the target boundary
  ctx.setLineDash([10, 10]);
  ctx.lineDashOffset = -(time * 0.025);
  ctx.strokeStyle = 'rgba(240, 185, 91, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.setLineDash([]);

  const targetU2 = shape.areaPx / (CONFIG.unitScale * CONFIG.unitScale);
  const label = `TARGET ${targetU2.toFixed(2)} u²`;
  ctx.font = '600 11px "JetBrains Mono", Consolas, monospace';
  const tw = ctx.measureText(label).width;
  const bw = tw + 18;
  const bh = 22;

  ctx.fillStyle = 'rgba(8, 18, 34, 0.72)';
  ctx.strokeStyle = 'rgba(56, 217, 245, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(cx - bw * 0.5, cy - bh * 0.5, bw, bh, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#e6eefb';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, cy + 0.5);

  // Cardinal/vertex waypoint markers along the target boundary
  const step = Math.max(1, Math.floor(pts.length / 8));
  for (let i = step; i < pts.length; i += step) {
    ctx.beginPath();
    ctx.arc(pts[i].x, pts[i].y, 3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(56, 217, 245, 0.65)';
    ctx.fill();
  }

  // Start/guide marker on vertex 0 with subtle halo
  ctx.beginPath();
  ctx.arc(pts[0].x, pts[0].y, 10, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(240, 185, 91, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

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
  if (planimeter.isClosed) {
    ctx.closePath();
    ctx.fillStyle = 'rgba(75, 227, 155, 0.16)';
    ctx.fill();
  }
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = CONFIG.colors.traceGlow;
  ctx.lineWidth = 7;
  ctx.stroke();

  ctx.strokeStyle = CONFIG.colors.tracePath;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Pulsing start node cue when player has started tracing and can close the loop
  if (!planimeter.isClosed && trail.length > 18) {
    const sp = planimeter.startPoint;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 12, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(75, 227, 155, 0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

function drawSeaFogAndRefraction(ctx, width, height, time, intensity = 1) {
  ctx.save();

  // Drifting translucent sea fog banks passing across the territory grid
  const banks = [
    { yFrac: 0.32, h: 150, speed: 0.028 * intensity, alpha: Math.min(0.45, 0.22 * intensity), tint: '170, 205, 225' },
    { yFrac: 0.52, h: 190, speed: -0.021 * intensity, alpha: Math.min(0.5, 0.26 * intensity), tint: '150, 190, 215' },
    { yFrac: 0.71, h: 160, speed: 0.034 * intensity, alpha: Math.min(0.42, 0.2 * intensity), tint: '160, 198, 220' },
  ];

  for (let i = 0; i < banks.length; i++) {
    const b = banks[i];
    const span = width + 420;
    const raw = (time * b.speed + i * 290) % span;
    const bx = raw < 0 ? raw + span - 210 : raw - 210;
    const by = height * b.yFrac + Math.sin(time * 0.0006 + i * 2) * 14;

    const grad = ctx.createRadialGradient(bx, by, 20, bx, by, 260);
    grad.addColorStop(0, `rgba(${b.tint}, ${b.alpha})`);
    grad.addColorStop(0.55, `rgba(${b.tint}, ${b.alpha * 0.45})`);
    grad.addColorStop(1, `rgba(${b.tint}, 0)`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(bx, by, 260, b.h * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Moving diagonal Fresnel refraction bands sweeping across the viewport
  const bandCount = 3;
  const cycle = width + height;
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < bandCount; i++) {
    const pos = ((time * 0.045 + i * (cycle / bandCount)) % cycle) - height * 0.5;
    const bandW = 70 + (i % 2) * 28;
    const grad = ctx.createLinearGradient(pos, 0, pos + bandW, 0);
    grad.addColorStop(0, 'rgba(110, 225, 255, 0)');
    grad.addColorStop(0.5, 'rgba(140, 235, 255, 0.14)');
    grad.addColorStop(1, 'rgba(110, 225, 255, 0)');

    ctx.save();
    ctx.translate(pos, height * 0.5);
    ctx.rotate(-0.28);
    ctx.fillStyle = grad;
    ctx.fillRect(-bandW * 0.5, -height, bandW, height * 2);
    ctx.restore();
  }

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

  // Active optical beam connecting BEACON -> PRISM -> TRACER
  const isTracing = planimeter.trail.length > 1 && !planimeter.isClosed;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pole.x, pole.y);
  ctx.lineTo(elbow.x, elbow.y);
  ctx.lineTo(tracer.x, tracer.y);
  ctx.strokeStyle = isTracing ? 'rgba(56, 217, 245, 0.55)' : 'rgba(56, 217, 245, 0.22)';
  ctx.lineWidth = isTracing ? 2.5 : 1.5;
  ctx.stroke();
  ctx.restore();

  // Connected node beacon line between pole and tracer
  ctx.save();
  ctx.beginPath();
  ctx.setLineDash([4, 6]);
  ctx.moveTo(pole.x, pole.y);
  ctx.lineTo(tracer.x, tracer.y);
  ctx.strokeStyle = isTracing ? 'rgba(75, 227, 155, 0.38)' : 'rgba(56, 217, 245, 0.24)';
  ctx.lineWidth = 1.25;
  ctx.stroke();
  ctx.restore();

  // Boundary wheel axle strut across the integrating wheel
  if (planimeter.boundaryWheels) {
    const [bw0, bw1] = planimeter.boundaryWheels;
    ctx.beginPath();
    ctx.moveTo(bw0.x, bw0.y);
    ctx.lineTo(bw1.x, bw1.y);
    ctx.strokeStyle = 'rgba(200, 214, 238, 0.72)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    for (const bw of planimeter.boundaryWheels) {
      ctx.save();
      ctx.translate(bw.x, bw.y);
      ctx.rotate(planimeter.boundaryWheelAngle);
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#0c1728';
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = '#38d9f5';
      ctx.stroke();

      // Wheel spoke
      ctx.beginPath();
      ctx.moveTo(-5, 0);
      ctx.lineTo(5, 0);
      ctx.strokeStyle = 'rgba(56, 217, 245, 0.8)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }
  }

  // Pole anchor (Beacon node)
  ctx.beginPath();
  ctx.arc(pole.x, pole.y, hovered === 'pole' ? 14 : 11, 0, Math.PI * 2);
  ctx.fillStyle = CONFIG.colors.poleFill;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = hovered === 'pole' ? '#38d9f5' : CONFIG.colors.poleStroke;
  ctx.stroke();

  // Elbow joint (Prism node)
  const prismR = hovered === 'elbow' ? 10 : 8;
  ctx.save();
  ctx.translate(elbow.x, elbow.y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = CONFIG.colors.jointFill;
  ctx.strokeStyle = hovered === 'elbow' ? '#38d9f5' : CONFIG.colors.jointStroke;
  ctx.lineWidth = 2;
  ctx.fillRect(-prismR, -prismR, prismR * 2, prismR * 2);
  ctx.strokeRect(-prismR, -prismR, prismR * 2, prismR * 2);
  ctx.restore();

  // Crisp assembly node labels
  ctx.save();
  ctx.font = '600 10px "JetBrains Mono", Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(200, 214, 238, 0.85)';
  ctx.fillText('BEACON', pole.x, pole.y + 26);
  ctx.fillStyle = 'rgba(240, 185, 91, 0.9)';
  ctx.fillText('PRISM', elbow.x, elbow.y - 16);
  ctx.restore();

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
