/**
 * Target shape definitions and area utilities for the Fresnel Planimeter.
 * Coordinates are defined relative to the canvas center in CSS pixels.
 */

export function polygonArea(points) {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) * 0.5;
}

export function createCirclePoints(cx, cy, radius, segments = 96) {
  const pts = [];
  for (let i = 0; i < segments; i++) {
    const t = (i / segments) * Math.PI * 2;
    pts.push({ x: cx + Math.cos(t) * radius, y: cy + Math.sin(t) * radius });
  }
  return pts;
}

export function createFresnelLensShape(cx, cy, baseRadius, lobes = 5, amp = 0.16, segments = 128) {
  const pts = [];
  for (let i = 0; i < segments; i++) {
    const t = (i / segments) * Math.PI * 2;
    const r = baseRadius * (1 + amp * Math.cos(lobes * t));
    pts.push({ x: cx + Math.cos(t) * r, y: cy + Math.sin(t) * r });
  }
  return pts;
}

export function buildShapes(width, height) {
  const cx = width * 0.54;
  const cy = height * 0.51;
  const base = Math.min(width, height) * 0.2;

  return [
    {
      name: 'Optical Disk',
      points: createCirclePoints(cx, cy, base),
    },
    {
      name: 'Drafting Square',
      points: [
        { x: cx - base * 0.9, y: cy - base * 0.9 },
        { x: cx + base * 0.9, y: cy - base * 0.9 },
        { x: cx + base * 0.9, y: cy + base * 0.9 },
        { x: cx - base * 0.9, y: cy + base * 0.9 },
      ],
    },
    {
      name: 'Prism Triangle',
      points: [
        { x: cx, y: cy - base * 1.15 },
        { x: cx + base * 1.12, y: cy + base * 0.85 },
        { x: cx - base * 1.12, y: cy + base * 0.85 },
      ],
    },
    {
      name: 'Fresnel Rosette',
      points: createFresnelLensShape(cx, cy, base * 0.96, 5, 0.18),
    },
  ].map((shape) => ({
    ...shape,
    areaPx: polygonArea(shape.points),
  }));
}
